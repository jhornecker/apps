import { champSaisie, ConvId, err, ok, ObjetPropose, ORDRE_COMMANDES, typeDepuisId, type BilanEtape, type ChangementNormalise, type TypeSaisie, type Conversation, type Lien, type NoteModification, type ObjetId, type Proposition, type RepereSaisie, type Result } from '@cadre/domaine'
import { ACTION_CREATION, creerObjet, estRef, ordreExecution, resoudre, type CasCreation } from '../chat/creation.ts'
import type { DepsChat } from '../chat/deps.ts'
import { construireProposition } from '../chat/outils-creation.ts'
import { chargerCible } from '../chat/outils-modification.ts'
import { executerEtapes } from '../chat/modification/executer.ts'
import type { EtapeSaisie } from '../chat/modification/planifier.ts'
import { planifierSaisie } from '../chat/modification/planifier.ts'
import { executerPrealables } from '../chat/modification/prealables.ts'
import { empreinteObjet } from './empreinte.ts'
import { executerCollecte, resultatCollecte, syntheseCollecte } from '../chat/collecte.ts'
import { vueProposition, type PropositionVue } from '../requetes/chat.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import type { CasPrealables, CasSaisie } from '../chat/modification/cas-saisie.ts'
import { tracerSaisie, type TraceSaisie } from '../chat/modification/trace.ts'
import { genreDe, majConversation, type GenreProposition } from './chat.ts'
import { modifier, validation, type ErreurCommande } from './commun.ts'
import type { BilanLigne } from './importer-collecte.ts'

const egal = (a: string, b: string): boolean => {
  // Comparaison à temps constant (le jeton a une longueur fixe).
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= (a.codePointAt(i) as number) ^ (b.codePointAt(i) as number)
  return d === 0
}

export const trouver = (c: Conversation, id: string): Proposition | undefined => c.propositions.find((p) => p.id === id)
export const remplacer = (c: Conversation, p: Proposition): Conversation => ({ ...c, propositions: c.propositions.map((x) => (x.id === p.id ? p : x)) })

/** Étiquette `chat-ia` et commentaire d'auteur `assistant` : l'objet vient d'être créé par l'utilisateur lui-même. */
const marquer = async (deps: DepsChat, id: string, utilisateur: string, note?: NoteModification): Promise<Result<unknown, ErreurCommande>> => {
  const type = typeDepuisId(id)
  if (type === null) return err(validation('id', 'id_invalide'))
  return modifier(deps, type, id, utilisateur, (o) =>
    ok({
      ...o, tags: o.tags.includes('chat-ia') ? o.tags : [...o.tags, 'chat-ia'],
      commentaires: [...o.commentaires, { auteur: 'assistant', date: deps.horloge.aujourdhui(), source: 'manuel' as const, texte: `Créé depuis le chat, sur confirmation de ${utilisateur}.` }],
    }), note)
}

type Execution = { resultat: { cle: string; id: string }[]; erreur: Proposition['erreur']; avertissements: Map<string, string[]> }

type ObjetProposition = Proposition['objets'][number]

/** Joint les fichiers de la conversation à l'objet créé ; renvoie un avertissement par fichier indisponible ou refusé. */
const joindreFichiers = async (
  deps: DepsChat, cas: CasCreation, utilisateur: string, conv: Conversation, id: ObjetId, fichiers: readonly string[],
): Promise<string[]> => {
  const avertissements: string[] = []
  for (const f of fichiers) {
    const meta = conv.fichiers.find((x) => x.id === f)
    const octets = meta === undefined ? undefined : await deps.conversations?.lireFichier(utilisateur, conv.id, meta.id)
    if (meta === undefined || octets === undefined) {
      avertissements.push('fichier_indisponible')
      continue
    }
    const joint = await cas.joindreDocument({ id, nom: meta.nom, contenu: octets })
    if (!joint.ok) avertissements.push('fichier_refuse')
  }
  return avertissements
}

/** Crée les liens d'un objet créé (références `#cle` résolues sur les ID attribués) ; renvoie la première erreur, `null` si tout passe. */
const creerLiens = async (cas: CasCreation, obj: ObjetProposition, ids: ReadonlyMap<string, string>): Promise<ErreurCommande | null> => {
  const source = ids.get(obj.cle)
  if (source === undefined) return null
  for (const l of obj.liens) {
    const cible = estRef(l.cible) ? ids.get(l.cible.slice(1)) : l.cible
    const lien = cible === undefined ? undefined : ({ type: l.type, cible, ...l.attributs } as Lien)
    const r = lien === undefined ? err(validation('liens', 'reference_invalide')) : await cas.gererLien({ id: source as ObjetId, action: 'ajouter', lien })
    if (!r.ok) return r.erreur
  }
  return null
}

/**
 * Exécute une proposition : commandes de création dans l'ordre du code, marquage, pièces jointes, puis liens. S'arrête au premier échec.
 * Chaque écriture porte `canal: assistant` et le repère de la saisie (RG-TRC-06) : la création elle-même n'a pas de version précédente à
 * archiver, c'est la version qui la suit (le marquage `chat-ia`, puis les liens) qui porte la note.
 */
const executer = async (deps: DepsChat, casTraces: (trace: TraceSaisie) => CasCreation, saisie: RepereSaisie, utilisateur: string, conv: Conversation, p: Proposition): Promise<Execution> => {
  const trace = (action: string): TraceSaisie => ({ saisie, action })
  const cas = casTraces(trace('gererLien'))
  const ids = new Map<string, string>()
  const resultat: Execution['resultat'] = []
  const avertissements = new Map<string, string[]>()
  const echec = (e: ErreurCommande, cle: string): Execution => ({ resultat, erreur: { code: e.code, ...('chemin' in e ? { chemin: e.chemin } : {}), ...('detail' in e ? { detail: e.detail } : {}), cle }, avertissements })
  for (const obj of ordreExecution(p.objets) ?? []) {
    const action = ACTION_CREATION[obj.type] ?? 'creerObjet'
    const cree = await creerObjet(casTraces(trace(action)), obj.type, resoudre(obj, ids))
    if (!cree.ok) return echec(cree.erreur, obj.cle)
    ids.set(obj.cle, cree.valeur.id)
    resultat.push({ cle: obj.cle, id: cree.valeur.id })
    const marque = await marquer({ ...deps, depot: tracerSaisie(deps.depot, trace(action)) }, cree.valeur.id, utilisateur)
    if (!marque.ok) return echec(marque.erreur, obj.cle)
    const avert = await joindreFichiers(deps, casTraces(trace('joindreDocument')), utilisateur, conv, cree.valeur.id, obj.fichiers)
    if (avert.length > 0) avertissements.set(obj.cle, [...(avertissements.get(obj.cle) ?? []), ...avert])
  }
  for (const obj of p.objets) {
    const echecLien = await creerLiens(cas, obj, ids)
    if (echecLien !== null) return echec(echecLien, obj.cle)
  }
  return { resultat, erreur: null, avertissements }
}

/**
 * Collecte confirmée (UX-E11) : application ligne par ligne, compte rendu enregistré par paquets (la proposition reste `en_cours`), puis
 * final : `executee` (les lignes en erreur sont dans la synthèse), `echec` si le classeur n'a pu être relu ou appliqué. Une exception en
 * cours d'application ne laisse jamais la proposition `en_cours` : `echec` (`collecte_interrompue`) avec les lignes déjà traitées ;
 * l'import étant réentrant, relancer le même fichier est sans risque.
 */
const confirmerCollecte = async (deps: DepsChat, utilisateur: string, conv: ConvId, prise: Conversation, p: Proposition): Promise<Result<PropositionVue, ErreurCommande>> => {
  const poser = (maj: (q: Proposition) => Proposition) => majConversation(deps, utilisateur, conv, (c) => ok(remplacer(c, maj(trouver(c, p.id) ?? p))))
  const progres = async (lignes: readonly BilanLigne[]) => {
    await poser((q) => ({ ...q, synthese: syntheseCollecte(lignes), resultat: resultatCollecte(lignes) }))
  }
  let fait: Awaited<ReturnType<typeof executerCollecte>>
  try {
    fait = await executerCollecte(deps, utilisateur, prise, p, progres)
  } catch {
    fait = { bilan: null, erreur: { code: 'collecte_interrompue' } }
  }
  const r = await poser((q) => (fait.bilan === null
    ? { ...q, statut: 'echec', erreur: fait.erreur }
    : { ...q, statut: 'executee', synthese: syntheseCollecte(fait.bilan.lignes), resultat: resultatCollecte(fait.bilan.lignes), collecte: q.collecte === null ? null : { ...q.collecte, comptes: { ...fait.bilan.comptes } }, erreur: null }))
  if (!r.ok) return r
  const finale = trouver(r.valeur, p.id)
  return finale === undefined ? err({ code: 'objet_introuvable', id: p.id }) : ok(vueProposition(finale, deps.horloge.maintenant()))
}

/** Commandes des compléments d'un objet, dans l'ordre du code : `non_tentee` quand la création ou un complément précédent a échoué. */
const bilanNonTente = (type: string, changements: readonly ChangementNormalise[]): BilanEtape[] => {
  const commandes = new Set(changements.flatMap((c) => champSaisie(type as TypeSaisie, c.champ)?.commande ?? []))
  return ORDRE_COMMANDES.filter((c) => commandes.has(c)).map((commande) => ({ commande, statut: 'non_tentee' as const, erreur: null }))
}

/**
 * Compléments d'une création confirmée (UX-E13-L2) : pour chaque objet créé, `chargerCible` sur l'ID créé, `planifierSaisie`, `executerEtapes`
 * avec la **même trace** que la création (`<conversation>.<PRO-n>`), donc avec l'identité et les droits de l'utilisateur. S'arrête au premier échec :
 * ce qui est créé reste, le bilan dit le reste.
 */
const executerComplements = async (
  deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie, saisie: RepereSaisie, p: Proposition, resultat: Execution['resultat'], deja: Proposition['erreur'],
): Promise<{ bilan: BilanEtape[]; erreur: Proposition['erreur'] }> => {
  const bilan: BilanEtape[] = []
  let erreur = deja
  for (const comp of p.creation?.complements ?? []) {
    const type = p.objets.find((o) => o.cle === comp.cle)?.type ?? ''
    const id = resultat.find((r) => r.cle === comp.cle)?.id
    if (erreur !== null || id === undefined) {
      bilan.push(...bilanNonTente(type, comp.changements))
      continue
    }
    const chargee = await chargerCible(deps, id)
    if (typeof chargee === 'string') {
      erreur = { code: 'objet_introuvable', cle: comp.cle }
      bilan.push(...bilanNonTente(type, comp.changements))
      continue
    }
    const fait = await executerEtapes(deps, casTraces, saisie, chargee.objet.id, planifierSaisie(chargee.cible, comp.changements) as readonly EtapeSaisie[])
    bilan.push(...fait.bilan)
    if (fait.erreur !== null) erreur = { code: fait.erreur.code, ...(fait.erreur.chemin === undefined ? {} : { chemin: fait.erreur.chemin }), ...(fait.erreur.detail === undefined ? {} : { detail: fait.erreur.detail }), cle: comp.cle }
  }
  return { bilan, erreur }
}

const REFUS_ROLE: NonNullable<BilanEtape['erreur']> = { code: 'non_autorise' }

/** Préalables d'une proposition dont rien n'a été tenté (un rôle manque pour une commande de la saisie). */
const prealablesNonTentes = (p: Proposition): BilanEtape[] => p.prealables.map(() => ({ commande: 'creerPortefeuille' as const, statut: 'non_tentee' as const, erreur: null }))

/**
 * Premier refus de rôle parmi les commandes à venir, **avant** toute écriture (journalisé comme tout refus) ; `undefined` si tout est permis.
 * Les commandes refont le contrôle à l'exécution : celui-ci évite seulement d'écrire un préalable qu'une étape ferait échouer.
 */
export const premierRefus = (deps: DepsChat, actions: readonly Action[]): Action | undefined => actions.find((a) => !autoriser(deps, a).ok)

export const dejaFait = (p: Proposition): ErreurCommande => ({ code: 'etat_incompatible', id: p.id, statut: p.statut })

type Prise = { readonly conversation: Conversation; readonly proposition: Proposition; readonly utilisateur: string; readonly id: ConvId }

/**
 * Prend une proposition pour la confirmer (création ou modification) : jeton à usage unique vérifié à temps constant, `en_attente` →
 * `en_cours` sous le verrou de conversation (un second clic ou une rejouée est refusé), expiration. Partagé par `confirmerProposition` et
 * `confirmerModification` : `genre` dit ce que la proposition doit être, sinon `proposition_incoherente`.
 */
export const prendreProposition = async (
  deps: DepsChat, utilisateur: string, entree: { conversation: string; proposition: string; jeton: string }, genre: GenreProposition,
): Promise<Result<Prise, ErreurCommande>> => {
  const id = ConvId.safeParse(entree.conversation)
  if (!id.success) return err(validation('conversation', 'id_invalide'))
  let refus: ErreurCommande | undefined
  let prise: Conversation | undefined
  const r1 = await majConversation(deps, utilisateur, id.data, (c) => {
    const p = trouver(c, entree.proposition)
    if (p === undefined) return err({ code: 'objet_introuvable', id: entree.proposition })
    if (genreDe(p) !== genre) return err(validation('proposition', 'proposition_incoherente'))
    if (p.statut !== 'en_attente') return err(dejaFait(p))
    if (Date.parse(p.expireLe) <= Date.parse(deps.horloge.maintenant())) {
      refus = dejaFait({ ...p, statut: 'expiree' })
      return ok(remplacer(c, { ...p, statut: 'expiree' }))
    }
    if (!egal(p.jeton, entree.jeton)) return err(validation('jeton', 'jeton_invalide'))
    prise = remplacer(c, { ...p, statut: 'en_cours' })
    return ok(prise)
  })
  if (!r1.ok) return r1
  if (refus !== undefined || prise === undefined) return err(refus ?? validation('proposition', 'indisponible'))
  const p = trouver(prise, entree.proposition)
  return p === undefined ? err({ code: 'objet_introuvable', id: entree.proposition }) : ok({ conversation: prise, proposition: p, utilisateur, id: id.data })
}

/** Journal d'exploitation d'une confirmation : des faits, jamais un texte ni une valeur (RG-ASS, sécurité). */
export const journaliserConfirmation = (
  deps: DepsChat, canal: 'bouton' | 'saisie', statut: string, etapes: number, prealables = 0, comptes: Readonly<Record<string, number>> = {},
): void => {
  try {
    deps.diagnostic?.({ evenement: 'chat_confirmation', canal, statut, etapes, prealables, ...comptes })
  } catch {
    // Le diagnostic ne coupe jamais une confirmation.
  }
}

/** Repère de la saisie : la conversation et sa proposition (RG-TRC-05). */
export const repereSaisie = (conversation: string, proposition: string): RepereSaisie => `${conversation}.${proposition}`

/**
 * Confirme une proposition de création : **un des deux chemins qui écrivent** (avec `confirmerModification`). Jeton à usage unique (la
 * proposition passe `en_cours` avant l'exécution, sous le verrou de conversation), expirant, vérifié à temps constant. Les commandes
 * de création s'exécutent avec l'identité et le rôle de l'utilisateur ; le contrôle d'accès reste dans chacune. Les écritures portent
 * la trace de l'assistant (RG-TRC-06).
 */
export const confirmerProposition =
  (deps: DepsChat, casTraces: (trace: TraceSaisie) => CasCreation & CasSaisie, prealables: CasPrealables) =>
  async (entree: { conversation: string; proposition: string; jeton: string; canal?: 'bouton' | 'saisie' }): Promise<Result<PropositionVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'confirmerProposition', entree.conversation)
    if (!acces.ok) return acces
    const utilisateur = acces.valeur.id
    const prise = await prendreProposition(deps, utilisateur, entree, 'creation')
    if (!prise.ok) return prise
    const { id, proposition: p } = prise.valeur
    if (p.collecte !== null) return confirmerCollecte(deps, utilisateur, id, prise.valeur.conversation, p)
    // Préalables d'abord (portefeuille à créer, avec les droits de l'utilisateur) : un échec n'écrit aucun objet. Les rôles des créations et des
    // compléments sont contrôlés **avant** d'écrire le préalable : aucun portefeuille n'est créé si une commande sera refusée.
    const refus = p.prealables.length === 0 ? undefined : premierRefus(deps, [
      ...p.objets.flatMap((o) => ACTION_CREATION[o.type] ?? []),
      ...(p.creation?.complements ?? []).flatMap((c) => c.changements.flatMap((ch) => champSaisie((p.objets.find((o) => o.cle === c.cle)?.type ?? '') as TypeSaisie, ch.champ)?.commande ?? [])),
    ])
    const prealablesFaits = refus !== undefined
      ? { bilan: prealablesNonTentes(p), erreur: REFUS_ROLE as NonNullable<BilanEtape['erreur']> | null }
      : await executerPrealables(prealables, p.prealables)
    if (prealablesFaits.erreur !== null) {
      const erreurPrealable = prealablesFaits.erreur
      const r3 = await majConversation(deps, utilisateur, id, (c) => {
        const courante = trouver(c, p.id) ?? p
        return ok(remplacer(c, { ...courante, statut: 'echec', resultat: [], erreur: erreurPrealable, creation: courante.creation === null ? null : { ...courante.creation, bilan: prealablesFaits.bilan } }))
      })
      if (!r3.ok) return r3
      journaliserConfirmation(deps, entree.canal ?? 'bouton', 'echec', 0, prealablesFaits.bilan.length)
      const ratee = trouver(r3.valeur, p.id)
      return ratee === undefined ? err({ code: 'objet_introuvable', id: p.id }) : ok(vueProposition(ratee, deps.horloge.maintenant()))
    }
    const faitCreation = await executer(deps, casTraces, repereSaisie(id, p.id), utilisateur, prise.valeur.conversation, p)
    const complementsFaits = await executerComplements(deps, casTraces, repereSaisie(id, p.id), p, faitCreation.resultat, faitCreation.erreur)
    const fait = { ...faitCreation, erreur: complementsFaits.erreur }
    const bilanCreation = [...prealablesFaits.bilan, ...complementsFaits.bilan]
    const avertissementsDe = (cle: string): { code: string }[] => (fait.avertissements.get(cle) ?? []).map((code) => ({ code }))
    const r2 = await majConversation(deps, utilisateur, id, (c) => {
      const courante = trouver(c, p.id) ?? p
      const synthese = courante.synthese.map((s) => ({ ...s, avertissements: [...s.avertissements, ...avertissementsDe(s.cle)] }))
      // Création alignée (L2) : les avertissements d'exécution (fichier refusé ou indisponible) rejoignent les alertes de la carte.
      const creation = courante.creation === null ? null : { ...courante.creation, bilan: bilanCreation, objets: courante.creation.objets.map((o) => ({ ...o, alertes: [...o.alertes, ...avertissementsDe(o.cle).map((a) => ({ code: a.code, parametres: {} }))].slice(0, 10) })) }
      return ok(remplacer(c, { ...courante, synthese, creation, statut: fait.erreur === null ? 'executee' : 'echec', resultat: fait.resultat, erreur: fait.erreur }))
    })
    if (!r2.ok) return r2
    const finale = trouver(r2.valeur, p.id)
    journaliserConfirmation(deps, entree.canal ?? 'bouton', fait.erreur === null ? 'executee' : 'echec', fait.resultat.length + complementsFaits.bilan.length, prealablesFaits.bilan.length)
    return finale === undefined ? err({ code: 'objet_introuvable', id: p.id }) : ok(vueProposition(finale, deps.horloge.maintenant()))
  }

type RepereSaisieModif = ReturnType<typeof repereSaisie>
type ResultatModification = { bilan: BilanEtape[]; erreur: Proposition['erreur']; nbPrealables: number }

/** Exécute une modification : objet relu et empreinte contrôlée, préalables, puis étapes ; arrêt au premier échec. */
const executerModification = async (
  deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie, prealables: CasPrealables, repere: RepereSaisieModif,
  p: Proposition, m: NonNullable<Proposition['modification']>,
): Promise<ResultatModification> => {
  const chargee = await chargerCible(deps, m.cible)
  if (typeof chargee === 'string') return { bilan: [], erreur: { code: 'objet_introuvable' }, nbPrealables: 0 }
  if (empreinteObjet(chargee.objet) !== m.empreinte) return { bilan: [], erreur: { code: 'conflit_modification' }, nbPrealables: 0 }
  const etapes = planifierSaisie(chargee.cible, m.changements)
  // Préalables avant les commandes : un échec laisse toutes les étapes `non_tentee` et n'écrit rien d'autre. Les rôles des étapes sont
  // contrôlés **avant** d'écrire le préalable : aucun portefeuille n'est créé si une étape sera refusée.
  const refusee = p.prealables.length === 0 ? undefined : etapes.find((e) => premierRefus(deps, [e.commande]) !== undefined)
  const avant = refusee !== undefined
    ? { bilan: prealablesNonTentes(p), erreur: REFUS_ROLE as NonNullable<BilanEtape['erreur']> | null }
    : await executerPrealables(prealables, p.prealables)
  const nbPrealables = avant.bilan.length
  if (avant.erreur !== null) {
    const erreurPrealable = avant.erreur
    const bilan = [...avant.bilan, ...etapes.map((e): BilanEtape => (e === refusee ? { commande: e.commande, statut: 'echec', erreur: erreurPrealable } : { commande: e.commande, statut: 'non_tentee', erreur: null }))]
    return { bilan, erreur: erreurPrealable, nbPrealables }
  }
  const fait = await executerEtapes(deps, casTraces, repere, chargee.objet.id, etapes, m.source === null ? null : { genre: m.source.genre, nom: m.source.nom })
  return { bilan: [...avant.bilan, ...fait.bilan], erreur: fait.erreur, nbPrealables }
}

/**
 * Confirme une modification (UX-E13-L1) : **le second chemin qui écrit**. `prendreProposition` (jeton à usage unique, `en_attente` → `en_cours`,
 * expiration), relecture de l'objet et empreinte (`conflit_modification` : rien n'est écrit), `planifierSaisie`, puis chaque commande dans
 * `ORDRE_COMMANDES` avec l'identité de l'utilisateur et la trace de la saisie (`<conversation>.<PRO-n>`). Bilan par étape ; arrêt au premier échec,
 * sans retour arrière (le bilan dit ce qui est fait). `executee` seulement si toutes les étapes sont `appliquee` ou `inchangee`.
 */
export const confirmerModification =
  (deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie, prealables: CasPrealables) =>
  async (entree: { conversation: string; proposition: string; jeton: string; canal?: 'bouton' | 'saisie' }): Promise<Result<PropositionVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'confirmerModification', entree.conversation)
    if (!acces.ok) return acces
    const utilisateur = acces.valeur.id
    const prise = await prendreProposition(deps, utilisateur, entree, 'modification')
    if (!prise.ok) return prise
    const { id, proposition: p } = prise.valeur
    const m = p.modification
    if (m === null) return err(validation('proposition', 'proposition_incoherente'))
    const { bilan, erreur, nbPrealables } = await executerModification(deps, casTraces, prealables, repereSaisie(id, p.id), p, m)
    const r2 = await majConversation(deps, utilisateur, id, (c) => {
      const courante = trouver(c, p.id) ?? p
      return ok(remplacer(c, { ...courante, statut: erreur === null ? 'executee' : 'echec', erreur, modification: courante.modification === null ? null : { ...courante.modification, bilan } }))
    })
    if (!r2.ok) return r2
    const finale = trouver(r2.valeur, p.id)
    journaliserConfirmation(deps, entree.canal ?? 'bouton', erreur === null ? 'executee' : 'echec', bilan.length - nbPrealables, nbPrealables)
    return finale === undefined ? err({ code: 'objet_introuvable', id: p.id }) : ok(vueProposition(finale, deps.horloge.maintenant()))
  }

/** Annule une proposition en attente (rien n'a été écrit). */
export const annulerProposition =
  (deps: DepsChat) =>
  async (entree: { conversation: string; proposition: string }): Promise<Result<PropositionVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'annulerProposition', entree.conversation)
    if (!acces.ok) return acces
    const id = ConvId.safeParse(entree.conversation)
    if (!id.success) return err(validation('conversation', 'id_invalide'))
    const r = await majConversation(deps, acces.valeur.id, id.data, (c) => {
      const p = trouver(c, entree.proposition)
      if (p === undefined) return err({ code: 'objet_introuvable', id: entree.proposition })
      return p.statut === 'en_attente' ? ok(remplacer(c, { ...p, statut: 'annulee' })) : err(dejaFait(p))
    })
    if (!r.ok) return r
    const p = trouver(r.valeur, entree.proposition)
    return p === undefined ? err({ code: 'objet_introuvable', id: entree.proposition }) : ok(vueProposition(p, deps.horloge.maintenant()))
  }

/** Refus de modifier une proposition : déjà traitée, jeton invalide, ou proposition d'un genre non modifiable ; `null` si elle l'est. */
const controlerModifiable = (courante: Proposition, jeton: string): ErreurCommande | null => {
  if (courante.statut !== 'en_attente') return dejaFait(courante)
  if (!egal(courante.jeton, jeton)) return validation('jeton', 'jeton_invalide')
  if (courante.collecte !== null) return validation('proposition', 'collecte_non_modifiable')
  if (courante.modification !== null) return validation('proposition', 'modification_non_modifiable')
  if (courante.creation !== null) return validation('proposition', 'creation_non_modifiable')
  if (courante.masse !== null) return validation('proposition', 'masse_non_modifiable')
  if (courante.commande !== null) return validation('proposition', 'commande_non_modifiable')
  return null
}

/** Applique les modifications de champs aux objets proposés et les revalide ; `null` ou vide retire le champ (jamais effacé par une valeur factice). */
const appliquerModifications = (
  proposes: readonly ObjetPropose[], modifications: readonly { cle: string; champs: Readonly<Record<string, string | number | boolean | null>> }[],
): Result<ObjetPropose[], ErreurCommande> => {
  const objets: ObjetPropose[] = []
  for (const o of proposes) {
    let champs: Record<string, unknown> = { ...o.champs }
    for (const m of modifications.filter((x) => x.cle === o.cle)) {
      const retires = new Set(Object.entries(m.champs).filter(([, v]) => v === null || v === '').map(([k]) => k))
      champs = Object.fromEntries([...Object.entries(champs).filter(([k]) => !retires.has(k)), ...Object.entries(m.champs).filter(([k]) => !retires.has(k))])
    }
    const lu = ObjetPropose.safeParse({ ...o, champs })
    if (!lu.success) return err(validation(`modifications.${o.cle}`, 'valeur_invalide'))
    objets.push(lu.data)
  }
  return ok(objets)
}

/**
 * Modifie les champs d'une proposition en attente (texte, choix, nombres) : tout est revalidé, la synthèse est refaite, un NOUVEAU
 * jeton est émis et l'ancien devient caduc ; l'expiration repart.
 */
export const modifierProposition =
  (deps: DepsChat) =>
  async (entree: { conversation: string; proposition: string; jeton: string; modifications: readonly { cle: string; champs: Readonly<Record<string, string | number | boolean | null>> }[] }): Promise<Result<PropositionVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierProposition', entree.conversation)
    if (!acces.ok) return acces
    const id = ConvId.safeParse(entree.conversation)
    if (!id.success) return err(validation('conversation', 'id_invalide'))
    const utilisateur = acces.valeur
    const aleatoire = deps.aleatoire
    if (aleatoire === undefined) return err(validation('chat', 'non_configure'))
    const r = await majConversation(deps, utilisateur.id, id.data, (c) => ok(c))
    if (!r.ok) return r
    const courante = trouver(r.valeur, entree.proposition)
    if (courante === undefined) return err({ code: 'objet_introuvable', id: entree.proposition })
    const interdit = controlerModifiable(courante, entree.jeton)
    if (interdit !== null) return err(interdit)
    const objets = appliquerModifications(courante.objets, entree.modifications)
    if (!objets.ok) return objets
    const nouvelle = await construireProposition({ deps, utilisateur: { id: utilisateur.id, roles: utilisateur.roles }, conversation: r.valeur, donneesLues: courante.fondeeSurDonnees }, objets.valeur, { id: courante.id, jeton: aleatoire.jeton(24), fondee: courante.fondeeSurDonnees })
    if ('erreur' in nouvelle) return err(validation(nouvelle.erreur.chemin ?? '', nouvelle.erreur.code))
    const ecrit = await majConversation(deps, utilisateur.id, id.data, (c) => {
      const p = trouver(c, courante.id)
      if (p?.statut === 'en_attente' && egal(p.jeton, entree.jeton)) return ok(remplacer(c, nouvelle.proposition))
      return err(p === undefined ? { code: 'objet_introuvable', id: courante.id } : dejaFait(p))
    })
    return ecrit.ok ? ok(vueProposition(nouvelle.proposition, deps.horloge.maintenant())) : ecrit
  }

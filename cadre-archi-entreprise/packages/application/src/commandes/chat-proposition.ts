import { ConvId, err, ok, ObjetPropose, typeDepuisId, type Conversation, type Lien, type ObjetId, type Proposition, type Result } from '@cadre/domaine'
import { creerObjet, estRef, ordreExecution, resoudre, type CasCreation } from '../chat/creation.ts'
import type { DepsChat } from '../chat/deps.ts'
import { construireProposition } from '../chat/outils-creation.ts'
import { executerCollecte, resultatCollecte, syntheseCollecte } from '../chat/collecte.ts'
import { vueProposition, type PropositionVue } from '../requetes/chat.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { CasSaisie } from '../chat/modification/cas-saisie.ts'
import type { TraceSaisie } from '../chat/modification/trace.ts'
import { majConversation } from './chat.ts'
import { modifier, validation, type ErreurCommande } from './commun.ts'
import type { BilanLigne } from './importer-collecte.ts'

const egal = (a: string, b: string): boolean => {
  // Comparaison à temps constant (le jeton a une longueur fixe).
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= (a.codePointAt(i) as number) ^ (b.codePointAt(i) as number)
  return d === 0
}

const trouver = (c: Conversation, id: string): Proposition | undefined => c.propositions.find((p) => p.id === id)
const remplacer = (c: Conversation, p: Proposition): Conversation => ({ ...c, propositions: c.propositions.map((x) => (x.id === p.id ? p : x)) })

/** Étiquette `chat-ia` et commentaire d'auteur `assistant` : l'objet vient d'être créé par l'utilisateur lui-même. */
const marquer = async (deps: DepsChat, id: string, utilisateur: string): Promise<Result<unknown, ErreurCommande>> => {
  const type = typeDepuisId(id)
  if (type === null) return err(validation('id', 'id_invalide'))
  return modifier(deps, type, id, utilisateur, (o) =>
    ok({
      ...o, tags: o.tags.includes('chat-ia') ? o.tags : [...o.tags, 'chat-ia'],
      commentaires: [...o.commentaires, { auteur: 'assistant', date: deps.horloge.aujourdhui(), source: 'manuel' as const, texte: `Créé depuis le chat, sur confirmation de ${utilisateur}.` }],
    }))
}

type Execution = { resultat: { cle: string; id: string }[]; erreur: Proposition['erreur']; avertissements: Map<string, string[]> }

/** Exécute une proposition : commandes de création dans l'ordre du code, marquage, pièces jointes, puis liens. S'arrête au premier échec. */
const executer = async (deps: DepsChat, cas: CasCreation, utilisateur: string, conv: Conversation, p: Proposition): Promise<Execution> => {
  const ids = new Map<string, string>()
  const resultat: Execution['resultat'] = []
  const avertissements = new Map<string, string[]>()
  const echec = (e: ErreurCommande, cle: string): Execution => ({ resultat, erreur: { code: e.code, ...('chemin' in e ? { chemin: e.chemin } : {}), ...('detail' in e ? { detail: e.detail } : {}), cle }, avertissements })
  for (const obj of ordreExecution(p.objets) ?? []) {
    const cree = await creerObjet(cas, obj.type, resoudre(obj, ids))
    if (!cree.ok) return echec(cree.erreur, obj.cle)
    ids.set(obj.cle, cree.valeur.id)
    resultat.push({ cle: obj.cle, id: cree.valeur.id })
    const marque = await marquer(deps, cree.valeur.id, utilisateur)
    if (!marque.ok) return echec(marque.erreur, obj.cle)
    for (const f of obj.fichiers) {
      const meta = conv.fichiers.find((x) => x.id === f)
      const octets = meta === undefined ? undefined : await deps.conversations?.lireFichier(utilisateur, conv.id, meta.id)
      if (meta === undefined || octets === undefined) {
        avertissements.set(obj.cle, [...(avertissements.get(obj.cle) ?? []), 'fichier_indisponible'])
        continue
      }
      const joint = await cas.joindreDocument({ id: cree.valeur.id, nom: meta.nom, contenu: octets })
      if (!joint.ok) avertissements.set(obj.cle, [...(avertissements.get(obj.cle) ?? []), 'fichier_refuse'])
    }
  }
  for (const obj of p.objets) {
    const source = ids.get(obj.cle)
    if (source === undefined) continue
    for (const l of obj.liens) {
      const cible = estRef(l.cible) ? ids.get(l.cible.slice(1)) : l.cible
      const lien = cible === undefined ? undefined : ({ type: l.type, cible, ...l.attributs } as Lien)
      const r = lien === undefined ? err(validation('liens', 'reference_invalide')) : await cas.gererLien({ id: source as ObjetId, action: 'ajouter', lien })
      if (!r.ok) return echec(r.erreur, obj.cle)
    }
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
  return finale === undefined ? err({ code: 'objet_introuvable', id: p.id }) : ok(vueProposition(finale))
}

const dejaFait = (p: Proposition): ErreurCommande => ({ code: 'etat_incompatible', id: p.id, statut: p.statut })

/**
 * Confirme une proposition : **le seul chemin qui écrit**. Jeton à usage unique (la proposition passe `en_cours` avant l'exécution,
 * sous le verrou de conversation : un second clic ou une rejouée est refusé), expirant, vérifié à temps constant. Les commandes
 * de création s'exécutent avec l'identité et le rôle de l'utilisateur ; le contrôle d'accès reste dans chacune.
 */
export const confirmerProposition =
  (deps: DepsChat, casTraces: (trace: TraceSaisie | null) => CasCreation) =>
  async (entree: { conversation: string; proposition: string; jeton: string }): Promise<Result<PropositionVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'confirmerProposition', entree.conversation)
    if (!acces.ok) return acces
    // Contrat UX-E13-L1 : `null` = aucune trace (comportement d'avant) ; dev-back passe le repère de la saisie (RG-TRC-06, création tracée).
    const cas = casTraces(null)
    const id = ConvId.safeParse(entree.conversation)
    if (!id.success) return err(validation('conversation', 'id_invalide'))
    const utilisateur = acces.valeur.id
    let refus: ErreurCommande | undefined
    let prise: Conversation | undefined
    const r1 = await majConversation(deps, utilisateur, id.data, (c) => {
      const p = trouver(c, entree.proposition)
      if (p === undefined) return err({ code: 'objet_introuvable', id: entree.proposition })
      if (p.modification !== null) return err(validation('proposition', 'proposition_incoherente'))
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
    if (p === undefined) return err({ code: 'objet_introuvable', id: entree.proposition })
    if (p.collecte !== null) return confirmerCollecte(deps, utilisateur, id.data, prise, p)
    const fait = await executer(deps, cas, utilisateur, prise, p)
    const avertissementsDe = (cle: string): { code: string }[] => (fait.avertissements.get(cle) ?? []).map((code) => ({ code }))
    const r2 = await majConversation(deps, utilisateur, id.data, (c) => {
      const courante = trouver(c, p.id) ?? p
      const synthese = courante.synthese.map((s) => ({ ...s, avertissements: [...s.avertissements, ...avertissementsDe(s.cle)] }))
      return ok(remplacer(c, { ...courante, synthese, statut: fait.erreur === null ? 'executee' : 'echec', resultat: fait.resultat, erreur: fait.erreur }))
    })
    if (!r2.ok) return r2
    const finale = trouver(r2.valeur, p.id)
    return finale === undefined ? err({ code: 'objet_introuvable', id: p.id }) : ok(vueProposition(finale))
  }

/**
 * **BOUCHON du contrat (dev-back).** Confirme une modification : `prendreProposition` (jeton, `en_attente` → `en_cours`, expiration), relecture
 * de l'objet et empreinte (`conflit_modification`), `planifierSaisie`, puis chaque commande de `ORDRE_COMMANDES` par `casTraces` avec la trace
 * de la saisie (`<conversation>.<PRO-n>`), bilan par étape. Rôle : `confirmerModification` (union des rôles des commandes), puis chaque commande.
 */
export const confirmerModification =
  (deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie) =>
  (entree: { conversation: string; proposition: string; jeton: string }): Promise<Result<PropositionVue, ErreurCommande>> => {
    void casTraces
    const acces = autoriser(deps, 'confirmerModification', entree.conversation)
    return Promise.resolve(acces.ok ? err(validation('', 'non_implemente')) : acces)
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
    return p === undefined ? err({ code: 'objet_introuvable', id: entree.proposition }) : ok(vueProposition(p))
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
    if (courante.statut !== 'en_attente') return err(dejaFait(courante))
    if (!egal(courante.jeton, entree.jeton)) return err(validation('jeton', 'jeton_invalide'))
    if (courante.collecte !== null) return err(validation('proposition', 'collecte_non_modifiable'))
    if (courante.modification !== null) return err(validation('proposition', 'modification_non_modifiable'))
    const objets: ObjetPropose[] = []
    for (const o of courante.objets) {
      let champs: Record<string, unknown> = { ...o.champs }
      for (const m of entree.modifications.filter((x) => x.cle === o.cle)) {
        // `null` ou vide : le champ est retiré (jamais effacé par une valeur factice).
        const retires = new Set(Object.entries(m.champs).filter(([, v]) => v === null || v === '').map(([k]) => k))
        champs = Object.fromEntries([...Object.entries(champs).filter(([k]) => !retires.has(k)), ...Object.entries(m.champs).filter(([k]) => !retires.has(k))])
      }
      const lu = ObjetPropose.safeParse({ ...o, champs })
      if (!lu.success) return err(validation(`modifications.${o.cle}`, 'valeur_invalide'))
      objets.push(lu.data)
    }
    const nouvelle = await construireProposition({ deps, utilisateur: { id: utilisateur.id, roles: utilisateur.roles }, conversation: r.valeur, donneesLues: courante.fondeeSurDonnees }, objets, { id: courante.id, jeton: aleatoire.jeton(24), fondee: courante.fondeeSurDonnees })
    if ('erreur' in nouvelle) return err(validation(nouvelle.erreur.chemin ?? '', nouvelle.erreur.code))
    const ecrit = await majConversation(deps, utilisateur.id, id.data, (c) => {
      const p = trouver(c, courante.id)
      if (p?.statut === 'en_attente' && egal(p.jeton, entree.jeton)) return ok(remplacer(c, nouvelle.proposition))
      return err(p === undefined ? { code: 'objet_introuvable', id: courante.id } : dejaFait(p))
    })
    return ecrit.ok ? ok(vueProposition(nouvelle.proposition)) : ecrit
  }

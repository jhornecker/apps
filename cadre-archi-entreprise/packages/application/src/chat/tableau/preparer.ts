import {
  Proposition, TypeMasse as SchemaTypeMasse, type ChoixQuestion, type ComptesSource, type Conversation, type CorrespondanceColonne, type LectureTableau, type ModeArbitrage, type ObjetId, type QuestionTableau,
  type TypeMasse,
} from '@cadre/domaine'
import { alertesMasse } from '../masse/alertes-masse.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { avecProposition, erreur } from '../modification/construire.ts'
import type { ContexteOutilChat, SortieOutilChat } from '../outils-chat.ts'
import { questionCorrespondance } from '../question-correspondance.ts'
import { candidatsCodes, candidatsParametre } from '../modification/normaliser.ts'
import { classerLignes, type ProblemeAPoser, type ReponseLigne } from './classer.ts'
import { analyserColonnes, candidatsDe, champsDuType, detecterType, verifierColonnes, type ReponsesColonnes } from './colonnes.ts'
import { lireArbitrage } from './arbitrage.ts'
import { lireTableau, ouvrirClasseur, positionMessage, type RefSource, type TableauLu } from './lire-tableau.ts'
import { profilerColonnes } from './profiler.ts'
import type { EntreePreparerMasseSource } from './schemas.ts'

/**
 * Corps de `preparer_masse_source` (UX-E13-L5, § 3) : lit le tableau, associe les colonnes (un appel au modèle, jamais une cellule), vérifie tout par le code, classe les lignes
 * avec les droits de l'utilisateur, pose **une** question à la fois (colonnes d'abord, puis valeurs inconnues, puis lignes) tant qu'il y a au plus `SEUIL_PROBLEMES_CHAT` décisions,
 * sinon range un fichier d'arbitrage. Le calcul est **refait en entier** à chaque appel, avec les réponses retenues dans la lecture : il est donc stable et sans modèle au 2e appel.
 * Le résultat rendu au modèle ne porte que des comptes et des codes.
 */

const numero = (ids: readonly string[]): number => ids.reduce((m, id) => Math.max(m, Number(/(\d+)$/.exec(id)?.[1] ?? 0)), 0) + 1

const CHOIX_COLONNE: Readonly<Record<string, readonly string[]>> = {
  unite_contradictoire: ['euros', 'milliers_euros', 'millions_euros', 'ne_pas_utiliser'],
  jour_mois_indecidable: ['jour_mois', 'mois_jour', 'ne_pas_utiliser'],
  sous_enveloppes_a_preciser: ['ajouter', 'remplacer', 'ne_pas_utiliser'],
  entete_incertain: ['oui', 'non'],
  type_a_confirmer: ['oui', 'non'],
}
const simples = (cles: readonly string[]): ChoixQuestion[] => cles.map((cle) => ({ cle, objet: null, titre: null }))

const questionDeLigne = (id: string, p: ProblemeAPoser, type: TypeMasse): QuestionTableau => {
  const candidats: ChoixQuestion[] = p.candidats.slice(0, 3).map((c) => ({ cle: c.id.slice(0, 40), objet: c.id as ObjetId, titre: c.titre.slice(0, 200) }))
  const choix = p.code === 'valeur_illisible' ? simples(['ignorer_champ', 'ignorer_ligne'])
    : p.code === 'double_dans_source' ? simples([...p.rangs.slice(0, 6).map((r) => `ligne_${String(r)}`), 'ignorer_ligne'])
      : [...candidats, ...simples(['ignorer_ligne'])]
  return { id, nature: 'ligne', code: p.code, colonne: null, entete: null, ligne: p.rang, champ: p.champ, brut: p.brut, type, choix, reponse: null }
}

const sansDouble = <T,>(l: readonly T[]): T[] => [...l]

export const preparerSource = async (ctx: ContexteOutilChat, entree: EntreePreparerMasseSource): Promise<SortieOutilChat> => {
  const { deps, utilisateur, conversation } = ctx
  if (deps.aleatoire === undefined) return erreur({ code: 'non_configure' })
  if (conversation.propositions.length >= 100) return erreur({ code: 'trop_de_propositions' })
  let existante = entree.lecture === undefined ? undefined : conversation.tableaux.find((t) => t.id === entree.lecture)
  if (entree.lecture !== undefined && existante === undefined) return erreur({ code: 'lecture_inconnue' })
  // Redépôt d'un fichier d'arbitrage : reconnu par son contenu, lu sans modèle ; les décisions deviennent des réponses, les droits sont revérifiés ligne par ligne.
  let externes: Map<number, ReponseLigne> | undefined
  if (existante === undefined && entree.source.genre === 'document') {
    const ouvert = await ouvrirClasseur(deps, utilisateur.id, conversation, entree.source.fichier as never)
    const arb = ouvert.ok ? lireArbitrage(ouvert.valeur) : null
    if (arb !== null) {
      existante = conversation.tableaux.find((t) => t.id === arb.lecture)
      if (existante === undefined) return erreur({ code: 'lecture_inconnue' })
      externes = new Map()
      for (const [rang, d] of arb.decisions) {
        if (d.decision === 'ignorer') externes.set(rang, { code: 'arbitrage', choix: 'ignorer_ligne' })
        else if (d.decision === 'appliquer' && d.id !== null) externes.set(rang, { code: 'arbitrage', choix: d.id })
      }
    }
  }
  if (existante === undefined && conversation.tableaux.length >= 10) return erreur({ code: 'trop_de_lectures' })

  // --- Source ---
  let ref: RefSource
  if (existante !== undefined) {
    if (existante.fichier !== null) ref = { genre: 'document', fichier: existante.fichier }
    else if (existante.message !== null) ref = { genre: 'texte_colle', message: existante.message }
    else return erreur({ code: 'source_illisible' })
  } else if (entree.source.genre === 'texte_colle') {
    const pos = positionMessage(conversation, entree.source.message)
    if (pos === undefined) return erreur({ code: 'source_vide' })
    ref = { genre: 'texte_colle', message: pos }
  } else {
    ref = { genre: 'document', fichier: entree.source.fichier as never }
  }
  const lu = await lireTableau(deps, utilisateur.id, conversation, ref, existante?.feuille)
  if (!lu.ok) {
    const { code, nombre, plafond } = lu.erreur
    return { ...erreur({ code, ...(nombre === undefined ? {} : { nombre, plafond }) }), ...(nombre !== undefined && plafond !== undefined ? { erreurClient: { code, parametres: { nombre, plafond } } } : {}) }
  }
  const tableau: TableauLu = lu.valeur
  if (existante !== undefined && existante.empreinte !== tableau.empreinte) return erreur({ code: 'source_illisible' })

  // --- Type, champs, profils ---
  const base = profilerColonnes(tableau, [])
  const detecte = existante?.type != null && existante.type !== undefined
    ? { genre: 'sur' as const, type: existante.type, colonneId: null }
    : detecterType(tableau, base, entree.type === undefined ? undefined : SchemaTypeMasse.safeParse(entree.type).data)
  if (detecte.genre === 'refus') return erreur({ code: detecte.code })
  const questions: QuestionTableau[] = sansDouble(existante?.questions ?? [])
  const toutesQuestions = (): readonly string[] => [...conversation.tableaux.flatMap((t) => t.questions.map((q) => q.id)), ...questions.map((q) => q.id)]
  const idLecture = existante?.id ?? `TAB-${String(numero(conversation.tableaux.map((t) => t.id)))}`
  const type: TypeMasse = detecte.type
  const champs = await champsDuType(deps, utilisateur, type)
  const profils = profilerColonnes(tableau, candidatsDe(champs))
  const message = ref.genre === 'texte_colle' ? ref.message : null
  const fichier = ref.genre === 'document' ? ref.fichier : null
  const nomFichier = fichier === null ? null : (conversation.fichiers.find((f) => f.id === fichier)?.nom ?? null)

  const lecture = (colonnes: readonly CorrespondanceColonne[], modele: string | null, versionPrompt: string | null): LectureTableau => ({
    id: idLecture as never, genre: ref.genre, fichier, message, nom: nomFichier, feuille: tableau.feuille, type, empreinte: tableau.empreinte, lignes: tableau.lignes.length,
    profils, colonnes: [...colonnes], questions, depuisArbitrage: false, modele: existante?.modele ?? modele, versionPrompt: existante?.versionPrompt ?? versionPrompt,
    creeLe: existante?.creeLe ?? deps.horloge.maintenant(),
  })
  const ranger = (l: LectureTableau) => (c: Conversation): Conversation => ({ ...c, tableaux: c.tableaux.some((t) => t.id === l.id) ? c.tableaux.map((t) => (t.id === l.id ? l : t)) : [...c.tableaux, l] })

  // Question posée : on range la lecture avec elle et on arrête le tour.
  const poser = (l: LectureTableau, q: QuestionTableau): SortieOutilChat => ({
    contenu: JSON.stringify({ ok: true, donnee: { lecture: l.id, question_posee: q.id, consigne: "Le système a posé la question à l'utilisateur : n'en pose pas une autre, n'écris rien de plus et attends sa réponse." } }),
    erreur: false, blocs: [{ type: 'question_tableau', lecture: l.id, question: q.id }], arreter: true,
    transformer: ranger({ ...l, questions: [...l.questions, q] }),
  })

  // --- Étape A : le modèle propose (une seule fois par lecture) ---
  let modele: string | null = null
  let versionPrompt: string | null = null
  const propose = new Map<number, { rang: number; role: CorrespondanceColonne['role']; champ: string | null }>()
  if (existante !== undefined) {
    for (const c of existante.colonnes) propose.set(c.rang, { rang: c.rang, role: c.role, champ: c.champ })
  } else {
    const a = await analyserColonnes(deps, utilisateur, { objet: idLecture, type, profils, champs })
    if (!a.ok) return erreur({ code: a.erreur.code })
    modele = a.valeur.modele
    versionPrompt = a.valeur.versionPrompt
    for (const c of a.valeur.colonnes) propose.set(c.rang, c)
  }

  // --- Vérification des colonnes avec les réponses déjà données ---
  const reponsesCol = new Map<number, Map<string, string>>()
  for (const q of questions) if (q.nature === 'colonne' && q.colonne !== null && q.reponse !== null) reponsesCol.set(q.colonne, new Map([...(reponsesCol.get(q.colonne) ?? []), [q.code, q.reponse]]))
  const demandes = new Set(entree.champs ?? [])
  const verif = verifierColonnes({ tableau, profils, champs, propose: propose as never, reponses: reponsesCol as ReponsesColonnes, demandes })
  const colonnes = verif.colonnes.map((c) => c.correspondance)
  if (detecte.genre === 'a_confirmer' && !questions.some((q) => q.code === 'type_a_confirmer')) {
    const q: QuestionTableau = { id: `QST-${String(numero(toutesQuestions()))}`, nature: 'colonne', code: 'type_a_confirmer', colonne: null, entete: null, ligne: null, champ: type, brut: null, type: null, choix: simples(CHOIX_COLONNE.type_a_confirmer ?? []), reponse: null }
    return poser(lecture(colonnes, modele, versionPrompt), q)
  }
  if (questions.some((q) => q.code === 'type_a_confirmer' && q.reponse === 'non')) return erreur({ code: 'type_inconnu' })
  // Première colonne incertaine sans réponse : question (toute conversion en dépend).
  const attente = verif.colonnes.find((c) => c.correspondance.etat === 'incertaine')
  if (attente !== undefined) {
    const c = attente.correspondance
    const code = c.raison ?? 'entete_incertain'
    const q: QuestionTableau = {
      id: `QST-${String(numero(toutesQuestions()))}`, nature: 'colonne', code: code as never, colonne: c.rang, entete: c.entete, ligne: null, champ: c.champ,
      brut: attente.brut, type: null, choix: simples(CHOIX_COLONNE[code] ?? ['oui', 'non']), reponse: null,
    }
    return poser(lecture(colonnes, modele, versionPrompt), q)
  }
  const utilisees = colonnes.filter((c) => c.role === 'champ' && c.etat === 'sure')
  if (!colonnes.some((c) => c.role === 'identifiant' || c.role === 'titre') || utilisees.length === 0) return erreur({ code: 'aucune_colonne_utilisable' })

  // --- Classement des lignes ---
  const modesSous = new Map<number, 'ajouter' | 'remplacer'>()
  for (const [rang, r] of reponsesCol) { const m = r.get('sous_enveloppes_a_preciser'); if (m === 'ajouter' || m === 'remplacer') modesSous.set(rang, m) }
  const reponsesLigne = new Map<number, ReponseLigne>()
  for (const q of questions) if (q.nature === 'ligne' && q.ligne !== null && q.reponse !== null) reponsesLigne.set(q.ligne, { code: q.code, choix: q.reponse })
  if (externes !== undefined) for (const [r, v] of externes) reponsesLigne.set(r, v)
  const cl = await classerLignes({ deps, utilisateur, conversation, type, tableau, colonnes, champs, modesSous, reponses: reponsesLigne })
  // Des colonnes douteuses ignorées parce qu'il y en a trop ne posent aucune question : elles ne comptent pas parmi les décisions.
  const decisions = (verif.ignoreesParExces > 0 ? 0 : verif.douteuses) + cl.inconnues.filter((i) => i.compte).length + cl.problemesLigne
  const mode: ModeArbitrage = externes !== undefined || cl.aProbleme.length === 0 || decisions === 0 ? 'aucun' : decisions > LIMITES_CHAT.problemesChat ? 'fichier' : 'chat'

  // --- Questions de ligne et de valeur, une à la fois, au plus 5 décisions ---
  if (mode === 'chat') {
    const l = lecture(colonnes, modele, versionPrompt)
    const inconnue = cl.inconnues.find((i) => !i.resolue)
    if (inconnue !== undefined) {
      const champ = champs.find((c) => c.champ.champ === inconnue.champ)
      if (champ !== undefined) {
        const candidats = champ.champ.genre === 'code_parametre' ? candidatsParametre(champ.ctx.parametre.map((p) => ({ code: p.code, libelle: p.libelle }))) : candidatsCodes(champ.champ.genre === 'statut' ? 'statut' : champ.champ.champ, champ.champ.genre === 'statut' ? champ.ctx.statuts : (champ.champ.valeurs ?? []))
        const s = await questionCorrespondance(ctx, { type, champ: inconnue.champ, brut: inconnue.brut, famille: inconnue.famille, parametre: champ.champ.parametre, objet: { type, id: null, titre: null }, candidats, occurrences: inconnue.nombre })
        const t = s.transformer
        return { ...s, transformer: (c) => ranger(l)(t === undefined ? c : t(c)) }
      }
    }
    const aPoser = cl.aPoser.find((p) => !questions.some((q) => q.nature === 'ligne' && q.ligne === p.rang && q.reponse !== null))
    if (aPoser !== undefined) return poser(l, questionDeLigne(`QST-${String(numero(toutesQuestions()))}`, aPoser, type))
  }

  // --- Proposition ---
  const comptes: ComptesSource = {
    lues: tableau.lignes.length,
    sures: cl.lignes.filter((x) => x.issue === 'modifiee').length,
    problemes: cl.aProbleme.filter((x) => x.probleme !== null).length,
    decisions,
    nonModifiables: cl.lignes.filter((x) => x.issue === 'refusee').length,
    inchangees: cl.lignes.filter((x) => x.issue === 'inchangee').length,
    sansCorrespondance: cl.aProbleme.filter((x) => x.probleme === null).length,
    colonnesUtilisees: utilisees.length, ignorees: 0, lignesFichier: mode === 'fichier' ? cl.aProbleme.length : 0,
    colonnesIncertainesIgnorees: verif.ignoreesParExces,
  }
  if (cl.lignes.length === 0 && cl.aProbleme.length === 0) return erreur({ code: 'rien_a_modifier', ...comptes })
  if (comptes.sures === 0 && mode !== 'fichier') return erreur({ code: 'rien_a_modifier', ...comptes })
  const calcul = await alertesMasse(deps, type, cl.lignes, ctx.donneesLues)
  const maintenant = deps.horloge.maintenant()
  const n = numero(conversation.propositions.map((p) => p.id))
  const lignesComptes = { lignes: cl.lignes.length, modifiees: comptes.sures, inchangees: comptes.inchangees, refusees: comptes.nonModifiables }
  const l = lecture(colonnes, modele, versionPrompt)
  const valide = Proposition.safeParse({
    id: `PRO-${String(n)}`, jeton: deps.aleatoire.jeton(24), creeLe: maintenant, expireLe: new Date(Date.parse(maintenant) + LIMITES_CHAT.propositionValiditeMin * 60_000).toISOString(),
    statut: 'en_attente', fondeeSurDonnees: ctx.donneesLues, objets: [], synthese: [], resultat: [], erreur: null, collecte: null, modification: null, creation: null, prealables: cl.prealables,
    masse: {
      origine: { genre: 'source', source: { lecture: l.id, genre: l.genre, fichier, nom: nomFichier, feuille: tableau.feuille, type, colonnes, aProbleme: cl.aProbleme, comptes, associations: utilisees.slice(0, 12).map((c) => ({ rang: c.rang, entete: c.entete, champ: c.champ ?? '' })), arbitrage: mode, depuisArbitrage: externes !== undefined } },
      lignes: cl.lignes, comptes: lignesComptes, alertes: calcul.alertes, infos: calcul.infos.slice(0, 10), traitees: 0, bilan: null,
    },
  })
  if (!valide.success) return erreur({ code: 'proposition_invalide' })
  const p = valide.data
  try {
    deps.diagnostic?.({ evenement: 'chat_masse_source', ...comptes, arbitrage: mode })
  } catch {
    // Le diagnostic ne coupe jamais un tour.
  }
  return {
    contenu: JSON.stringify({
      ok: true,
      donnee: {
        proposition: p.id, type, comptes, arbitrage: mode, alertes: calcul.alertes.map((a) => a.code),
        consigne: mode === 'fichier'
          ? "La carte est affichée avec un fichier à compléter : dis en une phrase combien de lignes sont sûres et combien demandent une décision, puis termine par « J'applique les lignes sûres ? » et attends."
          : "La carte est affichée à l'utilisateur ; rien n'est modifié tant qu'il n'a pas confirmé. Résume en une phrase les comptes (sûres, à décider, sans correspondance, non modifiables) et termine par « J'applique les lignes sûres ? » puis attends.",
      },
    }),
    erreur: false, blocs: [{ type: 'proposition', proposition: p.id }], arreter: true,
    transformer: (c) => avecProposition(ranger(l)(c), p),
  }
}

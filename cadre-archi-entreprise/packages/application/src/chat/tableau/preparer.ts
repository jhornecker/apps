import {
  FichierId, IdTableau, RaisonColonneIncertaine, TypeMasse as SchemaTypeMasse, type ChoixQuestion, type Conversation, type CorrespondanceColonne, type LectureTableau, type ModeArbitrage, type ObjetId, type QuestionTableau,
  type TypeMasse,
} from '@cadre/domaine'
import { LIMITES_CHAT } from '../limites.ts'
import { erreur } from '../modification/construire.ts'
import type { ContexteOutilChat, SortieOutilChat } from '../outils-chat.ts'
import { questionCorrespondance } from '../question-correspondance.ts'
import { candidatsCodes, candidatsParametre } from '../modification/normaliser.ts'
import type { Classeur } from '../../ports/import.ts'
import { classerLignes, type ProblemeAPoser, type ReponseLigne } from './classer.ts'
import { analyserColonnes, candidatsDe, champsDuType, detecterType, verifierColonnes, type ReponsesColonnes } from './colonnes.ts'
import { lireArbitrage } from './arbitrage.ts'
import { lireTableau, ouvrirClasseur, positionMessage, type RefSource, type TableauLu } from './lire-tableau.ts'
import { numero, proposerSource } from './proposition-source.ts'
import { redeposerArbitrage } from './redepot.ts'
import { profilerColonnes } from './profiler.ts'
import type { EntreePreparerMasseSource } from './schemas.ts'

/**
 * Corps de `preparer_masse_source` (UX-E13-L5, § 3) : lit le tableau, associe les colonnes (un appel au modèle, jamais une cellule), vérifie tout par le code, classe les lignes
 * avec les droits de l'utilisateur, pose **une** question à la fois (colonnes d'abord, puis valeurs inconnues, puis lignes) tant qu'il y a au plus `SEUIL_PROBLEMES_CHAT` décisions,
 * sinon range un fichier d'arbitrage. Le calcul est **refait en entier** à chaque appel, avec les réponses retenues dans la lecture : il est donc stable et sans modèle au 2e appel.
 * Le résultat rendu au modèle ne porte que des comptes et des codes.
 */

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
  return { id, nature: 'ligne', code: p.code, colonne: null, entete: null, ligne: p.rang, champ: p.champ, brut: p.brut, type, choix, reponse: null, progression: null, parType: [] }
}

const sansDouble = <T,>(l: readonly T[]): T[] => [...l]

export const preparerSource = async (ctx: ContexteOutilChat, entree: EntreePreparerMasseSource): Promise<SortieOutilChat> => {
  const { deps, utilisateur, conversation } = ctx
  if (deps.aleatoire === undefined) return erreur({ code: 'non_configure' })
  if (conversation.propositions.length >= 100) return erreur({ code: 'trop_de_propositions' })
  const existante = entree.lecture === undefined ? undefined : conversation.tableaux.find((t) => t.id === entree.lecture)
  if (entree.lecture !== undefined && existante === undefined) return erreur({ code: 'lecture_inconnue' })
  // Un document est **toujours** essayé comme fichier d'arbitrage redéposé (même avec `lecture`), reconnu par son contenu : lu sans modèle, sans relire le tableau d'origine. Le classeur n'est
  // ouvert qu'une fois par appel (il sert aussi à lire le tableau).
  let ouvert: Classeur | undefined
  let fichierId: FichierId | undefined
  if (entree.source.genre === 'document') {
    const id = FichierId.safeParse(entree.source.fichier)
    if (!id.success) return erreur({ code: 'source_illisible' })
    fichierId = id.data
    const o = await ouvrirClasseur(deps, utilisateur.id, conversation, fichierId)
    if (o.ok) {
      ouvert = o.valeur
      const arb = lireArbitrage(o.valeur)
      if (arb !== null) return redeposerArbitrage(ctx, entree, arb, fichierId)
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
  } else if (fichierId !== undefined) {
    ref = { genre: 'document', fichier: fichierId }
  } else {
    return erreur({ code: 'source_illisible' })
  }
  const lu = await lireTableau(deps, utilisateur.id, conversation, ref, existante?.feuille, ref.genre === 'document' && ref.fichier === fichierId ? ouvert : undefined)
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
    id: IdTableau.parse(idLecture), genre: ref.genre, fichier, message, nom: nomFichier, feuille: tableau.feuille, type, empreinte: tableau.empreinte, lignes: tableau.lignes.length,
    methode: 'profils', plan: null, paquets: [], operation: null, arreteeLe: null,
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
  const verif = verifierColonnes({ tableau, profils, champs, propose, reponses: reponsesCol as ReponsesColonnes, demandes })
  const colonnes = verif.colonnes.map((c) => c.correspondance)
  if (detecte.genre === 'a_confirmer' && !questions.some((q) => q.code === 'type_a_confirmer')) {
    const q: QuestionTableau = { id: `QST-${String(numero(toutesQuestions()))}`, nature: 'colonne', code: 'type_a_confirmer', colonne: null, entete: null, ligne: null, champ: type, brut: null, type: null, choix: simples(CHOIX_COLONNE.type_a_confirmer ?? []), reponse: null, progression: null, parType: [] }
    return poser(lecture(colonnes, modele, versionPrompt), q)
  }
  if (questions.some((q) => q.code === 'type_a_confirmer' && q.reponse === 'non')) return erreur({ code: 'type_inconnu' })
  // Première colonne incertaine sans réponse : question (toute conversion en dépend).
  const attente = verif.colonnes.find((c) => c.correspondance.etat === 'incertaine')
  if (attente !== undefined) {
    const c = attente.correspondance
    const code = RaisonColonneIncertaine.safeParse(c.raison).data ?? 'entete_incertain'
    const q: QuestionTableau = {
      id: `QST-${String(numero(toutesQuestions()))}`, nature: 'colonne', code, colonne: c.rang, entete: c.entete, ligne: null, champ: c.champ,
      brut: attente.brut, type: null, choix: simples(CHOIX_COLONNE[code] ?? ['oui', 'non']), reponse: null, progression: null, parType: [],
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
  const cl = await classerLignes({ deps, utilisateur, conversation, type, tableau, colonnes, champs, modesSous, reponses: reponsesLigne })
  // Des colonnes douteuses ignorées parce qu'il y en a trop ne posent aucune question : elles ne comptent pas parmi les décisions.
  const decisions = (verif.ignoreesParExces > 0 ? 0 : verif.douteuses) + cl.inconnues.filter((i) => i.compte).length + cl.problemesLigne
  const mode: ModeArbitrage = cl.aProbleme.length === 0 || decisions === 0 ? 'aucun' : decisions > LIMITES_CHAT.problemesChat ? 'fichier' : 'chat'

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
  const l = lecture(colonnes, modele, versionPrompt)
  return proposerSource({
    ctx, lecture: l, lignesLues: tableau.lignes.length, type, colonnes, utilisees, cl, mode, decisions, colonnesIncertainesIgnorees: verif.ignoreesParExces, depuisArbitrage: false, ranger: ranger(l),
  })
}

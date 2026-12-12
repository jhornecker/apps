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
import { classerLignes, type Inconnue, type ProblemeAPoser, type ReponseLigne, type ResultatClassement } from './classer.ts'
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

type Etape<T> = { readonly fin: SortieOutilChat } | { readonly fin?: undefined; readonly valeur: T }
const arret = (fin: SortieOutilChat): { readonly fin: SortieOutilChat } => ({ fin })
const suite = <T,>(valeur: T): { readonly valeur: T } => ({ valeur })

type Atelier = {
  readonly ctx: ContexteOutilChat
  readonly existante: LectureTableau | undefined
  readonly ref: RefSource
  readonly tableau: TableauLu
  readonly type: TypeMasse
  readonly aConfirmer: boolean
  readonly profils: LectureTableau['profils']
  readonly champs: Awaited<ReturnType<typeof champsDuType>>
  readonly questions: QuestionTableau[]
  readonly idLecture: string
  readonly fichier: FichierId | null
  readonly message: number | null
  readonly nomFichier: string | null
}

type Propositions = { readonly modele: string | null; readonly versionPrompt: string | null; readonly propose: ReadonlyMap<number, { rang: number; role: CorrespondanceColonne['role']; champ: string | null }> }
type Verification = ReturnType<typeof verifierColonnes>

const controlesInitiaux = (ctx: ContexteOutilChat, entree: EntreePreparerMasseSource): Etape<LectureTableau | undefined> => {
  const { deps, conversation } = ctx
  if (deps.aleatoire === undefined) return arret(erreur({ code: 'non_configure' }))
  if (conversation.propositions.length >= 100) return arret(erreur({ code: 'trop_de_propositions' }))
  const existante = entree.lecture === undefined ? undefined : conversation.tableaux.find((t) => t.id === entree.lecture)
  if (entree.lecture !== undefined && existante === undefined) return arret(erreur({ code: 'lecture_inconnue' }))
  return suite(existante)
}

type Ouverture = { readonly ouvert: Classeur | undefined; readonly fichierId: FichierId | undefined }

/** Un document est **toujours** essayé comme fichier d'arbitrage redéposé (même avec `lecture`), reconnu par son contenu : lu sans modèle. Le classeur n'est ouvert qu'une fois par appel. */
const ouvrirDocument = async (ctx: ContexteOutilChat, entree: EntreePreparerMasseSource): Promise<Etape<Ouverture>> => {
  if (entree.source.genre !== 'document') return suite({ ouvert: undefined, fichierId: undefined })
  const id = FichierId.safeParse(entree.source.fichier)
  if (!id.success) return arret(erreur({ code: 'source_illisible' }))
  const o = await ouvrirClasseur(ctx.deps, ctx.utilisateur.id, ctx.conversation, id.data)
  if (!o.ok) return suite({ ouvert: undefined, fichierId: id.data })
  const arb = lireArbitrage(o.valeur)
  if (arb !== null) return arret(await redeposerArbitrage(ctx, entree, arb, id.data))
  return suite({ ouvert: o.valeur, fichierId: id.data })
}

const referenceSource = (ctx: ContexteOutilChat, entree: EntreePreparerMasseSource, existante: LectureTableau | undefined, fichierId: FichierId | undefined): Etape<RefSource> => {
  if (existante !== undefined) {
    if (existante.fichier !== null) return suite({ genre: 'document', fichier: existante.fichier })
    if (existante.message !== null) return suite({ genre: 'texte_colle', message: existante.message })
    return arret(erreur({ code: 'source_illisible' }))
  }
  if (entree.source.genre === 'texte_colle') {
    const pos = positionMessage(ctx.conversation, entree.source.message)
    return pos === undefined ? arret(erreur({ code: 'source_vide' })) : suite({ genre: 'texte_colle', message: pos })
  }
  return fichierId === undefined ? arret(erreur({ code: 'source_illisible' })) : suite({ genre: 'document', fichier: fichierId })
}

const lireSource = async (ctx: ContexteOutilChat, ref: RefSource, existante: LectureTableau | undefined, ouverture: Ouverture): Promise<Etape<TableauLu>> => {
  const { deps, utilisateur, conversation } = ctx
  const lu = await lireTableau(deps, utilisateur.id, conversation, ref, existante?.feuille, ref.genre === 'document' && ref.fichier === ouverture.fichierId ? ouverture.ouvert : undefined)
  if (!lu.ok) {
    const { code, nombre, plafond } = lu.erreur
    return arret({ ...erreur({ code, ...(nombre === undefined ? {} : { nombre, plafond }) }), ...(nombre !== undefined && plafond !== undefined ? { erreurClient: { code, parametres: { nombre, plafond } } } : {}) })
  }
  if (existante !== undefined && existante.empreinte !== lu.valeur.empreinte) return arret(erreur({ code: 'source_illisible' }))
  return suite(lu.valeur)
}

const typeDeLecture = (tableau: TableauLu, existante: LectureTableau | undefined, demande: string | undefined): Etape<{ type: TypeMasse; aConfirmer: boolean }> => {
  if (existante?.type != null) return suite({ type: existante.type, aConfirmer: false })
  const detecte = detecterType(tableau, profilerColonnes(tableau, []), demande === undefined ? undefined : SchemaTypeMasse.safeParse(demande).data)
  if (detecte.genre === 'refus') return arret(erreur({ code: detecte.code }))
  return suite({ type: detecte.type, aConfirmer: detecte.genre === 'a_confirmer' })
}

const toutesQuestions = (a: Atelier): readonly string[] => [...a.ctx.conversation.tableaux.flatMap((t) => t.questions.map((q) => q.id)), ...a.questions.map((q) => q.id)]
const idQuestion = (a: Atelier): string => `QST-${String(numero(toutesQuestions(a)))}`

const lecture = (a: Atelier, colonnes: readonly CorrespondanceColonne[], modele: string | null, versionPrompt: string | null): LectureTableau => ({
  id: IdTableau.parse(a.idLecture), genre: a.ref.genre, fichier: a.fichier, message: a.message, nom: a.nomFichier, feuille: a.tableau.feuille, type: a.type, empreinte: a.tableau.empreinte, lignes: a.tableau.lignes.length,
  methode: 'profils', plan: null, paquets: [], operation: null, arreteeLe: null,
  profils: a.profils, colonnes: [...colonnes], questions: a.questions, depuisArbitrage: false, modele: a.existante?.modele ?? modele, versionPrompt: a.existante?.versionPrompt ?? versionPrompt,
  creeLe: a.existante?.creeLe ?? a.ctx.deps.horloge.maintenant(),
})
const ranger = (l: LectureTableau) => (c: Conversation): Conversation => ({ ...c, tableaux: c.tableaux.some((t) => t.id === l.id) ? c.tableaux.map((t) => (t.id === l.id ? l : t)) : [...c.tableaux, l] })

/** Question posée : on range la lecture avec elle et on arrête le tour. */
const poser = (l: LectureTableau, q: QuestionTableau): SortieOutilChat => ({
  contenu: JSON.stringify({ ok: true, donnee: { lecture: l.id, question_posee: q.id, consigne: "Le système a posé la question à l'utilisateur : n'en pose pas une autre, n'écris rien de plus et attends sa réponse." } }),
  erreur: false, blocs: [{ type: 'question_tableau', lecture: l.id, question: q.id }], arreter: true,
  transformer: ranger({ ...l, questions: [...l.questions, q] }),
})

/** Le modèle propose (une seule fois par lecture). */
const proposerColonnes = async (a: Atelier): Promise<Etape<Propositions>> => {
  const propose = new Map<number, { rang: number; role: CorrespondanceColonne['role']; champ: string | null }>()
  if (a.existante !== undefined) {
    for (const c of a.existante.colonnes) propose.set(c.rang, { rang: c.rang, role: c.role, champ: c.champ })
    return suite({ modele: null, versionPrompt: null, propose })
  }
  const r = await analyserColonnes(a.ctx.deps, a.ctx.utilisateur, { objet: a.idLecture, type: a.type, profils: a.profils, champs: a.champs })
  if (!r.ok) return arret(erreur({ code: r.erreur.code }))
  for (const c of r.valeur.colonnes) propose.set(c.rang, c)
  return suite({ modele: r.valeur.modele, versionPrompt: r.valeur.versionPrompt, propose })
}

const reponsesDeColonnes = (questions: readonly QuestionTableau[]): Map<number, Map<string, string>> => {
  const reponsesCol = new Map<number, Map<string, string>>()
  for (const q of questions) if (q.nature === 'colonne' && q.colonne !== null && q.reponse !== null) reponsesCol.set(q.colonne, new Map([...(reponsesCol.get(q.colonne) ?? []), [q.code, q.reponse]]))
  return reponsesCol
}

const modesSousDe = (reponsesCol: ReadonlyMap<number, ReadonlyMap<string, string>>): Map<number, 'ajouter' | 'remplacer'> => {
  const modesSous = new Map<number, 'ajouter' | 'remplacer'>()
  for (const [rang, r] of reponsesCol) {
    const m = r.get('sous_enveloppes_a_preciser')
    if (m === 'ajouter' || m === 'remplacer') modesSous.set(rang, m)
  }
  return modesSous
}

const reponsesDeLignes = (questions: readonly QuestionTableau[]): Map<number, ReponseLigne> => {
  const reponsesLigne = new Map<number, ReponseLigne>()
  for (const q of questions) if (q.nature === 'ligne' && q.ligne !== null && q.reponse !== null) reponsesLigne.set(q.ligne, { code: q.code, choix: q.reponse })
  return reponsesLigne
}

const questionTypeAConfirmer = (a: Atelier): QuestionTableau => ({
  id: idQuestion(a), nature: 'colonne', code: 'type_a_confirmer', colonne: null, entete: null, ligne: null, champ: a.type, brut: null, type: null, choix: simples(CHOIX_COLONNE.type_a_confirmer ?? []), reponse: null, progression: null, parType: [],
})

const questionColonneIncertaine = (a: Atelier, attente: Verification['colonnes'][number]): QuestionTableau => {
  const c = attente.correspondance
  const code = RaisonColonneIncertaine.safeParse(c.raison).data ?? 'entete_incertain'
  return {
    id: idQuestion(a), nature: 'colonne', code, colonne: c.rang, entete: c.entete, ligne: null, champ: c.champ,
    brut: attente.brut, type: null, choix: simples(CHOIX_COLONNE[code] ?? ['oui', 'non']), reponse: null, progression: null, parType: [],
  }
}

/** Questions de colonne, dans l'ordre : type à confirmer, type refusé, première colonne incertaine sans réponse (toute conversion en dépend). */
const questionDeColonne = (a: Atelier, verif: Verification, l: LectureTableau): SortieOutilChat | null => {
  if (a.aConfirmer && !a.questions.some((q) => q.code === 'type_a_confirmer')) return poser(l, questionTypeAConfirmer(a))
  if (a.questions.some((q) => q.code === 'type_a_confirmer' && q.reponse === 'non')) return erreur({ code: 'type_inconnu' })
  const attente = verif.colonnes.find((c) => c.correspondance.etat === 'incertaine')
  return attente === undefined ? null : poser(l, questionColonneIncertaine(a, attente))
}

const questionValeurInconnue = async (a: Atelier, inconnue: Inconnue, l: LectureTableau): Promise<SortieOutilChat | null> => {
  const champ = a.champs.find((c) => c.champ.champ === inconnue.champ)
  if (champ === undefined) return null
  const candidats = champ.champ.genre === 'code_parametre' ? candidatsParametre(champ.ctx.parametre.map((p) => ({ code: p.code, libelle: p.libelle }))) : candidatsCodes(champ.champ.genre === 'statut' ? 'statut' : champ.champ.champ, champ.champ.genre === 'statut' ? champ.ctx.statuts : (champ.champ.valeurs ?? []))
  const s = await questionCorrespondance(a.ctx, { type: a.type, champ: inconnue.champ, brut: inconnue.brut, famille: inconnue.famille, parametre: champ.champ.parametre, objet: { type: a.type, id: null, titre: null }, candidats, occurrences: inconnue.nombre })
  const t = s.transformer
  return { ...s, transformer: (c) => ranger(l)(t === undefined ? c : t(c)) }
}

/** Questions de ligne et de valeur, une à la fois, au plus 5 décisions. */
const questionEnChat = async (a: Atelier, cl: ResultatClassement, l: LectureTableau): Promise<SortieOutilChat | null> => {
  const inconnue = cl.inconnues.find((i) => !i.resolue)
  if (inconnue !== undefined) {
    const s = await questionValeurInconnue(a, inconnue, l)
    if (s !== null) return s
  }
  const aPoser = cl.aPoser.find((p) => !a.questions.some((q) => q.nature === 'ligne' && q.ligne === p.rang && q.reponse !== null))
  return aPoser === undefined ? null : poser(l, questionDeLigne(idQuestion(a), aPoser, a.type))
}

const colonnesUtilisables = (colonnes: readonly CorrespondanceColonne[], nombreChamps: number): boolean => nombreChamps > 0 && colonnes.some((c) => c.role === 'identifiant' || c.role === 'titre')

const modeArbitrage = (cl: ResultatClassement, decisions: number): ModeArbitrage => (cl.aProbleme.length === 0 || decisions === 0 ? 'aucun' : decisions > LIMITES_CHAT.problemesChat ? 'fichier' : 'chat')

const creerAtelier = async (ctx: ContexteOutilChat, existante: LectureTableau | undefined, ref: RefSource, tableau: TableauLu, type: { type: TypeMasse; aConfirmer: boolean }): Promise<Atelier> => {
  const { deps, utilisateur, conversation } = ctx
  const champs = await champsDuType(deps, utilisateur, type.type)
  const fichier = ref.genre === 'document' ? ref.fichier : null
  return {
    ctx, existante, ref, tableau, type: type.type, aConfirmer: type.aConfirmer, champs, profils: profilerColonnes(tableau, candidatsDe(champs)),
    questions: [...(existante?.questions ?? [])],
    idLecture: existante?.id ?? `TAB-${String(numero(conversation.tableaux.map((t) => t.id)))}`,
    fichier, message: ref.genre === 'texte_colle' ? ref.message : null,
    nomFichier: fichier === null ? null : (conversation.fichiers.find((f) => f.id === fichier)?.nom ?? null),
  }
}

export const preparerSource = async (ctx: ContexteOutilChat, entree: EntreePreparerMasseSource): Promise<SortieOutilChat> => {
  const { deps, utilisateur, conversation } = ctx
  const initial = controlesInitiaux(ctx, entree)
  if (initial.fin !== undefined) return initial.fin
  const existante = initial.valeur
  const ouverture = await ouvrirDocument(ctx, entree)
  if (ouverture.fin !== undefined) return ouverture.fin
  if (existante === undefined && conversation.tableaux.length >= 10) return erreur({ code: 'trop_de_lectures' })
  const ref = referenceSource(ctx, entree, existante, ouverture.valeur.fichierId)
  if (ref.fin !== undefined) return ref.fin
  const lu = await lireSource(ctx, ref.valeur, existante, ouverture.valeur)
  if (lu.fin !== undefined) return lu.fin
  const tableau = lu.valeur
  const typeLu = typeDeLecture(tableau, existante, entree.type)
  if (typeLu.fin !== undefined) return typeLu.fin
  const a = await creerAtelier(ctx, existante, ref.valeur, tableau, typeLu.valeur)

  const propositions = await proposerColonnes(a)
  if (propositions.fin !== undefined) return propositions.fin
  const { modele, versionPrompt, propose } = propositions.valeur

  const reponsesCol = reponsesDeColonnes(a.questions)
  const verif = verifierColonnes({ tableau, profils: a.profils, champs: a.champs, propose, reponses: reponsesCol as ReponsesColonnes, demandes: new Set(entree.champs ?? []) })
  const colonnes = verif.colonnes.map((c) => c.correspondance)
  const questionColonne = questionDeColonne(a, verif, lecture(a, colonnes, modele, versionPrompt))
  if (questionColonne !== null) return questionColonne
  const utilisees = colonnes.filter((c) => c.role === 'champ' && c.etat === 'sure')
  if (!colonnesUtilisables(colonnes, utilisees.length)) return erreur({ code: 'aucune_colonne_utilisable' })

  const cl = await classerLignes({ deps, utilisateur, conversation, type: a.type, tableau, colonnes, champs: a.champs, modesSous: modesSousDe(reponsesCol), reponses: reponsesDeLignes(a.questions) })
  // Des colonnes douteuses ignorées parce qu'il y en a trop ne posent aucune question : elles ne comptent pas parmi les décisions.
  const decisions = (verif.ignoreesParExces > 0 ? 0 : verif.douteuses) + cl.inconnues.filter((i) => i.compte).length + cl.problemesLigne
  const mode = modeArbitrage(cl, decisions)
  const l = lecture(a, colonnes, modele, versionPrompt)
  if (mode === 'chat') {
    const question = await questionEnChat(a, cl, l)
    if (question !== null) return question
  }
  return proposerSource({
    ctx, lecture: l, lignesLues: tableau.lignes.length, type: a.type, colonnes, utilisees, cl, mode, decisions, colonnesIncertainesIgnorees: verif.ignoreesParExces, depuisArbitrage: false, ranger: ranger(l),
  })
}

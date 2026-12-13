import { z } from 'zod'
import { ObjetId } from './id.ts'
import { Instant } from './temps.ts'
import { TypeMasse } from './masse.ts'
import { CodeQuestionLecture, CodeQuestionLigne, COLONNES_SOURCE_MAX, CorrespondanceColonne, LIGNES_SOURCE_MAX, LONGUEUR_BRUT_MAX, LONGUEUR_ENTETE_MAX, MethodeLecture, OperationTableau, PaquetLecture, PAQUETS_LECTURE_MAX, PlanTableau, ProfilColonne, RaisonColonneIncertaine, RANG_SOURCE_MAX, SEUIL_PROBLEMES_CHAT, TypeTableau } from './source-tableau.ts'
import { FichierId, IdQuestion, IdTableau } from './conversation-base.ts'
import { GenreSourceTableau } from './conversation-source-masse.ts'

// --- Tableaux lus et questions directes (UX-E13-L5, F09) ---------------------------------------------------------------------

/**
 * Un choix d'une question directe : une **clé** neutre (`euros`, `milliers_euros`, `ne_pas_utiliser`, `jour_mois`, `ignorer_ligne`, ou l'ID d'un candidat),
 * dont le front tire le libellé (`chat.question.<code>.<cle>`). Un candidat porte son `objet` et son `titre` : **objets visibles seulement**, jamais un objet
 * que l'utilisateur ne voit pas. La réponse (`ReponseQuestion.choix`) est une de ces clés, posées par le code : rien d'autre n'est accepté.
 */
export const ChoixQuestion = z.strictObject({
  cle: z.string().regex(/^[A-Za-z0-9_.-]{1,40}$/),
  objet: ObjetId.nullable().default(null),
  titre: z.string().max(200).nullable().default(null),
}).superRefine((c, ctx) => {
  if ((c.objet === null) !== (c.titre === null)) ctx.addIssue({ code: 'custom', path: ['titre'], message: 'candidat_incomplet' })
})
export type ChoixQuestion = z.infer<typeof ChoixQuestion>

/**
 * Question directe posée **par le code** (D-L5-9) : une phrase en clair, des boutons, une à la fois, jamais un tableau à lire. `colonne` : une colonne douteuse
 * (`code` parmi `RaisonColonneIncertaine`, posée **en premier** car toute conversion en dépend) ; `ligne` : un problème de ligne (`code` parmi
 * `CodeQuestionLigne`, une valeur inconnue passe par la correspondance de L2). Elle porte l'en-tête, le champ et la valeur brute (120 caractères) qui la
 * motivent : des données de l'utilisateur, affichées échappées. `reponse` : la clé retenue (nulle tant qu'en attente).
 */
const QuestionTableauBase = z.strictObject({
  id: IdQuestion,
  /** `lecture` (UX-E13-L6) : une question sur la lecture elle-même (`lecture_partielle`, `sans_objet`) ; ni colonne ni ligne. */
  nature: z.enum(['colonne', 'ligne', 'lecture']),
  code: z.union([RaisonColonneIncertaine, CodeQuestionLigne, CodeQuestionLecture]),
  colonne: z.number().int().min(1).max(COLONNES_SOURCE_MAX).nullable(),
  entete: z.string().max(LONGUEUR_ENTETE_MAX).nullable(),
  ligne: z.number().int().min(1).max(RANG_SOURCE_MAX).nullable(),
  champ: z.string().max(60).nullable(),
  brut: z.string().max(LONGUEUR_BRUT_MAX).nullable(),
  /** Type d'objet des lignes (problème d'identité : « quelle initiative ? ») ; nul pour une colonne. */
  type: TypeMasse.nullable().default(null),
  /** 2 à 8 choix (le bloc `question` existant en admet 8). */
  choix: z.array(ChoixQuestion).min(2).max(8),
  reponse: z.string().max(40).nullable().default(null),
  /** UX-E13-L6 : `lecture_partielle` — lignes lues et lignes à lire (« 800 lignes lues sur 2 000. »), servis par le code ; nul sinon. */
  progression: z.strictObject({ lues: z.number().int().min(0).max(LIGNES_SOURCE_MAX), total: z.number().int().min(0).max(LIGNES_SOURCE_MAX) }).nullable().default(null),
  /** UX-E13-L6 : `sans_objet` — lignes sans objet dans Cadre, par type, dans l'ordre des dépendances (« 12 initiatives, 4 applications ») ; vide sinon. Le client ne somme rien. */
  parType: z.array(z.strictObject({ type: TypeTableau, nombre: z.number().int().min(1).max(LIGNES_SOURCE_MAX) })).max(11).default([]),
})
type QuestionBase = z.infer<typeof QuestionTableauBase>

/** Le code est de la nature de la question ; la nature `lecture` ne vise ni colonne ni ligne ; chaque code porte le nombre qui le dit. */
const verifierNatureQuestion = (q: QuestionBase, mal: (path: string, message: string) => void): void => {
  const colonne = RaisonColonneIncertaine.safeParse(q.code).success
  const lecture = CodeQuestionLecture.safeParse(q.code).success
  if (q.nature === 'colonne' && !colonne) mal('code', 'code_hors_nature')
  if (q.nature === 'ligne' && (colonne || lecture)) mal('code', 'code_hors_nature')
  // UX-E13-L6 : nature `lecture` ⇔ code de lecture ; ni colonne ni ligne ; chaque code porte le nombre qui le dit.
  if (q.nature === 'lecture' && !lecture) mal('code', 'code_hors_nature')
  if (q.nature !== 'lecture' && lecture) mal('code', 'code_hors_nature')
  if (q.nature === 'lecture' && (q.colonne !== null || q.ligne !== null)) mal('colonne', 'lecture_sans_colonne_ni_ligne')
  if (q.code === 'lecture_partielle' && q.progression === null) mal('progression', 'progression_requise')
  if (q.code === 'sans_objet' && q.parType.length === 0) mal('parType', 'par_type_requis')
}

export const QuestionTableau = QuestionTableauBase.superRefine((q, ctx) => {
  const mal = (path: string, message: string): void => ctx.addIssue({ code: 'custom', path: [path], message })
  verifierNatureQuestion(q, mal)
  // La question du type des lignes ne vise aucune colonne ; toute autre question de colonne en vise une.
  if (q.nature === 'colonne' && q.code !== 'type_a_confirmer' && q.colonne === null) mal('colonne', 'colonne_requise')
  if (q.nature === 'ligne' && q.ligne === null) mal('ligne', 'ligne_requise')
  const cles = q.choix.map((c) => c.cle)
  if (new Set(cles).size !== cles.length) mal('choix', 'choix_en_double')
  if (q.reponse !== null && !cles.includes(q.reponse)) mal('reponse', 'reponse_hors_choix')
})
export type QuestionTableau = z.infer<typeof QuestionTableau>

/**
 * Lecture d'un tableau par le code (`TAB-n`), rangée dans la conversation pour être réutilisée sans nouvel appel au modèle (réponse à une question,
 * redépôt). **Aucune cellule** : les en-têtes (60 caractères), les profils, la correspondance vérifiée et les questions. Les lignes se relisent de la
 * source (fichier `F<n>`, message). Jamais dans le référentiel, jamais rendue au client (seules les questions le sont, `ConversationVue.questions`).
 * `modele` et `versionPrompt` : nuls pour un fichier d'arbitrage (aucun appel au modèle, correspondance fixe).
 */
export const LectureTableau = z.strictObject({
  id: IdTableau,
  genre: GenreSourceTableau,
  fichier: FichierId.nullable(),
  /** Rang absolu du message de l'utilisateur lu (tableau collé) ; nul sinon. */
  message: z.number().int().min(0).max(499).nullable(),
  nom: z.string().max(120).nullable(),
  feuille: z.string().max(64).nullable(),
  /** Nul tant que le type des lignes n'est pas décidé (une question `type_a_confirmer` est alors en attente). */
  type: TypeMasse.nullable(),
  /** Empreinte du contenu lu (`empreinteTexte`) : une source changée n'est pas réutilisée. */
  empreinte: z.string().min(1).max(64),
  /** Lignes de données lues (hors en-têtes et lignes « Total »). */
  lignes: z.number().int().min(0).max(LIGNES_SOURCE_MAX),
  /**
   * UX-E13-L6 : `cellules` (preuve par cellule : `plan` et `paquets`, ni `profils` ni `colonnes`) ou `profils` (L5, défaut). Une réponse à une question d'une lecture `profils`
   * en attente rend `lecture_perimee` et le modèle relance l'outil : nouvelle lecture `cellules` (nouveau `TAB-n`).
   */
  methode: MethodeLecture.default('profils'),
  /** Plan vérifié par le code (§ 4.1, § 4.5) ; nul tant que le plan n'est pas rendu, et pour une lecture `profils`. */
  plan: PlanTableau.nullable().default(null),
  /** Paquets de lecture (60 au plus) : des adresses, jamais une valeur recopiée. Un paquet `lu` n'est jamais relu. */
  paquets: z.array(PaquetLecture).max(PAQUETS_LECTURE_MAX).default([]),
  /** Opération dite par l'utilisateur (`operation` de l'outil) ; nulle : rien de dit. */
  operation: OperationTableau.nullable().default(null),
  /** § 22 : lecture arrêtée parce que son fichier a été retiré ; nulle sinon. Une lecture arrêtée n'est jamais reprise et ne donne plus de proposition. */
  arreteeLe: Instant.nullable().default(null),
  profils: z.array(ProfilColonne).max(COLONNES_SOURCE_MAX),
  colonnes: z.array(CorrespondanceColonne).max(COLONNES_SOURCE_MAX),
  questions: z.array(QuestionTableau).max(30),
  depuisArbitrage: z.boolean(),
  modele: z.string().max(120).nullable(),
  versionPrompt: z.string().max(20).nullable(),
  creeLe: Instant,
}).superRefine((t, ctx) => {
  // `lecture_partielle` ne compte pas dans le seuil de 5 décisions (§ 5.3) ; `sans_objet` y compte une fois.
  if (t.questions.filter((q) => q.reponse === null && q.code !== 'lecture_partielle').length > SEUIL_PROBLEMES_CHAT) ctx.addIssue({ code: 'custom', path: ['questions'], message: 'trop_de_questions_en_attente' })
  if (t.methode === 'cellules' && (t.profils.length > 0 || t.colonnes.length > 0)) ctx.addIssue({ code: 'custom', path: ['profils'], message: 'profils_hors_cellules' })
  if (t.methode === 'profils' && (t.plan !== null || t.paquets.length > 0)) ctx.addIssue({ code: 'custom', path: ['plan'], message: 'plan_hors_profils' })
  if (t.depuisArbitrage && (t.modele !== null || t.versionPrompt !== null)) ctx.addIssue({ code: 'custom', path: ['modele'], message: 'arbitrage_sans_modele' })
})
export type LectureTableau = z.infer<typeof LectureTableau>
/** Question rendue au client : celle de la conversation, avec la lecture qui la porte. Jamais un profil, jamais une cellule. */
export type QuestionTableauVue = QuestionTableau & { readonly lecture: IdTableau }

import { z } from 'zod'

/**
 * Mise à jour en masse depuis une source libre (UX-E13-L5, F09) : les types **sans cellule** d'un tableau lu par le code. Ce fichier ne dépend ni de
 * `conversation.ts` ni du catalogue : la conversation (`LectureTableau`, `SourceMasse`) s'appuie sur lui, jamais l'inverse.
 *
 * Règles du contrat (LLD § 4, § 10) :
 * - **Aucune cellule** dans ces types : le modèle d'analyse ne reçoit que les en-têtes et un `ProfilColonne` calculé par le code ; la conversation ne
 *   garde que les profils, la correspondance et les réponses. Les lignes se relisent de la source (fichier de la conversation, message) à chaque besoin.
 * - Une colonne **non utilisée** (non associée à un champ, masquée, sensible, incertaine ignorée) n'est jamais relue après l'étape A.
 * - Un en-tête est une **donnée** (jamais une instruction) : tronqué à `LONGUEUR_ENTETE_MAX` caractères avant d'être rangé ou envoyé.
 */

/** Seuil de décisions réglées dans le chat (D-L5-4, D-L5-9) : au plus 5 questions ; au-delà, un fichier d'arbitrage et aucune question de ligne. */
export const SEUIL_PROBLEMES_CHAT = 5

/** Plafonds de lecture (LLD § 11) : lignes, colonnes lues, en-têtes envoyés au modèle, champs retenus, caractères d'un en-tête et d'une cellule brute rangée. */
export const LIGNES_SOURCE_MAX = 2000
export const COLONNES_SOURCE_MAX = 150
export const ENTETES_ENVOYES_MAX = 150
export const CHAMPS_SOURCE_MAX = 12
export const LONGUEUR_ENTETE_MAX = 60
export const LONGUEUR_BRUT_MAX = 120
/** Une ligne d'une source de 2 000 lignes peut porter, avec l'en-tête et les lignes « Total » sautées, un rang de la feuille jusqu'à 5 100. */
export const RANG_SOURCE_MAX = 5100

/** Genre de colonne calculé par le code (profil) : ce que les cellules **sont**, pas ce qu'elles veulent dire. */
export const GENRES_COLONNE = ['texte', 'entier', 'decimal', 'date', 'booleen', 'mixte', 'vide'] as const
export const GenreColonne = z.enum(GENRES_COLONNE)
export type GenreColonne = z.infer<typeof GenreColonne>

/**
 * Motif reconnu dans les cellules (profil) : `identifiant` (préfixe d'ID de Cadre, `INI-004`), `trimestre` (`2027-T3`), `date`, `montant`, `pourcentage`,
 * et les motifs **personnels** (`courriel`, `telephone`, `iban`, `numero_personne`) qui rendent la colonne `sensible` : elle n'est jamais associée à un champ
 * qui n'est pas un champ « personne ».
 */
export const MOTIFS_COLONNE = ['identifiant', 'trimestre', 'date', 'montant', 'pourcentage', 'courriel', 'telephone', 'iban', 'numero_personne'] as const
export const MotifColonne = z.enum(MOTIFS_COLONNE)
export type MotifColonne = z.infer<typeof MotifColonne>
export const MOTIFS_PERSONNELS: readonly MotifColonne[] = ['courriel', 'telephone', 'iban', 'numero_personne']

/**
 * Profil d'une colonne : **tout ce que le modèle d'analyse voit d'elle** avec son en-tête. Des comptes, des parts et des codes ; aucune cellule.
 * `lisibles` : part des cellules remplies (0 à 100, entier) lisibles comme tel champ du catalogue, pour les champs candidats choisis par le code.
 */
export const ProfilColonne = z.strictObject({
  /** Rang de la colonne dans la feuille (1 à 100). */
  rang: z.number().int().min(1).max(COLONNES_SOURCE_MAX),
  entete: z.string().max(LONGUEUR_ENTETE_MAX),
  genre: GenreColonne,
  remplies: z.number().int().min(0).max(LIGNES_SOURCE_MAX),
  distinctes: z.number().int().min(0).max(LIGNES_SOURCE_MAX),
  motif: MotifColonne.nullable(),
  /** Nombre de chiffres médian d'une cellule numérique ; nul sinon. */
  chiffresMedian: z.number().int().min(0).max(40).nullable(),
  longueurMediane: z.number().int().min(0).max(1000),
  lisibles: z.array(z.strictObject({ champ: z.string().max(60), part: z.number().int().min(0).max(100) })).max(40),
  /** Motif personnel reconnu (`MOTIFS_PERSONNELS`) : posé par le code, jamais par le modèle. */
  sensible: z.boolean(),
  /** Colonne masquée dans le classeur : ignorée, jamais lue. */
  masquee: z.boolean(),
})
export type ProfilColonne = z.infer<typeof ProfilColonne>

/** Ce que la colonne représente pour la mise à jour : l'identifiant d'un objet de Cadre, son nom, un champ à mettre à jour, ou rien (non utilisée). */
export const ROLES_COLONNE = ['identifiant', 'titre', 'champ', 'ignoree'] as const
export const RoleColonne = z.enum(ROLES_COLONNE)
export type RoleColonne = z.infer<typeof RoleColonne>

export const UNITES_MONTANT = ['euros', 'milliers_euros', 'millions_euros'] as const
export const UniteMontant = z.enum(UNITES_MONTANT)
export type UniteMontant = z.infer<typeof UniteMontant>

/** Ordre des éléments d'une date écrite avec des séparateurs ; `iso` et `trimestre` n'ont pas d'ambiguïté. */
export const FORMATS_DATE = ['jour_mois', 'mois_jour', 'iso', 'trimestre'] as const
export const FormatDate = z.enum(FORMATS_DATE)
export type FormatDate = z.infer<typeof FormatDate>

/** `sure` : utilisable sans question ; `incertaine` : une question directe (unité, format de date…) ; `refusee` : jamais utilisée (voir `RaisonColonne`). */
export const ETATS_COLONNE = ['sure', 'incertaine', 'refusee'] as const
export const EtatColonne = z.enum(ETATS_COLONNE)
export type EtatColonne = z.infer<typeof EtatColonne>

/**
 * Pourquoi une colonne est incertaine (une question directe, § 3 étape 3) ou refusée (non utilisée, dite). Un code neutre : le texte est celui du front.
 * Incertaines : `unite_contradictoire`, `jour_mois_indecidable`, `sous_enveloppes_a_preciser` (ajouter ou remplacer), `entete_incertain`, `type_a_confirmer`.
 * Refusées : `champ_inconnu` (hors catalogue, non visible ou non massable), `champ_en_double`, `trop_de_champs`, `valeurs_illisibles` (moins de 80 % de cellules
 * lisibles, 50 % pour une liste), `colonne_sensible`, `colonne_masquee`, `sans_champ` (le modèle ne l'associe à rien), `trop_de_colonnes_douteuses` (plus de 5
 * colonnes douteuses : aucune question, toutes non utilisées et dites en une phrase, D-L5-9).
 */
/** Les raisons qui donnent une question directe (`etat = incertaine`). */
export const RAISONS_COLONNE_INCERTAINE = ['unite_contradictoire', 'jour_mois_indecidable', 'sous_enveloppes_a_preciser', 'entete_incertain', 'type_a_confirmer'] as const
export const RaisonColonneIncertaine = z.enum(RAISONS_COLONNE_INCERTAINE)
export type RaisonColonneIncertaine = z.infer<typeof RaisonColonneIncertaine>
/** Les raisons qui rendent une colonne non utilisée (`etat = refusee`). */
export const RAISONS_COLONNE_REFUSEE = [
  'champ_inconnu', 'champ_en_double', 'trop_de_champs', 'valeurs_illisibles', 'colonne_sensible', 'colonne_masquee', 'sans_champ', 'trop_de_colonnes_douteuses',
] as const
export const RAISONS_COLONNE = [...RAISONS_COLONNE_INCERTAINE, ...RAISONS_COLONNE_REFUSEE] as const
export const RaisonColonne = z.enum(RAISONS_COLONNE)
export type RaisonColonne = z.infer<typeof RaisonColonne>

/**
 * La correspondance d'**une** colonne : proposée par le modèle d'analyse, **vérifiée par le code** (§ 5). Le code n'ajoute jamais un champ que le modèle
 * n'a pas proposé. `champ` : un champ du catalogue de saisie (clé), nul pour l'identifiant, le titre et une colonne non utilisée ; `unite` et `format` :
 * décidés par l'en-tête, les cellules ou la réponse de l'utilisateur (nuls : pas de sens pour ce champ, ou pas encore décidés si `incertaine`).
 */
export const CorrespondanceColonne = z.strictObject({
  rang: z.number().int().min(1).max(COLONNES_SOURCE_MAX),
  entete: z.string().max(LONGUEUR_ENTETE_MAX),
  role: RoleColonne,
  champ: z.string().max(60).nullable(),
  etat: EtatColonne,
  raison: RaisonColonne.nullable(),
  unite: UniteMontant.nullable().default(null),
  format: FormatDate.nullable().default(null),
}).superRefine((c, ctx) => {
  const mal = (path: string, message: string): void => ctx.addIssue({ code: 'custom', path: [path], message })
  if (c.role === 'champ' && c.champ === null) mal('champ', 'champ_requis')
  if (c.role !== 'champ' && c.champ !== null) mal('champ', 'champ_hors_role')
  if (c.etat === 'sure' && c.raison !== null) mal('raison', 'raison_hors_etat')
  if (c.etat !== 'sure' && c.raison === null) mal('raison', 'raison_requise')
  if (c.etat === 'refusee' && c.role !== 'ignoree') mal('role', 'refusee_non_ignoree')
  if (c.etat === 'incertaine' && c.raison !== null && !(RAISONS_COLONNE_INCERTAINE as readonly string[]).includes(c.raison)) mal('raison', 'raison_incertaine_inconnue')
  if (c.etat === 'refusee' && c.raison !== null && (RAISONS_COLONNE_INCERTAINE as readonly string[]).includes(c.raison)) mal('raison', 'raison_refusee_inconnue')
})
export type CorrespondanceColonne = z.infer<typeof CorrespondanceColonne>

/**
 * Un problème de ligne est **une décision que seul l'utilisateur peut prendre** (§ 2). `valeur_inconnue` : une valeur d'une liste que Cadre ne connaît pas
 * (une question de correspondance L2 par valeur distincte et par colonne) ; `nom_ambigu` (plusieurs objets **visibles** de ce nom), `nom_proche` (aucun nom
 * exact, un seul voisin), `id_nom_incoherents` (l'ID et le nom désignent deux objets), `valeur_illisible` (montant à centimes, date impossible…),
 * `double_dans_source` (le même objet deux fois avec des valeurs différentes).
 */
export const CODES_PROBLEME = ['valeur_inconnue', 'nom_ambigu', 'nom_proche', 'id_nom_incoherents', 'valeur_illisible', 'double_dans_source'] as const
export const CodeProbleme = z.enum(CODES_PROBLEME)
export type CodeProbleme = z.infer<typeof CodeProbleme>

/** Les problèmes de ligne qui se règlent par une **question directe** (`QST-n`) ; `valeur_inconnue` a sa propre carte (correspondance, L2). */
export const CODES_QUESTION_LIGNE = ['nom_ambigu', 'nom_proche', 'id_nom_incoherents', 'valeur_illisible', 'double_dans_source'] as const
export const CodeQuestionLigne = z.enum(CODES_QUESTION_LIGNE)
export type CodeQuestionLigne = z.infer<typeof CodeQuestionLigne>

/** Décision d'une ligne dans le fichier d'arbitrage. `creer_valeur` : seulement si l'utilisateur peut créer la valeur (F04, préalable `creerPortefeuille`). */
export const DECISIONS_ARBITRAGE = ['appliquer', 'ignorer', 'creer_valeur'] as const
export const DecisionArbitrage = z.enum(DECISIONS_ARBITRAGE)
export type DecisionArbitrage = z.infer<typeof DecisionArbitrage>

/**
 * Pourquoi une source est refusée avant toute proposition (`erreur` du tour ou refus de l'outil) : `types_melanges` (plusieurs types d'objet dans la
 * feuille), `source_illisible`, `source_vide`, `trop_de_lignes` (plus de 2 000, avec le nombre), `aucune_colonne_utilisable`, `type_inconnu`, `en_tetes_introuvables`
 * (aucune ligne d'en-têtes parmi les 10 premières), `trop_de_lectures` (10 par conversation).
 */
export const REFUS_SOURCE_TABLEAU = [
  'types_melanges', 'source_illisible', 'source_vide', 'trop_de_lignes', 'aucune_colonne_utilisable', 'type_inconnu', 'en_tetes_introuvables', 'trop_de_lectures',
] as const
export const RefusSourceTableau = z.enum(REFUS_SOURCE_TABLEAU)
export type RefusSourceTableau = z.infer<typeof RefusSourceTableau>

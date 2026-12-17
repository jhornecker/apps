/**
 * Extension Budget (UX-E04) : types des réponses de l'API et mise en forme des montants. Le front n'importe pas le domaine : ces types
 * décrivent ce que `GET /budget/*` rend. Aucune règle de gestion ici : tout chiffre vient du serveur, ce fichier ne fait que le
 * présenter (formats, part d'une barre).
 */
import type { ActionConfig } from '~/utils/actions'
import { trimestresDesAnnees } from '~/utils/trimestres'
import type { LectureMontantsInitiativeApi, ListeExercicesApi, NatureMontant, RunApi, SourceMontant, StatutBudget, ResumeExerciceApi } from '~/api/budget.types'
export type { ResumeExerciceApi, ListeExercicesApi, LigneEnveloppeApi, ParametresPortefeuilleApi, FonctionTransverseApi, ExerciceApi, LignePortefeuilleApi, AlerteExerciceApi, SyntheseExerciceApi, NiveauConsommation, ConsommationApi, ComplementsExerciceApi, LectureExerciceApi, NatureMontant, SourceMontant, SousEnveloppeApi, RunApi, StatutBudget, CompositionApi, TrimestreMontantsApi, AlerteMontantsApi, MontantsInitiativeApi, ComplementsInitiativeApi, LigneSousEnveloppesApi, BornesApi, LectureMontantsInitiativeApi, NatureSnapshot, ResumeSnapshotApi, ListeSnapshotsApi, ChampEcartInitiativeApi, EcartBudgetApi, InitiativeCiteeApi, ComparaisonBudgetApi, ComparaisonSnapshotApi, PrevisualisationActeApi, ArbitrageBudgetaireApi, LigneArbitrageApi } from '~/api/budget.types'

/** Année d'un exercice, lue de son ID (`EXE-2027` → 2027) : sert aux libellés « build 2027 » quand la page ne la porte pas. */
export const anneeDeExercice = (id: string): number | undefined => {
  const m = /^EXE-(\d{4})$/.exec(id)
  return m === null ? undefined : Number(m[1])
}

/** Ordre d'affichage des priorités (flèche ↑ quand l'initiative monte) : une présentation, la valeur vient du serveur. */
const ORDRE_PRIORITE: readonly string[] = ['p1', 'p2', 'p3']

/** Écart entre deux montants en euros, en k€ avec son signe (« +50 », « −146 », « 0 ») ; vide si une des valeurs manque. */
type ValeurEcart = number | string | null
export const ecartK = (avant: ValeurEcart, apres: ValeurEcart, f: Formateur): string => {
  if (typeof avant !== 'number' || typeof apres !== 'number') return ''
  const k = Math.round(apres / 1_000) - Math.round(avant / 1_000)
  if (k === 0) return f.t('budget.comparaison.zero')
  return f.t(k > 0 ? 'budget.comparaison.plus' : 'budget.comparaison.moins', { valeur: f.n(Math.abs(k), 'entier') })
}
/** Écart du build de la campagne entre deux valeurs, en k€ avec son unité et son signe (« −390 k€ ») ; « — » s'il n'a pas bougé. */
export const ecartBuild = (avant: number, apres: number, f: Formateur): string => {
  if (avant === apres) return f.t('socle.cellule.vide')
  return f.t(apres > avant ? 'budget.arbitrages.build_plus' : 'budget.arbitrages.build_moins', { valeur: formaterMontantK(Math.abs(apres - avant), f) })
}
/** Sens d'un écart, pour sa couleur : `plus`, `moins` ou rien (priorité, statut, valeur absente). */
export const sensEcart = (avant: number | string | null, apres: number | string | null): 'plus' | 'moins' | undefined => {
  if (typeof avant !== 'number' || typeof apres !== 'number') return undefined
  return apres > avant ? 'plus' : apres < avant ? 'moins' : undefined
}
/** Flèche d'une priorité qui change (↑ monte, ↓ descend) ; vide pour tout autre champ. */
export const flechePriorite = (avant: number | string | null, apres: number | string | null, f: Formateur): string => {
  if (typeof avant !== 'string' || typeof apres !== 'string') return ''
  const a = ORDRE_PRIORITE.indexOf(avant)
  const b = ORDRE_PRIORITE.indexOf(apres)
  if (a < 0 || b < 0 || a === b) return ''
  return f.t(b < a ? 'budget.comparaison.monte' : 'budget.comparaison.baisse')
}

/** Lecture du chiffrage d'une initiative sur l'exercice demandé, à défaut celui que le serveur désigne (`campagneParDefaut`) ; `null` si aucun exercice n'existe. */
export const lireBudgetInitiative = async (
  api: {
    listerExercices: () => Promise<ListeExercicesApi>
    lireMontantsInitiative: (e: { id: string; exercice: string }) => Promise<LectureMontantsInitiativeApi>
  },
  id: string,
  exerciceId?: string,
): Promise<{ exercice: ResumeExerciceApi; lecture: LectureMontantsInitiativeApi } | null> => {
  const { exercices, campagneParDefaut } = await api.listerExercices()
  // Un exercice demandé qui n'existe pas (lien périmé) : celui que le serveur désigne.
  const exercice = exercices.find((x) => x.id === exerciceId) ?? exercices.find((x) => x.id === campagneParDefaut)
  if (exercice === undefined) return null
  const lecture = await api.lireMontantsInitiative({ id, exercice: exercice.id })
  return { exercice, lecture }
}

/**
 * LA lecture du budget d'une initiative pour la revue d'engagement (porte, décision) : le coût total demandé de la synthèse budgétaire, celui de l'en-tête
 * de la fiche initiative. Jamais `valeur.cout.build` (déprécié) ; `null` pour une initiative non chiffrée.
 */
export const lireCoutTotalDemande = async (api: Parameters<typeof lireBudgetInitiative>[0], id: string): Promise<number | null> => {
  const lu = await lireBudgetInitiative(api, id)
  return lu !== null && lu.lecture.montants.chiffree ? lu.lecture.montants.coutTotalDemande : null
}

// --- Codes neutres affichés en pastilles et listes (libellés dans `budget.*`) ---

export const NATURES_MONTANT: readonly NatureMontant[] = ['capex', 'opex']
export const SOURCES_MONTANT: readonly SourceMontant[] = ['interne', 'externe']
export const NATURES_RUN: readonly RunApi['nature'][] = ['licences', 'tma', 'hebergement', 'autre']
export const DEBUTS_RUN: readonly RunApi['debut'][] = ['livraison', 'demarrage']
export const STATUTS_BUDGET: readonly StatutBudget[] = ['entrant_roadmap', 'qualifiee', 'engagee', 'non_retenue']

// --- Montants ---

/**
 * Ce qu'il faut de vue-i18n pour formater : `n` (formats nommés de `i18n/options.ts`) et `t` (unités dans la locale, `budget.format.*`).
 * Les fonctions ci-dessous sont pures : le composable `useFormatBudget` leur donne le formateur de la langue courante.
 */
export type Formateur = {
  readonly n: (valeur: number, format: string) => string
  readonly t: (cle: string, parametres?: Record<string, unknown>) => string
}

const FORMAT_DECIMALES: Readonly<Record<number, string>> = { 0: 'entier', 1: 'decimal1', 2: 'decimal' }

/** Nombre à `decimales` décimales au plus (0, 1 ou 2) : ETP, j/h, montants en k€. */
export const formaterNombre = (v: number, f: Formateur, decimales = 2): string => f.n(v, FORMAT_DECIMALES[decimales] ?? 'decimal')

/**
 * Montant en euros, lisible : « 2,21 M€ » dès un million (deux décimales au plus), « 895 k€ » dès mille, « 850 € » en dessous.
 * Les unités viennent de la locale (`budget.format.montant_m`, `_k`, `_e`) ; une seule implémentation (le domaine et l'API rendent des euros).
 */
export const formaterMontant = (euros: number, f: Formateur): string => {
  const abs = Math.abs(euros)
  if (abs >= 1_000_000) return f.t('budget.format.montant_m', { valeur: f.n(euros / 1_000_000, 'decimal') })
  if (abs >= 1_000) return f.t('budget.format.montant_k', { valeur: f.n(Math.round(euros / 1_000), 'entier') })
  return f.t('budget.format.montant_e', { valeur: f.n(Math.round(euros), 'entier') })
}

/**
 * Montant dans sa devise (celle que le serveur annonce : coût de build ou de run d'une initiative), sans décimale : « 120 000 € ».
 * Distinct de `formaterMontant`, qui abrège en k€ ou M€ pour le budget ; `n` est le formateur de nombres de la langue courante.
 */
export const formaterMontantDevise = (valeur: number, devise: string, n: (valeur: number, options: Intl.NumberFormatOptions) => string): string =>
  n(valeur, { style: 'currency', currency: devise, maximumFractionDigits: 0 })

/** Montant d'un tableau « en k€ » : le nombre seul, sans unité (l'unité est dans l'en-tête), avec séparateur de milliers. */
export const formaterK = (euros: number, f: Formateur): string => f.n(Math.round(euros / 1_000), 'entier')

/** Montant toujours en k€, unité comprise (« 1 250 k€ ») : pour une phrase ou un total isolé. */
export const formaterMontantK = (euros: number, f: Formateur): string => f.t('budget.format.montant_k', { valeur: formaterK(euros, f) })

// --- Trimestres (`2027-T3`) ---

/** Trimestres proposés pour un démarrage : l'année avant l'exercice, l'exercice et les deux suivantes. */
/** Durées proposées dans la liste déroulante (1 à 24 trimestres, le serveur accepte jusqu'à 40) ; la durée actuelle y reste toujours. */
export const dureesProposees = (actuelle: number | null): readonly string[] => {
  const liste = Array.from({ length: 24 }, (_, i) => String(i + 1))
  return actuelle !== null && !liste.includes(String(actuelle)) ? [...liste, String(actuelle)] : liste
}

export const trimestresDemarrage = (anneeExercice: number): readonly string[] =>
  trimestresDesAnnees([anneeExercice - 1, anneeExercice, anneeExercice + 1, anneeExercice + 2])

/** « + Fonction » : crée une fonction transverse (code, libellé facultatif, % du build) ; l'empreinte de la lecture est jointe au corps. */
export const actionFonctionTransverse = (empreinte: string): ActionConfig => ({
  cle: 'ajouter_fonction_transverse',
  commande: 'definirFonctionTransverse',
  roles: ['architecte', 'decideur'],
  constantes: { empreinte },
  champs: [{ cle: 'code', kind: 'texte', requis: true, exemple: 'qualite' }, { cle: 'libelle', kind: 'texte' }, { cle: 'pourcentage', kind: 'nombre', requis: true }],
})

/** « Prendre un snapshot » : l'exercice est l'objet de l'action, le nom est prérempli par l'écran (« Snapshot du 08/01 »). */
export const actionPrendreSnapshot = (nomParDefaut: string): ActionConfig => ({
  cle: 'prendre_snapshot',
  commande: 'prendreSnapshot',
  roles: ['architecte', 'decideur'],
  champId: 'exercice',
  champs: [{ cle: 'nom', kind: 'texte', requis: true, defaut: nomParDefaut }],
})

/** Mois de début d'un exercice (codes ; libellés dans `choix.mois_debut_exercice`) : le serveur n'accepte que ceux-là. */
export const MOIS_DEBUT_EXERCICE = ['1', '4', '7', '10'] as const

/** « Ouvrir un exercice » : l'année proposée est celle qui suit le dernier exercice ; le serveur valide (année, doublon, rôle). */
export const actionOuvrirExercice = (anneeParDefaut: number): ActionConfig => ({
  cle: 'ouvrir_exercice',
  commande: 'creerExercice',
  roles: ['architecte', 'decideur'],
  champs: [
    { cle: 'annee', kind: 'nombre', requis: true, defaut: String(anneeParDefaut) },
    { cle: 'titre', kind: 'texte', requis: true },
    { cle: 'debutMois', kind: 'choix', espace: 'mois_debut_exercice', options: MOIS_DEBUT_EXERCICE, numerique: true },
  ],
  erreurs: { objet_deja_existant: 'budget.ouvrir_exercice.deja_existant' },
})

/** Année proposée à l'ouverture : celle qui suit le dernier exercice de la liste, sinon l'année suivante de l'horloge. */
export const anneeSuivante = (exercices: readonly ResumeExerciceApi[], maintenant: Date): number =>
  exercices.length === 0 ? maintenant.getUTCFullYear() + 1 : Math.max(...exercices.map((x) => x.annee)) + 1

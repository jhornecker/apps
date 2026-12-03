import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { DecisionId } from './id.ts'

// Extension Capacité (L5-E01, ADR projet « Capacité ») : schémas partagés, paramétrage, conversions. Aucun calcul de verdict ici
// (voir `capacite-moteur.ts`). Les champs sont toujours dans le modèle ; c'est l'extension qui les ouvre à la lecture et à l'écriture.

// --- Tailles, charges, confiance ---

export const TAILLES = ['XS', 'S', 'M', 'L', 'XL'] as const
export const TailleMacro = z.enum(TAILLES)
export type TailleMacro = z.infer<typeof TailleMacro>

export const CONFIANCES = ['faible', 'moyenne', 'haute'] as const
export const Confiance = z.enum(CONFIANCES)
export type Confiance = z.infer<typeof Confiance>

/** Charge directe en jours-homme (prioritaire sur la taille). */
export const ChargeJh = z.number().int().min(0).max(1_000_000)
/** Développeurs par trimestre (UX-E03-F06) : entier ou décimal ≥ 0 ; pilote la charge et le coût quand il est renseigné. */
export const DevParTrimestre = z.number().min(0).max(1000)
export const AccompagnementPct = z.number().int().min(0).max(100)

/** Taille, charge et confiance : portées par l'initiative **et** par chaque lot. Un lot sans taille hérite de l'initiative (`chargerLots`). */
export const champsChargeLot = {
  taille: TailleMacro.nullable().default(null),
  chargeJh: ChargeJh.nullable().default(null),
  confiance: Confiance.nullable().default(null),
  /** Chiffrage en développeurs par trimestre (UX-E03-F06) : facultatif, omis du fichier tant qu'il est vide. */
  devParTrimestre: DevParTrimestre.nullable().default(null),
} as const

/**
 * Surcharge d'une initiative sur une équipe transverse (RG-TRV-04) : un pourcentage de sa charge ou des jours forfaitaires, avec une
 * **justification courte obligatoire**. Une surcharge sans justification est refusée par la commande, jamais par le schéma de lecture.
 */
export const SurchargeTransverse = z.strictObject({
  equipe: CodeParametre,
  pourcentage: z.number().min(0).max(1000).nullable().default(null),
  jours: z.number().min(0).max(100_000).nullable().default(null),
  justification: z.string().trim().max(300).default(''),
})
export type SurchargeTransverse = z.infer<typeof SurchargeTransverse>

/** Champs de capacité de l'initiative. */
export const champsCapaciteInitiative = {
  ...champsChargeLot,
  /** Part projetée en « faire faire » (0 à 100) ; nul : le défaut du portefeuille. Utilisé seulement dans le recrutement et le coût. */
  accompagnementPct: AccompagnementPct.nullable().default(null),
  /** Surcharges des besoins des équipes transverses (F06). */
  chargeTransverse: z.array(SurchargeTransverse).max(20).default([]),
} as const

/** Clés retirées des lectures quand l'extension est inactive (initiative, lot, scénario). */
export const CLES_CAPACITE_INITIATIVE = ['taille', 'chargeJh', 'confiance', 'devParTrimestre', 'accompagnementPct', 'chargeTransverse'] as const
export const CLES_CAPACITE_LOT = ['taille', 'chargeJh', 'confiance', 'devParTrimestre'] as const
export const CLES_CAPACITE_SCENARIO = ['squads'] as const

// --- Paramétrage ---

const entier = (min: number, max: number) => z.number().int().min(min).max(max)

/** `tailles_jh` : jours-homme par taille (XS à XL). */
export const TaillesJh = z.strictObject({
  XS: entier(1, 100_000).default(20),
  S: entier(1, 100_000).default(60),
  M: entier(1, 100_000).default(150),
  L: entier(1, 100_000).default(400),
  XL: entier(1, 100_000).default(1000),
})
export type TaillesJh = z.infer<typeof TaillesJh>

const BASE_CAF = {
  devNominal: entier(1, 20),
  devMax: entier(1, 30),
  engagementMinMois: entier(1, 60),
  seuilOccupationNouvelleSquad: z.number().min(0).max(1),
  joursProductifsTrimestre: entier(1, 90),
  focalisation: z.number().gt(0).max(1),
  toleranceRetardTrimestres: entier(0, 8),
} as const

/** Paramètres de dimensionnement (spec-roadmap, `parametres_caf`) ; valeurs illustratives de la spec par défaut. */
export const ParametresCaf = z
  .object({
    devNominal: BASE_CAF.devNominal.default(3),
    devMax: BASE_CAF.devMax.default(5),
    engagementMinMois: BASE_CAF.engagementMinMois.default(12),
    seuilOccupationNouvelleSquad: BASE_CAF.seuilOccupationNouvelleSquad.default(0.7),
    joursProductifsTrimestre: BASE_CAF.joursProductifsTrimestre.default(55),
    focalisation: BASE_CAF.focalisation.default(0.8),
    /** Retard toléré (en trimestres) des propositions « allonger » et du lissage. */
    toleranceRetardTrimestres: BASE_CAF.toleranceRetardTrimestres.default(1),
    taillesJh: TaillesJh.prefault({}),
  })
  .superRefine((p, ctx) => {
    if (p.devMax < p.devNominal) ctx.addIssue({ code: 'custom', path: ['devMax'], message: 'dev_max_inferieur_au_nominal' })
  })
export type ParametresCaf = z.infer<typeof ParametresCaf>
export const PARAMETRES_CAF_PAR_DEFAUT: ParametresCaf = ParametresCaf.parse({})

/** Surcharge par gabarit : tout champ absent garde la valeur globale (aucune valeur par défaut ici, sinon elle écraserait le global). */
export const ParametresCafGabarit = z.object({
  devNominal: BASE_CAF.devNominal.optional(),
  devMax: BASE_CAF.devMax.optional(),
  engagementMinMois: BASE_CAF.engagementMinMois.optional(),
  seuilOccupationNouvelleSquad: BASE_CAF.seuilOccupationNouvelleSquad.optional(),
  joursProductifsTrimestre: BASE_CAF.joursProductifsTrimestre.optional(),
  focalisation: BASE_CAF.focalisation.optional(),
  toleranceRetardTrimestres: BASE_CAF.toleranceRetardTrimestres.optional(),
  taillesJh: z.strictObject({ XS: entier(1, 100_000).optional(), S: entier(1, 100_000).optional(), M: entier(1, 100_000).optional(), L: entier(1, 100_000).optional(), XL: entier(1, 100_000).optional() }).optional(),
})
export type ParametresCafGabarit = z.infer<typeof ParametresCafGabarit>

const texteCourt = z.string().trim().min(1).max(120)

/** Gabarit de squad d'un portefeuille : composition nominale (profil → effectif), coût annuel global, coût par personne d'extension. */
export const GabaritSquad = z.object({
  code: CodeParametre,
  libelle: texteCourt.nullable().default(null),
  /** Effectif nominal par profil (`lead: 1, dev: 3, qa: 1`). Vide : `dev_nominal` personnes. */
  nominal: z.record(z.string().min(1).max(40), entier(0, 50)).default({}),
  coutAnnuel: z.number().int().min(0).default(0),
  coutExtensionPersonneAn: z.number().int().min(0).default(0),
  parametres: ParametresCafGabarit.nullable().default(null),
})
export type GabaritSquad = z.infer<typeof GabaritSquad>

/** Capacités paramétrées par portefeuille (fusionnées dans `Portefeuille`). */
export const champsCapacitePortefeuille = {
  /** Nombre de squads permanentes de l'enveloppe (RG-PF-02). Nul : aucune enveloppe saisie (alerte). */
  enveloppeSquads: entier(0, 100).nullable().default(null),
  gabarits: z.array(GabaritSquad).max(20).default([]),
  /** `% d'accompagnement` par défaut des initiatives du portefeuille. */
  accompagnementPct: AccompagnementPct.nullable().default(null),
} as const

export const MODES_TRANSVERSE = ['pourcentage', 'forfait'] as const
export const ModeTransverse = z.enum(MODES_TRANSVERSE)
export type ModeTransverse = z.infer<typeof ModeTransverse>

/** Valeurs par niveau de complexité (code paramétré → nombre) ; un niveau absent n'engage aucun besoin. */
const ParComplexite = z.record(CodeParametre, z.number().min(0).max(100_000))

/**
 * Équipe transverse (spec-roadmap › Complexité et ressources transverses) : capacité en jours par trimestre et règle de besoin par
 * complexité. `pourcentage` : part de la charge de l'initiative sur toute sa durée (`valeurs`, en %). `forfait` : jours répartis
 * uniformément sur la période (`avant_projet` : entre les portes A et B ; `construction` : placement dans le scénario).
 */
export const EquipeTransverse = z.object({
  code: CodeParametre,
  libelle: texteCourt.nullable().default(null),
  capaciteJTrimestre: z.number().min(0).max(1_000_000),
  mode: ModeTransverse,
  valeurs: ParComplexite.default({}),
  avantProjet: ParComplexite.default({}),
  construction: ParComplexite.default({}),
})
export type EquipeTransverse = z.infer<typeof EquipeTransverse>

// --- Conversions pures ---

/** Jours-homme d'une taille, selon la table. */
export const joursDeTaille = (taille: TailleMacro, p: Pick<ParametresCaf, 'taillesJh'>): number => p.taillesJh[taille]

/** Charge d'un élément : la charge directe d'abord, puis la taille convertie ; `null` : non chiffré (RG-CAP-06). */
export const chargeJhDe = (e: { readonly taille: TailleMacro | null; readonly chargeJh: number | null }, p: Pick<ParametresCaf, 'taillesJh'>): number | null =>
  e.chargeJh ?? (e.taille === null ? null : joursDeTaille(e.taille, p))

/** CAF d'une personne par trimestre, en jours-homme : jours productifs × focalisation. */
export const jhParPersonneTrimestre = (p: Pick<ParametresCaf, 'joursProductifsTrimestre' | 'focalisation'>): number => p.joursProductifsTrimestre * p.focalisation

/** Conversion d'une charge en jours-homme par trimestre vers un besoin en dev (équivalents temps plein). */
export const devDeJh = (jhTrimestre: number, p: Pick<ParametresCaf, 'joursProductifsTrimestre' | 'focalisation'>): number => jhTrimestre / jhParPersonneTrimestre(p)

/** Paramètres effectifs d'un gabarit : les globaux, surchargés champ à champ par ceux du gabarit. */
export const parametresDuGabarit = (globaux: ParametresCaf, gabarit: Pick<GabaritSquad, 'parametres'> | null | undefined): ParametresCaf => {
  const s = gabarit?.parametres
  if (s === null || s === undefined) return globaux
  const { taillesJh, ...reste } = s
  const defini = Object.fromEntries(Object.entries(reste).filter(([, v]) => v !== undefined))
  return { ...globaux, ...defini, taillesJh: { ...globaux.taillesJh, ...Object.fromEntries(Object.entries(taillesJh ?? {}).filter(([, v]) => v !== undefined)) } }
}

/** Effectif nominal d'un gabarit (somme des profils) ; sans composition, `dev_nominal` personnes. */
export const effectifNominal = (gabarit: Pick<GabaritSquad, 'nominal'> | null | undefined, p: Pick<ParametresCaf, 'devNominal'>): number => {
  const total = Object.values(gabarit?.nominal ?? {}).reduce((s, n) => s + n, 0)
  return total > 0 ? total : p.devNominal
}

/** Effectif étendu : le nominal plus l'extension en dev (`dev_max` − `dev_nominal`, jamais négative). */
export const effectifEtendu = (gabarit: Pick<GabaritSquad, 'nominal'> | null | undefined, p: Pick<ParametresCaf, 'devNominal' | 'devMax'>): number =>
  effectifNominal(gabarit, p) + Math.max(0, p.devMax - p.devNominal)

/** CAF d'une squad par trimestre, en jours-homme (spec : 5 personnes → 220 j/h, 7 → ≈ 310 j/h avec 55 j et 80 %). */
export const cafSquadJh = (personnes: number, p: Pick<ParametresCaf, 'joursProductifsTrimestre' | 'focalisation'>): number => personnes * jhParPersonneTrimestre(p)

/** Arrondi à deux décimales (affichage et sortie de lecture ; jamais utilisé dans les comparaisons internes). */
export const arrondi2 = (n: number): number => Math.round(n * 100) / 100

// --- Squads d'un scénario ---

export const MoisAnnee = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
export type MoisAnnee = z.infer<typeof MoisAnnee>

/**
 * Engagement de squad porté par un scénario (spec-roadmap › Scénario). S'ajoute à l'enveloppe du portefeuille. `pretePar` : squad
 * empruntée à un autre portefeuille (comptée chez le prêteur, RG-PF-02) ; `decision` : la décision d'arbitrage qui trace l'emprunt.
 */
export const SquadScenario = z.strictObject({
  code: z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,19}$/),
  debut: MoisAnnee,
  fin: MoisAnnee,
  gabarit: CodeParametre.nullable().default(null),
  pretePar: CodeParametre.nullable().default(null),
  decision: DecisionId.nullable().default(null),
})
export type SquadScenario = z.infer<typeof SquadScenario>

export const indexMois = (m: MoisAnnee): number => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1
export const moisDe = (i: number): MoisAnnee => `${String(Math.floor(i / 12)).padStart(4, '0')}-${String((i % 12) + 1).padStart(2, '0')}`

/** Fin effective d'un engagement : au moins `engagement_min_mois` après le début (RG-CAP-02). */
export const finEffective = (s: Pick<SquadScenario, 'debut' | 'fin'>, engagementMinMois: number): MoisAnnee =>
  moisDe(Math.max(indexMois(s.fin), indexMois(s.debut) + engagementMinMois - 1))

// --- Extension inactive : aucune trace ---

const estLot = (o: Record<string, unknown>): boolean => typeof o['id'] === 'string' && /^INI-\d{3,}-L[1-9]\d{0,3}$/.test(o['id']) && 'statut' in o

/**
 * Retire d'une valeur JSON (réponse d'API) toute notion de capacité : champs de l'initiative et du lot, squads d'un scénario. Copie
 * profonde ; l'entrée n'est pas modifiée. À appliquer quand l'extension Capacité est inactive (« aucune trace »).
 */
export const masquerCapacite = (valeur: unknown): unknown => {
  if (Array.isArray(valeur)) return valeur.map(masquerCapacite)
  if (valeur === null || typeof valeur !== 'object') return valeur
  const o = valeur as Record<string, unknown>
  let retirer: readonly string[]
  if (o['type'] === 'initiative') retirer = CLES_CAPACITE_INITIATIVE
  else if (o['type'] === 'scenario') retirer = CLES_CAPACITE_SCENARIO
  else if (estLot(o)) retirer = CLES_CAPACITE_LOT
  else retirer = []
  return Object.fromEntries(Object.entries(o).filter(([k]) => !retirer.includes(k)).map(([k, v]) => [k, masquerCapacite(v)]))
}

const vide = (v: unknown): boolean => v === null || (Array.isArray(v) && v.length === 0)

/**
 * Pour l'écriture des fichiers : retire les champs de capacité **vides** (nuls ou listes vides) d'une initiative, de ses lots et d'un
 * scénario. Un référentiel qui n'utilise pas l'extension garde des fichiers sans aucune clé de capacité ; un champ renseigné est écrit.
 */
export const sansCapaciteVide = (valeur: unknown): unknown => {
  if (Array.isArray(valeur)) return valeur.map(sansCapaciteVide)
  if (valeur === null || typeof valeur !== 'object') return valeur
  const o = valeur as Record<string, unknown>
  let cles: readonly string[]
  if (o['type'] === 'initiative') cles = CLES_CAPACITE_INITIATIVE
  else if (o['type'] === 'scenario') cles = CLES_CAPACITE_SCENARIO
  else if (estLot(o)) cles = CLES_CAPACITE_LOT
  else cles = []
  return Object.fromEntries(Object.entries(o).filter(([k, v]) => !(cles.includes(k) && vide(v))).map(([k, v]) => [k, sansCapaciteVide(v)]))
}

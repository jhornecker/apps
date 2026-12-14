import { z } from 'zod'
import { CodeParametre, TypeInstance } from './codes.ts'

/**
 * Paramétrage du cycle de validation (spec-roadmap › Validation des initiatives : portes A et B). Les noms, les attendus, les issues,
 * l'instance qui franchit et le prérequis sont paramétrables ; **le principe des deux portes ne l'est pas** : les codes `a` et `b`
 * sont fixes (le fichier peut écrire `A` et `B`, comme la spec).
 */

/** Les deux portes : A (opportunité), B (lancement). Codes neutres en minuscules ; les libellés sont dans les fichiers de langue. */
export const CODES_PORTE = ['a', 'b'] as const
export const CodePorte = z.enum(CODES_PORTE)
export type CodePorte = z.infer<typeof CodePorte>

/** Issues d'une porte (A : go, ajourné, no-go ; B : go, go avec réserves, ajourné, no-go). */
export const IssuePorte = z.enum(['go', 'go_reserves', 'ajourne', 'no_go'])
export type IssuePorte = z.infer<typeof IssuePorte>

/** Types de revue d'engagement (UX-E21) : A (cadrage), B (lancement de la réalisation) et intermédiaire (sur demande, en cours de projet). */
export const TYPES_REVUE = ['a', 'b', 'intermediaire'] as const
export const TypeRevue = z.enum(TYPES_REVUE)
export type TypeRevue = z.infer<typeof TypeRevue>

/**
 * Issues d'une revue (§ 2.3 et 8.4) : `go`, `go_reserves`, `go_partiel`, `ajourne`, `no_go` pour les portes ; `confirme`, `reduit`, `refuse`,
 * `suspendu`, `arrete` pour la revue intermédiaire. Les codes sont neutres : « Validé en partie » est le libellé de `go_partiel` et de `reduit`.
 */
export const ISSUES_REVUE = ['go', 'go_reserves', 'go_partiel', 'ajourne', 'no_go', 'confirme', 'reduit', 'refuse', 'suspendu', 'arrete'] as const
export const IssueRevue = z.enum(ISSUES_REVUE)
export type IssueRevue = z.infer<typeof IssueRevue>

/** Issues possibles par type de revue, quel que soit le paramétrage : `go_partiel` à la porte A suppose un budget d'études demandé (Q12, D31). */
export const ISSUES_PAR_TYPE: Readonly<Record<TypeRevue, readonly IssueRevue[]>> = {
  a: ['go', 'go_reserves', 'go_partiel', 'ajourne', 'no_go'],
  b: ['go', 'go_reserves', 'go_partiel', 'ajourne', 'no_go'],
  intermediaire: ['confirme', 'reduit', 'refuse', 'suspendu', 'arrete'],
}

/** L'issue existe-t-elle pour ce type de revue ? (`issuePermise` du LLD § 2.3, sans le paramétrage client : voir `issuePermiseRevue`.) */
export const issueDuType = (type: TypeRevue, issue: IssueRevue): boolean => ISSUES_PAR_TYPE[type].includes(issue)

/** Issues d'une porte A ou B (paramétrables par porte) et d'une revue intermédiaire. */
export const IssueDePorte = z.enum(['go', 'go_reserves', 'go_partiel', 'ajourne', 'no_go'])
export type IssueDePorte = z.infer<typeof IssueDePorte>
export const IssueIntermediaire = z.enum(['confirme', 'reduit', 'refuse', 'suspendu', 'arrete'])
export type IssueIntermediaire = z.infer<typeof IssueIntermediaire>

/** Avis de la design authority avant la porte B. */
export const AvisArchitecture = z.enum(['favorable', 'avec_reserves', 'defavorable'])
export type AvisArchitecture = z.infer<typeof AvisArchitecture>

const texteCourt = z.string().trim().min(1).max(120)

/**
 * Une porte du fichier : tout champ absent prend la valeur par défaut de **cette** porte (la spec n'écrit que `libelle` et `attendus`).
 */
const parametragePorte = (defaut: ParametragePorte, issuesAjoutees: readonly IssueDePorte[] = []) =>
  z.object({
    libelle: texteCourt.default(defaut.libelle),
    /** Codes des attendus de la porte (libellés dans les fichiers de langue ; un code inconnu est affiché tel quel). */
    attendus: z.array(CodeParametre).max(30).default([...defaut.attendus]),
    issues: z.array(IssueDePorte).min(1).max(5).default([...defaut.issues]),
    /** Instance qui franchit la porte (défaut : le comité d'investissement, A comme B, UX-E21). */
    instance: TypeInstance.default(defaut.instance),
    /** Prérequis : un avis d'architecture accepté (porte B par défaut ; `null` explicite : aucun). */
    prerequis: z.enum(['avis_architecture']).nullable().default(defaut.prerequis),
    /**
     * Trimestres qui suivent la porte dont le chiffrage doit être fermé (spec : 2). **N'est plus lu par les fonctions de revue** (UX-E21 : la durée engagée est
     * celle de la revue B) ; toléré à la lecture, jamais réécrit par elles ; encore lu par `chiffrageNonFerme` jusqu'à la bascule.
     */
    trimestresFermes: z.number().int().min(0).max(8).default(defaut.trimestresFermes),
  })
  // Une issue ajoutée par une version (validé en partie, UX-E21) est ajoutée à la lecture d'un fichier client qui ne la liste pas.
  .transform((p) => ({ ...p, issues: [...p.issues, ...issuesAjoutees.filter((i) => !p.issues.includes(i))] }))

export type ParametragePorte = {
  readonly libelle: string
  readonly attendus: readonly string[]
  readonly issues: readonly IssueDePorte[]
  readonly instance: TypeInstance
  readonly prerequis: 'avis_architecture' | null
  readonly trimestresFermes: number
}

const PORTE_A: ParametragePorte = {
  libelle: 'Opportunité',
  attendus: ['valeur', 'macro_chiffrage', 'complexite', 'archi_simple', 'portefeuille_origine'],
  issues: ['go', 'ajourne', 'no_go'],
  instance: 'comite_investissement',
  prerequis: null,
  trimestresFermes: 2,
}
const PORTE_B: ParametragePorte = {
  libelle: 'Lancement',
  attendus: ['cadrage', 'chiffrage_ferme', 'valeur_declaree', 'hld', 'analyse_secu', 'lots', 'charge_transverse'],
  issues: ['go', 'go_reserves', 'go_partiel', 'ajourne', 'no_go'],
  instance: 'comite_investissement',
  prerequis: 'avis_architecture',
  trimestresFermes: 2,
}

/** Revue intermédiaire (§ 2.3) : à la demande, jamais imposée, aucun rythme (D17). */
export type ParametrageRevue = {
  readonly libelle: string
  readonly attendus: readonly string[]
  readonly issues: readonly IssueIntermediaire[]
  readonly instance: TypeInstance
  readonly prerequis: null
}
const REVUE_INTERMEDIAIRE: ParametrageRevue = {
  libelle: 'Revue intermédiaire',
  attendus: ['budget_propose', 'avancement_lots', 'raf_reestime'],
  issues: ['confirme', 'reduit', 'refuse', 'suspendu', 'arrete'],
  instance: 'comite_investissement',
  prerequis: null,
}
const parametrageRevueIntermediaire = z.object({
  libelle: texteCourt.default(REVUE_INTERMEDIAIRE.libelle),
  attendus: z.array(CodeParametre).max(30).default([...REVUE_INTERMEDIAIRE.attendus]),
  issues: z.array(IssueIntermediaire).min(1).max(5).default([...REVUE_INTERMEDIAIRE.issues]),
  instance: TypeInstance.default(REVUE_INTERMEDIAIRE.instance),
  prerequis: z.null().default(null),
})

/** Le fichier peut nommer les portes `A` et `B` (spec) : les clés sont ramenées en minuscules avant validation. */
const clesEnMinuscules = (v: unknown): unknown =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k.toLowerCase(), x])) : v

export const COMPLEXITES_PAR_DEFAUT = ['simple', 'moyenne', 'complexe'] as const

export const ParametrageValidation = z.object({
  complexites: z.array(CodeParametre).min(1).max(10).default([...COMPLEXITES_PAR_DEFAUT]),
  portes: z.preprocess(clesEnMinuscules, z.object({ a: parametragePorte(PORTE_A).prefault({}), b: parametragePorte(PORTE_B, ['go_partiel']).prefault({}) }).prefault({})),
  /** Revue intermédiaire (UX-E21) : absente d'un fichier client, elle prend ses valeurs par défaut. */
  revues: z.object({ intermediaire: parametrageRevueIntermediaire.prefault({}) }).prefault({}),
})
export type ParametrageValidation = z.infer<typeof ParametrageValidation>

export const PARAMETRAGE_VALIDATION_PAR_DEFAUT: ParametrageValidation = ParametrageValidation.parse({})

/** L'issue est-elle permise pour ce type de revue ? Elle existe pour le type (`issueDuType`) et le paramétrage du client la propose. */
export const issuePermiseRevue = (parametrage: ParametrageValidation, type: TypeRevue, issue: IssueRevue): boolean => {
  if (!issueDuType(type, issue)) return false
  const permises: readonly IssueRevue[] = type === 'intermediaire' ? parametrage.revues.intermediaire.issues : parametrage.portes[type].issues
  return permises.includes(issue)
}

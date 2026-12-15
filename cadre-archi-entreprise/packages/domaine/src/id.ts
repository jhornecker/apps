import { z } from 'zod'

/**
 * ID typés : le compilateur refuse de passer un `DecisionId` là où un `IniId` est attendu.
 * Les motifs sont ancrés et n'admettent ni `/` ni `.` : un ID valide ne peut pas sortir d'un répertoire.
 */
const id = <P extends string>(prefixe: P, motif: RegExp) => z.string().regex(motif).brand<P>()

export const IniId = id('INI', /^INI-\d{3,}$/)
/** `DEC-NNN`, ou `ADR-NNN` : les ID des ADR d'avant le registre sont conservés (ADR projet « ID, statuts et séances »). */
export const DecisionId = id('DEC', /^(?:DEC|ADR)-\d{3,}$/)
export const RegId = id('REG', /^REG-[A-Z]+-\d{2,}$/)
export const GapId = id('G', /^G-\d{2,}$/)
export const EnjId = id('ENJ', /^ENJ-\d{2,}$/)
export const CapId = id('CAP', /^CAP-\d{2,}$/)
export const AppId = id('APP', /^APP-\d{3,}$/)
/** `INS-NN`, ou `REV-AAAA-NN` : les ID des revues d'avant le registre sont conservés. */
export const InstanceId = id('INS', /^(?:INS-\d{2,}|REV-\d{4}-\d{2})$/)
export const NcId = id('NC', /^NC-\d{3,}$/)
/** `EXE-AAAA` : l'exercice budgétaire, nommé par l'année où il commence (UX-E04-F01). */
export const ExerciceId = id('EXE', /^EXE-\d{4}$/)
/** `TEC-NNN` : une technologie du catalogue (UX-E10-F04). */
export const TecId = id('TEC', /^TEC-\d{3,}$/)
/** `EVA-NNN` : une évaluation d'architecture datée d'une application (UX-E10-F07). */
/** `IDE-NNN` : une idée du pot commun (UX-E17). Devient une initiative (`INI-NNN`) à l'incorporation. */
export const IdeId = id('IDE', /^IDE-\d{3,}$/)
/** `DM-NN` : une donnée maître (UX-E23). */
export const DmId = id('DM', /^DM-\d{2,}$/)

/** ID d'un cliché ou snapshot : `CLI-AAAA-NN` (numéro dans l'année). Pas un type d'objet : écrit une fois, jamais indexé comme source de vérité. */
export const ClicheId = z.string().regex(/^CLI-\d{4}-\d{2,}$/).brand<'CLI'>()
export type ClicheId = z.infer<typeof ClicheId>

/** Campagne d'un exercice (UX-E04-F11) : `EXE-AAAA-A` (annuelle), `EXE-AAAA-T1`…`T4`, `EXE-AAAA-S1`, `S2`. Dérivé de l'exercice et de la période,
 * jamais stocké dans la campagne ; pas un objet (ni fiche ni index). */
export const CampagneId = z.string().regex(/^EXE-\d{4}-(?:A|T[1-4]|S[12])$/).brand<'CPG'>()
export type CampagneId = z.infer<typeof CampagneId>

/** Lot d'initiative (`INI-009-L1`) : adressable, rangé dans le fichier de l'initiative, jamais un type d'objet. Distinct du `LotId` d'un lot d'import. */
/** Option d'une décision (`O1`, `O2`…), numérotée dans la décision et jamais réutilisée (UX-E21, RG-REV-32). */
export const OptionId = z.string().regex(/^O[1-9]\d{0,3}$/).brand<'OPT'>()
export type OptionId = z.infer<typeof OptionId>

export const LotIniId = z.string().regex(/^INI-\d{3,}-L[1-9]\d{0,3}$/).brand<'LOT'>()
export type LotIniId = z.infer<typeof LotIniId>

/** Revue d'engagement (`INI-001-E3`) : adressable, rangée dans le fichier de l'initiative, jamais un type d'objet (UX-E21). Préfixe `E` : `R` est pris par les releases. */
export const RevueIniId = z.string().regex(/^INI-\d{3,}-E[1-9]\d{0,3}$/).brand<'RVE'>()
export type RevueIniId = z.infer<typeof RevueIniId>

/** Release d'initiative (`INI-009-R1`) : adressable, rangée dans le fichier de l'initiative, jamais un type d'objet (UX-E16). */
export const RelIniId = z.string().regex(/^INI-\d{3,}-R[1-9]\d{0,3}$/).brand<'REL'>()
export type RelIniId = z.infer<typeof RelIniId>

export type IniId = z.infer<typeof IniId>
export type DecisionId = z.infer<typeof DecisionId>
export type RegId = z.infer<typeof RegId>
export type GapId = z.infer<typeof GapId>
export type EnjId = z.infer<typeof EnjId>
export type CapId = z.infer<typeof CapId>
export type AppId = z.infer<typeof AppId>
export type InstanceId = z.infer<typeof InstanceId>
export type NcId = z.infer<typeof NcId>
export type ExerciceId = z.infer<typeof ExerciceId>
export type TecId = z.infer<typeof TecId>
export type IdeId = z.infer<typeof IdeId>
export type DmId = z.infer<typeof DmId>

/** Les types d'objets, en codes neutres : ceux du MVP, `capacite` (lot 2), `decision` et `instance` (lot 4, ils remplacent `adr` et `revue`), `exercice` (UX-E04, extension Budget), `technologie` (UX-E10-F04), `evaluation` (UX-E10-F07), `idee` (UX-E17), `donnee_maitre` (UX-E23). */
export const TYPES_OBJET = ['regle', 'enjeu', 'capacite', 'gap', 'application', 'initiative', 'decision', 'instance', 'nc', 'exercice', 'technologie', 'idee', 'donnee_maitre'] as const
export const TypeObjet = z.enum(TYPES_OBJET)
export type TypeObjet = z.infer<typeof TypeObjet>

/** Un ID d'objet quelconque. */
export const ObjetId = z.union([IniId, DecisionId, RegId, GapId, EnjId, CapId, AppId, InstanceId, NcId, ExerciceId, TecId, IdeId, DmId])
export type ObjetId = z.infer<typeof ObjetId>

const SCHEMA_ID_PAR_TYPE = {
  regle: RegId,
  enjeu: EnjId,
  capacite: CapId,
  gap: GapId,
  application: AppId,
  initiative: IniId,
  decision: DecisionId,
  instance: InstanceId,
  nc: NcId,
  exercice: ExerciceId,
  technologie: TecId,
  idee: IdeId,
  donnee_maitre: DmId,
} as const satisfies Record<TypeObjet, z.ZodType>

export type IdDuType<T extends TypeObjet> = z.infer<(typeof SCHEMA_ID_PAR_TYPE)[T]>

/** Préfixe d'ID de chaque type : `INI` pour initiative… (le préfixe du gap est `G`, suivi d'un tiret). */
export const PREFIXE_PAR_TYPE = {
  regle: 'REG',
  enjeu: 'ENJ',
  capacite: 'CAP',
  gap: 'G',
  application: 'APP',
  initiative: 'INI',
  decision: 'DEC',
  instance: 'INS',
  nc: 'NC',
  exercice: 'EXE',
  technologie: 'TEC',
  idee: 'IDE',
  donnee_maitre: 'DM',
} as const satisfies Record<TypeObjet, string>

/** Type d'objet d'un ID, `null` si ce n'est pas un ID valide. */
export const typeDepuisId = (valeur: string): TypeObjet | null => {
  for (const type of TYPES_OBJET) {
    if (SCHEMA_ID_PAR_TYPE[type].safeParse(valeur).success) return type
  }
  return null
}

export const schemaIdDuType = <T extends TypeObjet>(type: T): (typeof SCHEMA_ID_PAR_TYPE)[T] => SCHEMA_ID_PAR_TYPE[type]

/** Motif (expression régulière, en texte) des ID d'un type : sert à restreindre un schéma JSON aux types d'un périmètre. */
export const motifIdDuType = (type: TypeObjet): string => (z.toJSONSchema(SCHEMA_ID_PAR_TYPE[type]) as { pattern?: string }).pattern ?? ''

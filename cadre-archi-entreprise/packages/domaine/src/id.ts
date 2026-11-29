import { z } from 'zod'

/**
 * ID typés : le compilateur refuse de passer un `AdrId` là où un `IniId` est attendu.
 * Les motifs sont ancrés et n'admettent ni `/` ni `.` : un ID valide ne peut pas sortir d'un répertoire.
 */
const id = <P extends string>(prefixe: P, motif: RegExp) => z.string().regex(motif).brand<P>()

export const IniId = id('INI', /^INI-\d{3,}$/)
export const AdrId = id('ADR', /^ADR-\d{3,}$/)
export const RegId = id('REG', /^REG-[A-Z]+-\d{2,}$/)
export const GapId = id('G', /^G-\d{2,}$/)
export const EnjId = id('ENJ', /^ENJ-\d{2,}$/)
export const CapId = id('CAP', /^CAP-\d{2,}$/)
export const AppId = id('APP', /^APP-\d{3,}$/)
export const RevId = id('REV', /^REV-\d{4}-\d{2}$/)
export const NcId = id('NC', /^NC-\d{3,}$/)

export type IniId = z.infer<typeof IniId>
export type AdrId = z.infer<typeof AdrId>
export type RegId = z.infer<typeof RegId>
export type GapId = z.infer<typeof GapId>
export type EnjId = z.infer<typeof EnjId>
export type CapId = z.infer<typeof CapId>
export type AppId = z.infer<typeof AppId>
export type RevId = z.infer<typeof RevId>
export type NcId = z.infer<typeof NcId>

/** Les types d'objets, en codes neutres : les huit du MVP et `capacite` (lot 2). */
export const TYPES_OBJET = ['regle', 'enjeu', 'capacite', 'gap', 'application', 'initiative', 'adr', 'revue', 'nc'] as const
export const TypeObjet = z.enum(TYPES_OBJET)
export type TypeObjet = z.infer<typeof TypeObjet>

/** Un ID d'objet quelconque. */
export const ObjetId = z.union([IniId, AdrId, RegId, GapId, EnjId, CapId, AppId, RevId, NcId])
export type ObjetId = z.infer<typeof ObjetId>

const SCHEMA_ID_PAR_TYPE = {
  regle: RegId,
  enjeu: EnjId,
  capacite: CapId,
  gap: GapId,
  application: AppId,
  initiative: IniId,
  adr: AdrId,
  revue: RevId,
  nc: NcId,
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
  adr: 'ADR',
  revue: 'REV',
  nc: 'NC',
} as const satisfies Record<TypeObjet, string>

/** Type d'objet d'un ID, `null` si ce n'est pas un ID valide. */
export const typeDepuisId = (valeur: string): TypeObjet | null => {
  for (const type of TYPES_OBJET) {
    if (SCHEMA_ID_PAR_TYPE[type].safeParse(valeur).success) return type
  }
  return null
}

export const schemaIdDuType = <T extends TypeObjet>(type: T): (typeof SCHEMA_ID_PAR_TYPE)[T] => SCHEMA_ID_PAR_TYPE[type]

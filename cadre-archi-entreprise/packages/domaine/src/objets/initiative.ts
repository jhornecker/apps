import { z } from 'zod'
import { IniId } from '../id.ts'
import { Echeance } from '../temps.ts'
import { champsCommuns, Personne } from './commun.ts'

export const StatutInitiative = z.enum([
  'brouillon',
  'en_qualification',
  'en_instruction',
  'en_arbitrage',
  'decidee',
  'en_realisation',
  'cloturee',
  'abandonnee',
])
export const CategorieInitiative = z.enum(['nouveau_produit', 'evolution', 'remplacement', 'tactique'])
export const ClassementInitiative = z.enum(['cible', 'transitoire', 'tactique', 'hors_trajectoire'])
export const SourceReponse = z.enum(['edb', 'etude_opportunite', 'saisie'])
export const NatureValeur = z.enum([
  'gain_financier',
  'cout_evite',
  'risque_reduit',
  'reglementaire',
  'productivite',
  'croissance',
  'qualitatif',
])

/** Les dix questions de qualification, dans l'ordre de la spec. */
export const QUESTIONS_QUALIFICATION = [
  'enjeu',
  'sponsor',
  'nature',
  'perimetre',
  'donnees',
  'utilisateurs',
  'realisation',
  'integrations',
  'contraintes',
  'dureeDeVie',
] as const
export type QuestionQualification = (typeof QUESTIONS_QUALIFICATION)[number]

/** Une réponse garde sa source ; elle ne compte pour la complétude que si elle est validée par un humain. */
export const Reponse = z.strictObject({
  reponse: z.string().trim().min(1).nullable().default(null),
  source: SourceReponse.optional(),
  valide: z.boolean().default(false),
})
export type Reponse = z.infer<typeof Reponse>

const vide = Reponse.prefault({})
export const Qualification = z
  .strictObject({
    enjeu: vide,
    sponsor: vide,
    nature: vide,
    perimetre: vide,
    donnees: vide,
    utilisateurs: vide,
    realisation: vide,
    integrations: vide,
    contraintes: vide,
    dureeDeVie: vide,
  })
  .prefault({})
export type Qualification = z.infer<typeof Qualification>

const montant = z.number().int().min(0)

/** ROI sous toute forme : coût, nature de la valeur et valeur attendue. */
export const Valeur = z.strictObject({
  cout: z
    .strictObject({
      build: montant,
      runAnnuel: montant,
      devise: z.string().regex(/^[A-Z]{3}$/),
    })
    .nullable()
    .default(null),
  nature: z.array(NatureValeur).default([]),
  valeurAttendue: z.string().trim().min(1).nullable().default(null),
  horizonMois: z.number().int().min(1).nullable().default(null),
})
export type Valeur = z.infer<typeof Valeur>

export const Initiative = z.strictObject({
  id: IniId,
  type: z.literal('initiative'),
  statut: StatutInitiative,
  categorie: CategorieInitiative,
  classement: ClassementInitiative.nullable().default(null),
  /** Obligatoire quand le classement est `transitoire` (règle de cohérence, voir `coherence.ts`). */
  classementEcheance: Echeance.nullable().default(null),
  sponsor: z.string().trim().min(1).nullable().default(null),
  porteur: Personne.nullable().default(null),
  echeance: Echeance.nullable().default(null),
  qualification: Qualification,
  /** Calculé (réponses validées sur 10), indicatif : ne bloque jamais un passage d'étape. */
  completude: z.number().int().min(0).max(10).default(0),
  valeur: Valeur.prefault({}),
  ...champsCommuns,
})
export type Initiative = z.infer<typeof Initiative>

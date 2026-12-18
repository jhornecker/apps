import { z } from 'zod'
import { DmId } from '../id.ts'
import { DateIso } from '../temps.ts'
import { CleElement, ContenuSchema, MAX_ELEMENTS } from '../schemas.ts'
import { champsCommuns, Personne } from './commun.ts'

// Données maîtres (UX-E23, LLD docs/lld/donnees-maitres.md). Codes neutres ; libellés dans les locales du front.

/** Cycle : `active` ↔ `retiree` (une donnée retirée ne compte plus dans le plafond, reste lisible et restaurable). */
export const StatutDonneeMaitre = z.enum(['active', 'retiree'])
export type StatutDonneeMaitre = z.infer<typeof StatutDonneeMaitre>

export const FACES_CIRCULATION = ['actuel', 'cible'] as const
export const FaceCirculation = z.enum(FACES_CIRCULATION)
export type FaceCirculation = z.infer<typeof FaceCirculation>

export const BORNES_DONNEE_MAITRE = { titreMax: 80, descriptionMax: 600, resumeMax: 80, domaineMax: 60 } as const

/**
 * Graphe de circulation d'une donnée : les éléments et les flux du composant commun d'UX-E22 (positions comprises), la révision de la face
 * (contrôle de version), sa genèse et les clés des boîtes cochées « maître » à la main (hors `ElementSchema`).
 */
export const Circulation = z.strictObject({
  elements: ContenuSchema.shape.elements,
  relations: ContenuSchema.shape.relations,
  revision: z.number().int().min(0).default(0),
  genese: z.strictObject({ le: DateIso, par: Personne }).nullable().default(null),
  maitres: z.array(CleElement).max(MAX_ELEMENTS).default([]),
})
export type Circulation = z.infer<typeof Circulation>

// Structure (UX-E38, LLD docs/lld/donnees-maitres-structure.md § 2.1) : attributs de l'agrégat, Value objects, références par ID.
export const CARDINALITES = ['un', 'un_n', 'zero_n'] as const
export const Cardinalite = z.enum(CARDINALITES)
export const BORNES_STRUCTURE = { attributs: 30, attributMax: 120, valueObjects: 20, nomMax: 80, references: 20 } as const
export const CleValueObject = z.string().regex(/^[a-z0-9_]{1,40}$/)
const Attribut = z.string().trim().min(1).max(BORNES_STRUCTURE.attributMax)
export const ValueObject = z.strictObject({
  cle: CleValueObject,
  nom: z.string().trim().min(1).max(BORNES_STRUCTURE.nomMax),
  cardinalite: Cardinalite,
  attributs: z.array(Attribut).max(BORNES_STRUCTURE.attributs).default([]),
})
export type ValueObject = z.infer<typeof ValueObject>
export const Structure = z.strictObject({
  revision: z.number().int().min(0).default(0),
  attributs: z.array(Attribut).max(BORNES_STRUCTURE.attributs).default([]),
  valueObjects: z.array(ValueObject).max(BORNES_STRUCTURE.valueObjects).default([]),
  references: z.array(DmId).max(BORNES_STRUCTURE.references).default([]),
})
export type Structure = z.infer<typeof Structure>
export const STRUCTURE_VIDE: Structure = { revision: 0, attributs: [], valueObjects: [], references: [] }

export const DonneeMaitre = z.strictObject({
  id: DmId,
  type: z.literal('donnee_maitre'),
  statut: StatutDonneeMaitre,
  /** « Ce que ça décrit » (fiche). */
  description: z.string().trim().max(BORNES_DONNEE_MAITRE.descriptionMax).default(''),
  /** Une ligne pour la liste. */
  resume: z.string().trim().max(BORNES_DONNEE_MAITRE.resumeMax).default(''),
  /** Domaine de rattachement : un simple libellé libre (D2), sans lien avec les capacités. */
  domaine: z.string().trim().min(1).max(BORNES_DONNEE_MAITRE.domaineMax),
  circulation: Circulation,
  /** Cible facultative ; omise du fichier tant que nulle. */
  circulationCible: Circulation.nullable().default(null),
  /** Structure (UX-E38) ; omise du fichier tant que vide. */
  structure: Structure.default(STRUCTURE_VIDE),
  ...champsCommuns,
  titre: z.string().trim().min(1).max(BORNES_DONNEE_MAITRE.titreMax),
})
export type DonneeMaitre = z.infer<typeof DonneeMaitre>

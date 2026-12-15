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
  ...champsCommuns,
  titre: z.string().trim().min(1).max(BORNES_DONNEE_MAITRE.titreMax),
})
export type DonneeMaitre = z.infer<typeof DonneeMaitre>

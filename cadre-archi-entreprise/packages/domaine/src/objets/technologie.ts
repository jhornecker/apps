import { z } from 'zod'
import { TecId } from '../id.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns } from './commun.ts'

// Référentiel des technologies (UX-E10-F04, LLD docs/lld/UX-E10-F04.md). Codes neutres ; libellés dans `locales/fr/technologie.json`.

/** Cycle : active ↔ retirée (une technologie retirée reste lisible pour l'historique et le calcul). */
export const StatutTechnologie = z.enum(['active', 'retiree'])
export type StatutTechnologie = z.infer<typeof StatutTechnologie>

export const CategorieTechnologie = z.enum(['socle_execution', 'base_de_donnees', 'systeme', 'integration_plateforme', 'framework', 'progiciel', 'autre'])
export type CategorieTechnologie = z.infer<typeof CategorieTechnologie>

/** Positions du catalogue du porteur (F04 Q1, 6 décembre 2026) : Invest, Strategic, Tolerate, Decommission. Nulle : « non positionnée ». */
export const PositionTechnologie = z.enum(['invest', 'strategic', 'tolerate', 'decommission'])
export type PositionTechnologie = z.infer<typeof PositionTechnologie>

/** Source des dates d'une version : synchronisée (endoflife.date, F05) ou saisie à la main. */
export const SourceVersion = z.enum(['endoflife', 'manuelle'])
export type SourceVersion = z.infer<typeof SourceVersion>

/** Version majeure (« 22 », « 4.8 », « 2016 ») : jamais de « / » ni d'espace. */
export const CycleTechnologie = z.string().regex(/^[0-9A-Za-z][0-9A-Za-z._-]{0,39}$/)
export type CycleTechnologie = z.infer<typeof CycleTechnologie>

/** Produit endoflife.date (`nodejs`) : il entre dans une URL, d'où un motif fermé (ni « / », ni « .. » en tête). */
export const ProduitEndoflife = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,79}$/)
export type ProduitEndoflife = z.infer<typeof ProduitEndoflife>

/** Dernière version mineure lue de la source (« 22.11.0 ») : texte court sans caractère de contrôle. */
/** Suivi d'une technologie sans produit (UX-E10-F15, RG-RAT-04) : `manuel` = « pas suivi par endoflife.date », dates saisies à la main. */
export const SuiviEndoflife = z.enum(['manuel'])
export type SuiviEndoflife = z.infer<typeof SuiviEndoflife>

export const DerniereVersion = z.string().regex(/^[0-9A-Za-z][0-9A-Za-z._+-]{0,39}$/)

/** Ce que dit la source (ou la saisie) d'une version ; tout est facultatif. */
export const DatesVersion = z.strictObject({
  sortie: DateIso.nullable().default(null),
  finSupportActif: DateIso.nullable().default(null),
  /** Fin des correctifs de sécurité : la fin de support retenue (RG-TEC-03). */
  finSecurite: DateIso.nullable().default(null),
  supportEtendu: DateIso.nullable().default(null),
  lts: z.boolean().default(false),
  derniereVersion: DerniereVersion.nullable().default(null),
  /** Aucun calendrier publié : la version ne pénalise rien (RG-TEC-02, 09). Source : `eol: false`. */
  sansCalendrier: z.boolean().default(false),
  /** Fin des correctifs de sécurité **atteinte, date inconnue** (source : `eol: true`) : hors support, aucune date fabriquée (LLD N5-5). */
  finAtteinte: z.boolean().default(false),
  /** Support actif terminé, date inconnue (source : `support: false`). `support: true` : en cours, sans date de fin. */
  supportActifTermine: z.boolean().default(false),
  /** Support étendu terminé, date inconnue (source : `extendedSupport: false`). */
  supportEtenduTermine: z.boolean().default(false),
})
export type DatesVersion = z.infer<typeof DatesVersion>

export const VersionTechnologie = z.strictObject({
  cycle: CycleTechnologie,
  ...DatesVersion.shape,
  source: SourceVersion.default('manuelle'),
  /** Pourquoi la date est saisie à la main (« contrat éditeur ») ; requis pour corriger une version synchronisée (LLD N4-5). */
  motif: z.string().trim().min(1).max(500).nullable().default(null),
  position: PositionTechnologie.nullable().default(null),
  /** Position reprise de la version précédente à l'ajout (UX-E43 R3) : à confirmer par l'architecte. */
  positionAConfirmer: z.boolean().default(false),
  /** Dates de la source gardées à côté d'une correction à la main ; mises à jour par la synchronisation, jamais retenues. */
  valeurSource: DatesVersion.nullable().default(null),
  synchroniseeLe: DateIso.nullable().default(null),
  /** Fait daté (LLD N4-6) : dernier changement effectif de la fin de sécurité, du support actif ou du « sans calendrier ». Posé par le code. */
  finModifieeLe: DateIso.nullable().default(null),
  /** Version corrigée à la main dont la source a changé une date depuis la correction (UX-E43 R4) ; posé par le code. */
  sourceChangeeLe: DateIso.nullable().default(null),
})
export type VersionTechnologie = z.infer<typeof VersionTechnologie>

export const MAX_VERSIONS_TECHNOLOGIE = 100

export const Technologie = z
  .strictObject({
    id: TecId,
    type: z.literal('technologie'),
    statut: StatutTechnologie,
    categorie: CategorieTechnologie,
    /** Produit endoflife.date ; le poser vaut confirmation (LLD N4-4). Nul : dates saisies à la main seulement. */
    produitEndoflife: ProduitEndoflife.nullable().default(null),
    /** `manuel` : choix explicite « pas suivi par endoflife.date » (UX-E10-F15) ; exclusif d'un produit. Nul : rien de choisi. */
    suiviEndoflife: SuiviEndoflife.nullable().default(null),
    versions: z.array(VersionTechnologie).max(MAX_VERSIONS_TECHNOLOGIE).default([]),
    /** Dernière relecture des dates d'une technologie suivie à la main (UX-E43 R6). */
    relueLe: DateIso.nullable().default(null),
    ...champsCommuns,
  })
  .superRefine((t, ctx) => {
    const cycles = t.versions.map((v) => v.cycle)
    if (new Set(cycles).size !== cycles.length) ctx.addIssue({ code: 'custom', path: ['versions'], message: 'cycle_en_double' })
    if (t.produitEndoflife !== null && t.suiviEndoflife !== null) ctx.addIssue({ code: 'custom', path: ['suiviEndoflife'], message: 'suivi_incoherent' })
  })
export type Technologie = z.infer<typeof Technologie>

/** État de rattachement à endoflife.date (UX-E10-F15, RG-RAT-06), calculé à la lecture, jamais stocké. */
export const EtatRattachement = z.enum(['rattachee', 'manuel', 'non_rattachee'])
export type EtatRattachement = z.infer<typeof EtatRattachement>

export const etatRattachement = (t: Pick<Technologie, 'produitEndoflife' | 'suiviEndoflife'>): EtatRattachement =>
  t.produitEndoflife !== null ? 'rattachee' : t.suiviEndoflife === 'manuel' ? 'manuel' : 'non_rattachee'

/** Origine d'une version (UX-E43, calculée, jamais stockée) : `source` (dates de la source), `corrigee` (saisie qui remplace la source), `manuelle`. */
export const OrigineVersion = z.enum(['source', 'corrigee', 'manuelle'])
export type OrigineVersion = z.infer<typeof OrigineVersion>

export const origineVersion = (v: Pick<VersionTechnologie, 'source' | 'valeurSource'>): OrigineVersion =>
  v.source === 'endoflife' ? 'source' : v.valeurSource !== null ? 'corrigee' : 'manuelle'

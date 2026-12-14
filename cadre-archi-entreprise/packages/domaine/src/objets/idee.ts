import { z } from 'zod'
import { EnjId, IdeId, IniId } from '../id.ts'
import { DateIso } from '../temps.ts'
import { CodeParametre } from '../codes.ts'
import { IdUtilisateurPerimetre } from '../perimetres.ts'
import { UrlHttps } from '../mises-en-production.ts'
import { champsCommuns, CheminPieceJointe, Personne } from './commun.ts'

// Idéation : le pot commun des idées (UX-E17, LLD docs/lld/ideation.md). Codes neutres ; libellés dans `locales/fr/ideation.json`.

/** Cycle : `a_l_etude` → `incorporee` ou `ecartee` (et retour à l'étude pour un écart) ; `archivee` : ménage et durée de vie (I5). */
export const StatutIdee = z.enum(['a_l_etude', 'incorporee', 'ecartee', 'archivee'])
export type StatutIdee = z.infer<typeof StatutIdee>

/** Motifs d'écart (codes neutres, LLD § 2.2). */
export const MotifEcart = z.enum(['deja_couvert', 'hors_perimetre', 'pas_prioritaire', 'trop_flou', 'autre'])
export type MotifEcart = z.infer<typeof MotifEcart>

/** Gains estimés par le demandeur : facultatifs, jamais lus par un calcul (RG-IDE-04). */
export const GainsIdee = z.strictObject({
  texte: z.string().trim().min(1).max(300).nullable().default(null),
  montantAnnuel: z.number().int().min(0).nullable().default(null),
})
export type GainsIdee = z.infer<typeof GainsIdee>

export const LienDocumentIdee = z.strictObject({ libelle: z.string().trim().min(1).max(120), url: UrlHttps })
export type LienDocumentIdee = z.infer<typeof LienDocumentIdee>

/** Image de la carte du matcher : un chemin de pièce jointe (`documents/IDE-007/visuel.png`). */
export const VisuelIdee = z.strictObject({ chemin: CheminPieceJointe })
export type VisuelIdee = z.infer<typeof VisuelIdee>

export const BORNES_IDEE = {
  titreMin: 3,
  titreMax: 200,
  corpsMax: 5000,
  enjeux: 5,
  liensDocuments: 10,
  commentaires: 500,
  commentaireMax: 2000,
  explicationEcart: 1000,
  /** 10 dépôts par personne et par jour au plus (RG du § 3.3). */
  depotsParJour: 10,
  /** Taille du visuel : 2 Mo au plus (png, jpg ou webp). */
  visuelOctets: 2 * 1024 * 1024,
  ligneCarte: 140,
} as const

export const TYPES_VISUEL_IDEE = ['image/png', 'image/jpeg', 'image/webp'] as const

export const Idee = z
  .strictObject({
    id: IdeId,
    type: z.literal('idee'),
    statut: StatutIdee,
    visuel: VisuelIdee.nullable().default(null),
    gains: GainsIdee.nullable().default(null),
    /** Proposé par le demandeur ou posé par la gouvernance ; sert aux filtres, au matcher et aux droits du porteur. */
    portefeuille: CodeParametre.nullable().default(null),
    liensDocuments: z.array(LienDocumentIdee).max(BORNES_IDEE.liensDocuments).default([]),
    /** Posé par `incorporerIdee` ; omis du fichier tant que nul. */
    incorporation: z.strictObject({ initiative: IniId, par: Personne, le: DateIso }).nullable().default(null),
    /** Posé par `ecarterIdee` ; omis du fichier tant que nul. */
    ecart: z
      .strictObject({
        motif: MotifEcart,
        explication: z.string().trim().min(1).max(BORNES_IDEE.explicationEcart).nullable().default(null),
        rattacheeA: z.union([IniId, IdeId]).nullable().default(null),
        par: Personne,
        le: DateIso,
      })
      .nullable()
      .default(null),
    /** Ménage (I5) : posé par `archiverIdees` ou par l'expiration ; vidé par `restaurerIdee`. Omis du fichier tant que nul. */
    archive: z
      .strictObject({ motif: z.enum(['manuel', 'expiration', 'fusion']), statutAvant: StatutIdee.exclude(['archivee']), par: Personne, le: DateIso })
      .nullable()
      .default(null),
    /** Fusion (UX-E24) : posé sur l'idée absorbée par `fusionnerIdees` ; vidé par `annulerFusionIdee`. Omis du fichier tant que nul. */
    fusion: z
      .strictObject({
        dans: IdeId,
        par: Personne,
        le: DateIso,
        /** Soutiens ajoutés à l'idée qui reste (pas ceux qui y étaient déjà). Jamais renvoyés par l'API. */
        soutiensAjoutes: z.array(IdUtilisateurPerimetre).max(10000),
        enjeuxAjoutes: z.array(EnjId).max(BORNES_IDEE.enjeux),
      })
      .nullable()
      .default(null),
    /** Reprise (I5) : jour où une idée restaurée repart pour une durée de vie neuve ; l'échéance compte depuis elle plutôt que depuis le dépôt. Omis tant que nul. */
    repriseLe: DateIso.nullable().default(null),
    ...champsCommuns,
    titre: z.string().trim().min(BORNES_IDEE.titreMin).max(BORNES_IDEE.titreMax),
    corps: z.string().max(BORNES_IDEE.corpsMax).default(''),
  })
  .superRefine((idee, ctx) => {
    const enjeux = idee.liens.filter((l) => l.type === 'sert')
    if (enjeux.length > BORNES_IDEE.enjeux) ctx.addIssue({ code: 'custom', path: ['liens'], message: 'trop_d_enjeux' })
    if (idee.liens.length !== enjeux.length) ctx.addIssue({ code: 'custom', path: ['liens'], message: 'lien_interdit' })
    const parFusion = idee.statut === 'archivee' && idee.archive?.motif === 'fusion'
    if ((idee.fusion !== null) !== parFusion) ctx.addIssue({ code: 'custom', path: ['fusion'], message: 'fusion_incoherente' })
  })
export type Idee = z.infer<typeof Idee>

import type { Disposition, NiveauSchema, Result } from '@cadre/domaine'

/** `rendu_indisponible` : service absent, réseau, délai. `rendu_refuse` : entrée refusée ou erreur du service. */
export type ErreurRendu = { readonly code: 'rendu_indisponible' } | { readonly code: 'rendu_refuse' }

/** Faits d'un ADR pour une slide : textes et codes neutres (le service traduit), aucun objet du domaine. */
export type DonneesAdr = {
  readonly id: string
  readonly titre: string
  readonly statut: string
  readonly decideur: string
  readonly initiative?: string | undefined
  readonly contexte: string
  readonly options: string
  readonly decision: string
  readonly consequences: string
  readonly reglesEnEcart: readonly { readonly id: string; readonly titre: string }[]
}

export type DonneesPackRevue = {
  readonly revue: {
    readonly id: string
    readonly titre: string
    readonly instance: string
    readonly date: string
    readonly dureeMin: number
    readonly membres: readonly string[]
  }
  readonly sujets: readonly {
    readonly ordre: number
    readonly id: string
    readonly type: 'decision' | 'initiative'
    readonly titre: string
    readonly dureeMin?: number | undefined
    readonly decideur?: string | undefined
    readonly statut?: string | undefined
  }[]
  readonly adrs: readonly DonneesAdr[]
}

/** Schéma C1 ou C2 déjà disposé par le domaine : le service ne fait que dessiner (formes pptx natives). */
export type DonneesSchema = { readonly niveau: NiveauSchema; readonly titre: string; readonly disposition: Disposition }

export type FormatDossier = 'pptx' | 'docx'

/**
 * Faits d'un dossier d'architecture, rassemblés par le code, et textes de narration (écrits par l'assistant ou, sans lui,
 * mis en forme depuis les faits). Codes neutres : le service traduit. Aucun objet du domaine.
 */
export type DonneesDossier = {
  readonly initiative: {
    readonly id: string
    readonly titre: string
    readonly categorie: string
    readonly statut: string
    readonly classement: string | null
    readonly echeance: string | null
    readonly sponsor: string | null
    readonly porteur: string | null
    readonly completude: number
  }
  /** Photographie : date de génération et numéro de version (par format). */
  readonly photographie: { readonly date: string; readonly version: number }
  readonly narrationParIa: boolean
  readonly narration: { readonly synthese: string; readonly contexte: string; readonly solution: string; readonly risques: string; readonly recommandation: string }
  readonly qualification: readonly { readonly question: string; readonly reponse: string }[]
  readonly valeur: {
    readonly cout: { readonly build: number; readonly runAnnuel: number; readonly devise: string } | null
    readonly nature: readonly string[]
    readonly valeurAttendue: string | null
    readonly horizonMois: number | null
  }
  readonly enjeux: readonly { readonly id: string; readonly titre: string }[]
  readonly gaps: readonly { readonly id: string; readonly titre: string; readonly niveau: string | null; readonly priorite: string }[]
  readonly applications: readonly { readonly id: string; readonly titre: string; readonly nature: string; readonly hebergement: string; readonly time: string | null; readonly effet: string }[]
  readonly regles: readonly { readonly id: string; readonly titre: string; readonly force: string; readonly evaluation: string }[]
  readonly nonConformites: readonly { readonly id: string; readonly titre: string; readonly gravite: string; readonly statut: string }[]
  readonly adrs: readonly { readonly id: string; readonly titre: string; readonly statut: string; readonly decideur: string }[]
  readonly schemas: readonly DonneesSchema[]
}

/** Génération de livrables à partir de gabarits, sans IA. Le contenu rendu est un fichier pptx (ou docx pour un dossier). */
export interface RenduDocuments {
  schema(donnees: DonneesSchema): Promise<Result<Uint8Array, ErreurRendu>>
  /** Dossier d'architecture complet : pptx ou docx. */
  dossier(donnees: { readonly format: FormatDossier; readonly dossier: DonneesDossier }): Promise<Result<Uint8Array, ErreurRendu>>
  slideDecision(donnees: { readonly adr: DonneesAdr }): Promise<Result<Uint8Array, ErreurRendu>>
  packRevue(donnees: DonneesPackRevue): Promise<Result<Uint8Array, ErreurRendu>>
}

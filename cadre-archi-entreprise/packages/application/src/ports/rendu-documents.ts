import type { Result } from '@cadre/domaine'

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
    readonly type: 'adr' | 'initiative'
    readonly titre: string
    readonly dureeMin?: number | undefined
    readonly decideur?: string | undefined
    readonly statut?: string | undefined
  }[]
  readonly adrs: readonly DonneesAdr[]
}

/** Génération de livrables à partir de gabarits, sans IA. Le contenu rendu est un fichier pptx. */
export interface RenduDocuments {
  slideDecision(donnees: { readonly adr: DonneesAdr }): Promise<Result<Uint8Array, ErreurRendu>>
  packRevue(donnees: DonneesPackRevue): Promise<Result<Uint8Array, ErreurRendu>>
}

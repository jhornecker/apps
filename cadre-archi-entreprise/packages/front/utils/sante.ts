import type { CouleurStatut } from '~/utils/statuts'

/** Contrat de `GET /observabilite/sante` (voir `VueSante` côté API) : le front n'importe jamais le domaine. */
export type DureeApi = { n: number; moyenneMs: number; p50Ms: number; p95Ms: number; maxMs: number }
export type AlerteSanteApi = { code: string; gravite: 'information' | 'avertissement' | 'critique'; valeur?: number; seuil?: number }
export type VueSanteApi = {
  instant: string
  demarreLe: string
  depuis: string
  fenetreMin: 15 | 60 | 1440
  mesuresActives: boolean
  assistantActif: boolean
  statut: 'ok' | 'degrade' | 'critique'
  alertes: readonly AlerteSanteApi[]
  observations: {
    requetes: { total: number; succes: number; erreursClient: number; erreursServeur: number; duree: DureeApi; routes: readonly { methode: string; route: string; n: number; erreursServeur: number; moyenneMs: number; p95Ms: number; maxMs: number }[] }
    ia: { appels: number; echecs: number; indisponibles: number; jetonsEntree: number; jetonsSortie: number; duree: DureeApi; modeles: readonly { modele: string | null; appels: number; echecs: number; jetonsEntree: number; jetonsSortie: number; dureeMoyenneMs: number }[]; usages: readonly { usage: string; appels: number; echecs: number }[] }
    rendu: { generations: number; echecs: number; duree: DureeApi; documents: readonly { document: string; generations: number; echecs: number; dureeMoyenneMs: number; dureeMaxMs: number }[] }
    index: { reconstructions: number; echecs: number; derniere: { instant: string; objets: number; dureeMs: number; issue: 'ok' | 'echec' } | null; duree: DureeApi }
    erreurs: readonly { source: string; code: string; n: number; dernierLe: string }[]
    fenetreTronquee: boolean
  }
}

export const FENETRES = [15, 60, 1440] as const

/** Couleur de pastille du statut global (mêmes couleurs de statut dans tous les thèmes). */
export const couleurSante = (statut: VueSanteApi['statut']): CouleurStatut => {
  if (statut === 'ok') return 'conforme'
  if (statut === 'degrade') return 'attente'
  return 'ecart'
}
export const couleurGravite = (g: AlerteSanteApi['gravite']): CouleurStatut => {
  if (g === 'critique') return 'ecart'
  if (g === 'avertissement') return 'attente'
  return 'brouillon'
}

/** Une durée en millisecondes ou, au-delà de 10 s, en secondes (une décimale) : le libellé est `sante.duree.ms` ou `sante.duree.s`. */
export const decomposerDuree = (ms: number): { cle: 'ms' | 's'; valeur: number } =>
  ms >= 10_000 ? { cle: 's', valeur: Math.round(ms / 100) / 10 } : { cle: 'ms', valeur: Math.round(ms) }

/** Part en pourcentage, une décimale ; 0 sans total. */
export const part = (n: number, total: number): number => (total === 0 ? 0 : Math.round((n / total) * 1000) / 10)

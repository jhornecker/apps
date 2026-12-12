import type { NomsApi } from '~/utils/personnes'
import type { CouleurStatut } from '~/utils/statuts'
import type { Geste } from '~/utils/notation'
import type { ValeurDeclareeApi } from '~/utils/valeur'

/** Forme de `GET /objets/:id/validation` telle que le front la lit (le contrat complet est côté API). */
export type AttenduApi = { code: string; statut: 'fourni' | 'partiel' | 'non_demarre'; calcule: boolean; note: string | null }
export type RefDecisionApi = { id: string; statut: string }
export type PorteApi = {
  code: 'a' | 'b'; libelle: string; etat: 'franchie' | 'ajournee' | 'refusee' | 'prevue' | 'a_preparer'; issue: string | null; issuesPermises: readonly string[]
  /** Gestes annoncés par le serveur : proposer la décision (rôle), et chaque issue (porte B franchie sans valeur : `valeur_non_declaree`). */
  proposer: Geste; issuesProposables: readonly { issue: string; geste: Geste }[]
  prevue: string | null; franchieLe: string | null; instance: string; decision: string | null; decisionOuverte: RefDecisionApi | null
  attendus: readonly AttenduApi[]; score: { fournis: number; total: number; pourcent: number }
  avis: { requis: boolean; decision: string | null; avis: string | null; demande: RefDecisionApi | null; prochaineSeance: { id: string; date: string } | null } | null
}
export type EtapeParcoursApi = { code: 'idee' | 'porte_a' | 'avant_projet' | 'porte_b' | 'construction' | 'livree'; etat: 'fait' | 'courant' | 'a_venir' }
export type AlerteValidationApi = { code: string; niveau: 'rouge' | 'orange'; cible?: string }
export type ValidationApi = {
  initiative: string; validation: string; modifiable: boolean
  complexite: { valeur: string | null; proposee: string | null; validePar: string | null; choix: readonly string[] }
  /** Noms des personnes citées (validation de la complexité) ; un identifiant inconnu en est absent. */
  noms?: NomsApi
  maturiteChiffrage: 'indicative' | 'macro' | 'fermee'
  parcours: readonly EtapeParcoursApi[]; portes: readonly PorteApi[]; alertes: readonly AlerteValidationApi[]
  /** Météo calculée par le serveur (seuils, horloge) : le front ne garde que la mise en forme. */
  gouvernance: SyntheseGouvernanceApi
  /** Détail de l'attendu « Valeur déclarée » de la porte B (UX-E08-F02, RG-VPB-05). */
  valeurDeclaree: ValeurDeclareeApi
}
export type MeteoCode = 'soleil' | 'nuage' | 'orage' | 'neutre'
export type RaisonMeteo = 'sans_echeance' | 'echeance_depassee' | 'alerte_rouge' | 'retard' | 'alerte_orange' | 'a_jour'
export type SyntheseGouvernanceApi = {
  etape: EtapeParcoursApi['code'] | null
  prochaine: { porte: 'a' | 'b'; date: string; jours: number; pourcent: number } | null
  meteo: MeteoCode
  raison: RaisonMeteo
}

export const STATUTS_ATTENDU = ['fourni', 'partiel', 'non_demarre'] as const

const COULEURS_ETAT_PORTE: Readonly<Record<string, CouleurStatut>> = { franchie: 'conforme', ajournee: 'attente', refusee: 'ecart', prevue: 'attente', a_preparer: 'attente' }
const COULEURS_AVIS: Readonly<Record<string, CouleurStatut>> = { favorable: 'conforme', avec_reserves: 'attente', defavorable: 'ecart' }

export const couleurEtatPorte = (etat: string): CouleurStatut => COULEURS_ETAT_PORTE[etat] ?? 'brouillon'
export const couleurAvis = (avis: string): CouleurStatut => COULEURS_AVIS[avis] ?? 'brouillon'

/** Une porte B dont l'avis est requis mais ni demandé ni rendu : la ligne est mise en évidence (alerte rouge de la spec). */
export const avisManquant = (porte: PorteApi): boolean => porte.avis !== null && porte.avis.requis && porte.avis.decision === null && porte.avis.demande === null

/** Un attendu s'affiche selon son état : coche (fourni), points (partiel), cercle (non démarré). */
export const symboleAttendu = (statut: string): 'coche' | 'points' | 'cercle' => {
  if (statut === 'fourni') return 'coche'
  if (statut === 'partiel') return 'points'
  return 'cercle'
}

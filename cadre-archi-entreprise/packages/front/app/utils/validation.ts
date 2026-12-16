import type { NomsApi } from '~/utils/personnes'
import type { ValeurDeclareeApi } from '~/utils/valeur'

/**
 * Forme de `GET /objets/:id/validation` telle que le front la lit : parcours, complexité, alertes, météo et valeur déclarée. Les revues d'engagement (portes A et B,
 * revues intermédiaires, leurs attendus, gestes et volet budgétaire) ont leur propre lecture, `GET /initiatives/:id/reviews` (`api/revues.types.ts`) : plus aucune porte ici.
 */
export type EtapeParcoursApi = { code: 'idee' | 'porte_a' | 'avant_projet' | 'porte_b' | 'construction' | 'livree'; etat: 'fait' | 'courant' | 'a_venir' }
export type AlerteValidationApi = { code: string; niveau: 'rouge' | 'orange'; cible?: string }
export type ValidationApi = {
  initiative: string; validation: string; modifiable: boolean
  complexite: { valeur: string | null; proposee: string | null; validePar: string | null; choix: readonly string[] }
  /** Noms des personnes citées (validation de la complexité) ; un identifiant inconnu en est absent. */
  noms?: NomsApi
  maturiteChiffrage: 'indicative' | 'macro' | 'fermee'
  parcours: readonly EtapeParcoursApi[]; alertes: readonly AlerteValidationApi[]
  /** Météo calculée par le serveur (seuils, horloge) : le front ne garde que la mise en forme. */
  gouvernance: SyntheseGouvernanceApi
  /** Détail de l'attendu « Valeur déclarée » de la porte B (UX-E08-F02, RG-VPB-05). */
  valeurDeclaree: ValeurDeclareeApi
  /** Toutes les décisions qui portent sur l'initiative (ADR, arbitrages, portes), avec leur séance éventuelle. */
  decisionsLiees?: readonly { id: string; titre: string; statut: string; typeDecision: string | null; date: string | null; seance: string | null }[]
}
export type MeteoCode = 'soleil' | 'nuage' | 'orage' | 'neutre'
export type RaisonMeteo = 'sans_echeance' | 'echeance_depassee' | 'alerte_rouge' | 'seance_proche_dossier_incomplet' | 'alerte_orange' | 'a_jour'
export type SyntheseGouvernanceApi = {
  etape: EtapeParcoursApi['code'] | null
  prochaine: { porte: 'a' | 'b'; date: string; jours: number; pourcent: number } | null
  meteo: MeteoCode
  raison: RaisonMeteo
}

/**
 * Forme d'une porte telle que l'ancienne lecture `lireValidation` la rendait : plus lue par le front (les revues la remplacent, UX-E21-R6). Le type ne reste que pour les
 * données générées des tests (`tests/socle/valeur-fixtures.ts`, snapshot écrit par `packages/application`), à retirer avec elles quand le serveur n'enverra plus `portes`.
 */
export type PorteApi = Record<string, unknown>

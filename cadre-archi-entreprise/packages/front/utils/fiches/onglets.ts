import type { InitiativeValeur } from '~/utils/valeur'
import type { FicheVue } from './types'

// Onglets de la fiche générique (sortis de `pages/fiches/[id].vue`, audit UX-E10-L4 m7) : quels onglets selon le type, lesquels s'ouvrent par l'URL.

export type OngletFiche = { cle: string; libelle: string; compteur?: number }
type Traduire = (cle: string) => string

/**
 * Onglets qu'on peut ouvrir par l'URL (`?onglet=`) : `budget` (lien « chiffrer » de l'étape Arbitrer, UX-E04-F17, et fiche latérale F20),
 * `notation` (liens « Noter » de la carte TIME et du parc, UX-E10-F08, F09), `evaluations` (fil d'une évaluation, UX-E10-F11), `valeur` (lien « Compléter » de la porte B
 * et « Noter » de la synthèse, UX-E08-F02, F03). Autre valeur ou absente : la synthèse.
 */
export const ONGLETS_URL = ['budget', 'notation', 'evaluations', 'valeur'] as const
export const ongletDeUrl = (q: unknown): string => (typeof q === 'string' && (ONGLETS_URL as readonly string[]).includes(q) ? q : 'synthese')

/** Propriétés de l'onglet Valeur (UX-E08-F03) tirées de la fiche : l'initiative telle que lue, son titre et son portefeuille. */
export const propsOngletValeur = (fiche: FicheVue): { id: string; titre: string; portefeuille: string | null; initiative: InitiativeValeur } => ({
  id: fiche.id,
  titre: fiche.titre,
  portefeuille: (fiche.brut['portefeuille'] as string | null | undefined) ?? null,
  initiative: fiche.brut as InitiativeValeur,
})

const longueur = (x: unknown): number => (Array.isArray(x) ? x.length : 0)

/** Onglets propres à un type d'objet, entre la synthèse et les onglets communs. */
const propres = (fiche: FicheVue, t: Traduire, budget: boolean): OngletFiche[] => {
  switch (fiche.type) {
    case 'initiative':
      return [
        { cle: 'qualification', libelle: t('fiche.onglet.qualification') },
        { cle: 'valeur', libelle: t('fiche.onglet.valeur') },
        { cle: 'lots', libelle: t('fiche.onglet.lots'), compteur: longueur(fiche.brut['lots']) },
        { cle: 'planning', libelle: t('fiche.onglet.planning') },
        ...(budget ? [{ cle: 'budget', libelle: t('fiche.onglet.budget') }] : []),
        { cle: 'gouvernance', libelle: t('fiche.onglet.gouvernance') },
        { cle: 'schemas', libelle: t('fiche.onglet.schemas') },
        { cle: 'decisions', libelle: t('fiche.onglet.decisions') },
      ]
    case 'application':
      return [
        { cle: 'notation', libelle: t('fiche.onglet.notation') },
        { cle: 'evaluations', libelle: t('fiche.onglet.evaluations'), compteur: fiche.citePar.find((g) => g.type === 'evaluation')?.lignes.length ?? 0 },
      ]
    case 'scenario':
      return [{ cle: 'placements', libelle: t('fiche.onglet.placements'), compteur: longueur(fiche.brut['placements']) }]
    case 'instance':
      return [{ cle: 'seance', libelle: t('fiche.onglet.seance') }]
    case 'decision': {
      const taches = Array.isArray(fiche.brut['taches']) ? (fiche.brut['taches'] as { statut: string }[]) : []
      return [{ cle: 'decisions', libelle: t('fiche.onglet.decisions'), compteur: taches.filter((x) => x.statut === 'todo').length }]
    }
    default:
      return []
  }
}

/** Tous les onglets de la fiche : synthèse, onglets du type, commentaires, documents, historique. */
export const ongletsFiche = (fiche: FicheVue | undefined, t: Traduire, budget: boolean): OngletFiche[] => [
  { cle: 'synthese', libelle: t('fiche.onglet.synthese') },
  ...(fiche === undefined ? [] : propres(fiche, t, budget)),
  { cle: 'commentaires', libelle: t('fiche.onglet.commentaires'), compteur: fiche?.commentaires.length ?? 0 },
  { cle: 'documents', libelle: t('fiche.onglet.documents'), compteur: fiche?.piecesJointes.length ?? 0 },
  { cle: 'historique', libelle: t('fiche.onglet.historique') },
]

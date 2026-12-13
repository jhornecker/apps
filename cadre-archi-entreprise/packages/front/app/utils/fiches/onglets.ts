import type { InitiativeValeur } from '~/utils/valeur'
import type { FicheVue } from './types'

// Onglets de la fiche générique (sortis de `pages/fiches/[id].vue`, audit UX-E10-L4 m7) : quels onglets selon le type, lesquels s'ouvrent par l'URL.

export type OngletFiche = { cle: string; libelle: string; compteur?: number; note?: number }
type Traduire = (cle: string) => string

/**
 * Tous les onglets s'ouvrent par l'URL (`?onglet=`), sans exception : retour arrière, rechargement et lien direct rouvrent le même onglet (UX-E19). `synthese` est l'onglet
 * par défaut (sans paramètre). Une valeur inconnue ouvre la synthèse ; le composable `useOngletUrl` écarte aussi un onglet que l'objet n'a pas.
 */
export const ONGLETS_URL = [
  'synthese', 'adequation-fonctionnelle', 'adequation-technique', 'qualification', 'valeur', 'lots', 'planning', 'budget', 'gouvernance', 'mep', 'schemas', 'decisions', 'seance',
  'commentaires', 'documents', 'historique',
] as const
/** Anciens liens (carte TIME, fil d'une évaluation, signets) : « Notation » et « Évaluations » disparaissent, leur lien est redirigé vers l'adéquation qui les remplace. */
export const ONGLETS_ANCIENS: Readonly<Record<string, string>> = { notation: 'adequation-fonctionnelle', evaluations: 'adequation-technique' }
export const ongletAncien = (q: unknown): string | null => (typeof q === 'string' ? (ONGLETS_ANCIENS[q] ?? null) : null)
export const ongletDeUrl = (q: unknown): string => {
  const ancien = ongletAncien(q)
  if (ancien !== null) return ancien
  return typeof q === 'string' && (ONGLETS_URL as readonly string[]).includes(q) ? q : 'synthese'
}

/** Propriétés de l'onglet Valeur (UX-E08-F03) tirées de la fiche : l'initiative telle que lue, son titre et son portefeuille. */
export const propsOngletValeur = (fiche: FicheVue): { id: string; titre: string; portefeuille: string | null; initiative: InitiativeValeur } => ({
  id: fiche.id,
  titre: fiche.titre,
  portefeuille: (fiche.brut['portefeuille'] as string | null | undefined) ?? null,
  initiative: fiche.brut as InitiativeValeur,
})

/** Note retenue d'une adéquation, montrée en pastille sur l'onglet ; sans note, pas de pastille. */
const note = (x: unknown): { note?: number } => (typeof x === 'number' ? { note: x } : {})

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
        { cle: 'mep', libelle: t('fiche.onglet.mep') },
        { cle: 'schemas', libelle: t('fiche.onglet.schemas') },
        { cle: 'decisions', libelle: t('fiche.onglet.decisions') },
      ]
    case 'application':
      return [
        { cle: 'adequation-fonctionnelle', libelle: t('adequation.onglet.fonctionnelle'), ...note(fiche.brut['adequationFonctionnelle']) },
        { cle: 'adequation-technique', libelle: t('adequation.onglet.technique'), ...note(fiche.brut['santeTechnique']) },
      ]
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

import type { InitiativeValeur } from '~/utils/valeur'
import type { FicheVue } from './types'
import { ongletMasque } from '~/utils/menu-profil'
import { profilEffectif } from '~/utils/vue-en-tant-que'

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
  // Fiche initiative refondue (UX-E20) : sept onglets, dont six regroupent d'anciens onglets.
  'qualification-valeur', 'planning-budget', 'realisation', 'architecture', 'echanges',
] as const

/** Fiche initiative : les anciens onglets (signets, liens d'autres écrans) sont redirigés vers l'onglet qui les regroupe (UX-E20, décision I11). */
export const ONGLETS_ANCIENS_INITIATIVE: Readonly<Record<string, string>> = {
  qualification: 'qualification-valeur', valeur: 'qualification-valeur',
  'planning-budget': 'budget',
  lots: 'realisation', mep: 'realisation',
  decisions: 'gouvernance', seance: 'gouvernance',
  schemas: 'architecture',
  commentaires: 'echanges', documents: 'echanges',
}
export const ongletAncienInitiative = (q: unknown): string | null => (typeof q === 'string' ? (ONGLETS_ANCIENS_INITIATIVE[q] ?? null) : null)
/** Anciens liens (carte TIME, fil d'une évaluation, signets) : « Notation » et « Évaluations » disparaissent, leur lien est redirigé vers l'adéquation qui les remplace. */
export const ONGLETS_ANCIENS: Readonly<Record<string, string>> = { notation: 'adequation-fonctionnelle', evaluations: 'adequation-technique', adequation_fonctionnelle: 'adequation-fonctionnelle', adequation_technique: 'adequation-technique' }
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

/** Décision de porte (UX-E21) ou d'arbitrage : seulement Synthèse et Échanges. */
const estDecisionRefondue = (fiche: FicheVue): boolean => fiche.type === 'decision' && (fiche.brut['typeDecision'] === 'porte' || fiche.brut['typeDecision'] === 'arbitrage')

/** Onglets propres à un type d'objet, entre la synthèse et les onglets communs. */
const propres = (fiche: FicheVue, t: Traduire, budget: boolean): OngletFiche[] => {
  switch (fiche.type) {
    case 'initiative':
      return [
        { cle: 'realisation', libelle: t('fiche.onglet.realisation'), compteur: longueur(fiche.brut['lots']) },
        { cle: 'planning', libelle: t('fiche.onglet.planning') },
        ...(budget ? [{ cle: 'budget', libelle: t('fiche.onglet.budget') }] : []),
        { cle: 'gouvernance', libelle: t('fiche.onglet.gouvernance') },
        { cle: 'architecture', libelle: t('fiche.onglet.architecture') },
        { cle: 'qualification-valeur', libelle: t('fiche.onglet.qualification_valeur') },
      ]
    case 'application':
      return [
        { cle: 'adequation-fonctionnelle', libelle: t('adequation.onglet.fonctionnelle'), ...note(fiche.brut['adequationFonctionnelle']) },
        { cle: 'adequation-technique', libelle: t('adequation.onglet.technique'), ...note(fiche.brut['santeTechnique']) },
      ]
    case 'instance':
      return []
    case 'decision':
      return []
    default:
      return []
  }
}

/** Tous les onglets de la fiche : synthèse, onglets du type, commentaires, documents, historique. */
export const ongletsFiche = (fiche: FicheVue | undefined, t: Traduire, budget: boolean): OngletFiche[] =>
  tousLesOnglets(fiche, t, budget).filter((o) => fiche === undefined || !ongletMasque(profilEffectif.value, fiche.type, o.cle))

/** Onglets avant le masquage par profil (carte des accès, 18 décembre 2026). */
const tousLesOnglets = (fiche: FicheVue | undefined, t: Traduire, budget: boolean): OngletFiche[] =>
  fiche?.type === 'initiative'
    // Initiative : « Échanges » réunit commentaires et documents ; l'historique devient un lien en bas de la synthèse (l'onglet reste joignable par l'URL, sans être affiché).
    ? [
        { cle: 'synthese', libelle: t('fiche.onglet.synthese') },
        ...propres(fiche, t, budget),
        { cle: 'echanges', libelle: t('fiche.onglet.echanges'), compteur: fiche.commentaires.length + fiche.piecesJointes.length },
      ]
    // Tous les autres objets suivent le même modèle (UX-E27) : Synthèse, onglets propres, puis « Échanges » (commentaires et documents) ; l'historique est un lien de la synthèse.
    : [
        { cle: 'synthese', libelle: t('fiche.onglet.synthese') },
        ...(fiche === undefined || estDecisionRefondue(fiche) ? [] : propres(fiche, t, budget)),
        { cle: 'commentaires', libelle: t('fiche.onglet.echanges'), compteur: (fiche?.commentaires.length ?? 0) + (fiche?.piecesJointes.length ?? 0) },
        // Décision (porte, arbitrage, ADR) : la trace des transitions et les tâches d'instruction ont leur onglet, à côté d'Échanges (17 déc.).
        ...(fiche?.type === 'decision' ? [{ cle: 'decisions', libelle: t('fiche.onglet.decisions_transitions') }] : []),
      ]

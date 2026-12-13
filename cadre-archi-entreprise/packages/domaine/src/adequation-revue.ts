import { type AxeNotation } from './notation-champs.ts'
import { etatRevue, type EntreesRevue, type EtatRevue, type SignalRevue } from './notation.ts'

// Revue par onglet de la fiche application (UX-E19-F01, LLD docs/lld/UX-E19.md § 2.4). À part de `adequation.ts` : `notation.ts` dépend de l'application.

type AppDeuxAxes = {
  readonly santeTechnique: number | null
  readonly adequationFonctionnelle: number | null
  readonly revueFonctionnelLe: string | null
  readonly revueTechniqueLe: string | null
  readonly revueNotationLe?: string | null
  readonly modifieLe: string
}

/** Motifs propres à l'onglet technique ; `livraison` et `revue_planifiee` valent pour les deux. */
const MOTIFS_TECHNIQUES: readonly SignalRevue['motif'][] = ['fin_support', 'referentiel_techno', 'revue_architecture']

/**
 * État de revue d'un onglet : l'axe `adequation` est l'onglet fonctionnel, `sante` l'onglet technique. La fin de support et le
 * référentiel des technologies ne concernent que le technique. Sans date propre à l'onglet, on retombe sur l'ancienne date commune.
 */
export const etatRevueAxe = (axe: AxeNotation, e: Omit<EntreesRevue, 'app'> & { readonly app: AppDeuxAxes }): EtatRevue => {
  const technique = axe === 'sante'
  const propre = technique ? e.app.revueTechniqueLe : e.app.revueFonctionnelLe
  return etatRevue({
    ...e,
    app: { santeTechnique: e.app.santeTechnique, adequationFonctionnelle: e.app.adequationFonctionnelle, modifieLe: e.app.modifieLe, revueNotationLe: propre ?? e.app.revueNotationLe ?? null },
    evenements: technique ? e.evenements : e.evenements.filter((s) => !MOTIFS_TECHNIQUES.includes(s.motif)),
    finDeSupport: technique ? e.finDeSupport : null,
  })
}


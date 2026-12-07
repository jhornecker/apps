/**
 * Cadre commun des vues de la campagne (UX-E04-F08) : configuration des vues. Aucune règle : ici on ne fait que nommer et ranger.
 */

// --- Vues ---

export type CleVue = 'grille' | 'simplifiee' | 'capacitaire' | 'budget' | 'cloture'
export type GroupeVue = 'principal' | 'roadmap' | 'cloture'
export type VueCampagne = {
  readonly cle: CleVue
  /** `principal` : segments de la barre (Grille, Roadmap) ; `roadmap` : sous-vues de la Roadmap. */
  readonly groupe: GroupeVue
  /** Vue disponible : sinon le segment est affiché désactivé (la barre ne change jamais de forme, V8-2). */
  readonly livree: boolean
  /** Sous-vue qui n'a de sens qu'avec l'extension Capacité (absente de la barre sinon). */
  readonly capacite?: true
}
/** Les trois vues Roadmap sont livrées (L5, UX-E04-F09) ; la barre n'a pas changé de forme. */
export const VUES_CAMPAGNE: readonly VueCampagne[] = [
  { cle: 'grille', groupe: 'principal', livree: true },
  { cle: 'simplifiee', groupe: 'roadmap', livree: true },
  { cle: 'capacitaire', groupe: 'roadmap', livree: true, capacite: true },
  { cle: 'budget', groupe: 'roadmap', livree: true },
  /** Étape « 3 · Clôturer » (UX-E04-F19, lot L11). */
  { cle: 'cloture', groupe: 'cloture', livree: true },
]
export const VUE_PAR_DEFAUT: CleVue = 'grille'
export const vueDeCle = (cle: unknown): VueCampagne | undefined => VUES_CAMPAGNE.find((v) => v.cle === cle)
/** Vue demandée par l'URL, ramenée à une vue livrée : une vue inconnue ou « à venir » ouvre la grille. */
export const vueLivree = (brut: unknown): CleVue => {
  const v = vueDeCle(brut)
  return v?.livree === true ? v.cle : VUE_PAR_DEFAUT
}

/**
 * Cadre commun des vues de la campagne (UX-E04-F08) : types du bandeau (réponse de `GET /budget/exercices/:id/bandeau`), configuration des vues,
 * état d'affichage de l'accordéon. Aucune règle : les chiffres et les alertes viennent du serveur ; ici on ne fait que nommer, ranger et mémoriser.
 */

export type CapaciteTrimestreApi = {
  trimestre: string
  etpDatees: number
  etpTous: number
  capaciteEtp: number | null
  depasse: boolean
  portefeuillesEnDepassement: readonly string[]
}

export type LigneEnveloppeApi = {
  portefeuille: string | null
  enveloppe: number | null
  surReserve: boolean
  reference: number | null
  total: number
  ferme: number
  provisoire: number
  report: number
  ecart: number | null
  capacite: readonly CapaciteTrimestreApi[] | null
}

export type SyntheseCampagneApi = {
  exercice: string
  annee: number
  trimestres: readonly string[]
  enveloppe: number | null
  fraisStructure: number
  runExistant: number
  reliquats: number
  disponible: number | null
  ferme: number
  avecAPlacer: number
  provisoire: number
  ecart: number | null
  ecartFerme: number | null
  report: number
  sommeEnveloppes: number
  reserve: number | null
  portefeuilles: readonly LigneEnveloppeApi[]
  capacite: readonly CapaciteTrimestreApi[] | null
  alertes: readonly 'enveloppes_superieures_au_disponible'[]
}

export type BandeauCampagneApi = {
  synthese: SyntheseCampagneApi
  edition: { modifications: number; dernierSnapshot: { id: string; nom: string } | null; peutPrendre: boolean }
  statut: 'ouvert' | 'clos'
}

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
export const estVueRoadmap = (cle: CleVue): boolean => vueDeCle(cle)?.groupe === 'roadmap'

// --- Accordéon du bandeau (cookie d'affichage, V8-4) ---

export const COOKIE_BANDEAU = 'cadre_bandeau'
/** État mémorisé par vue : `true` déplié, `false` replié ; absent, le défaut de la vue. */
export type EtatsBandeau = Partial<Record<CleVue, boolean>>
/** Défaut : déplié en grille, replié en Roadmap. */
export const depliParDefaut = (vue: CleVue): boolean => !estVueRoadmap(vue)
/** Cookie lu : tout ce qui n'est pas un objet de booléens par vue connue est ignoré. */
export const etatsValides = (valeur: unknown): EtatsBandeau => {
  if (typeof valeur !== 'object' || valeur === null) return {}
  const source = valeur as Record<string, unknown>
  return Object.fromEntries(VUES_CAMPAGNE.flatMap((v) => (typeof source[v.cle] === 'boolean' ? [[v.cle, source[v.cle]]] : [])))
}
export const estDeplie = (etats: EtatsBandeau, vue: CleVue): boolean => etats[vue] ?? depliParDefaut(vue)

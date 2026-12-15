/**
 * SIMULÉ (maquette UX-E36, consommé et dépassements) : calculs de l'atterrissage d'une initiative sur ses trimestres, en euros.
 * Ces règles seront écrites côté serveur (LLD) ; ici elles vivent dans le front, sans rien enregistrer, et sont reprises telles quelles
 * par la LLD : prévu linéaire par défaut, consommé réel saisi à la main, dépassement jamais absorbé tout seul.
 *
 * Atterrissage projeté = consommé réel des trimestres saisis + prévu (éventuellement modulé) des trimestres non saisis.
 */
export type TrimestreAtterrissage = {
  libelle: string
  /** Prévu d'origine : budget réparti à parts égales. */
  prevu: number
  /** Prévu modulé à la main pour rattraper un dépassement ; nul = prévu d'origine. */
  module: number | null
  /** Consommé réel saisi à la main ; nul = pas encore de relevé. */
  consomme: number | null
}

export type SituationAtterrissage = {
  budget: number
  consomme: number
  atterrissage: number
  /** Positif = dépassement projeté, négatif = marge. */
  ecart: number
  /** Trimestres avec un relevé, puis ceux qui restent à venir (sans relevé). */
  releves: number
  restants: number
}

export const prevuEffectif = (t: TrimestreAtterrissage): number => t.module ?? t.prevu

/** Répartition linéaire : le budget réparti à parts égales (l'arrondi à l'euro va sur le dernier trimestre). */
export const repartirLineaire = (budget: number, n: number): number[] => {
  if (n <= 0) return []
  const part = Math.floor(budget / n)
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? budget - part * (n - 1) : part))
}

export const situation = (trimestres: readonly TrimestreAtterrissage[], budget: number): SituationAtterrissage => {
  let consomme = 0
  let atterrissage = 0
  let releves = 0
  for (const t of trimestres) {
    if (t.consomme !== null) { consomme += t.consomme; atterrissage += t.consomme; releves++ } else atterrissage += prevuEffectif(t)
  }
  return { budget, consomme, atterrissage, ecart: atterrissage - budget, releves, restants: trimestres.length - releves }
}

/** Écart d'un trimestre saisi (consommé − prévu effectif) ; nul sans relevé. */
export const ecartTrimestre = (t: TrimestreAtterrissage): number | null => (t.consomme === null ? null : t.consomme - prevuEffectif(t))

/** Trimestres modulables : ceux sans relevé (un trimestre saisi est figé). */
export const modulables = (trimestres: readonly TrimestreAtterrissage[]): TrimestreAtterrissage[] => trimestres.filter((t) => t.consomme === null)

/**
 * Montant à répartir entre les trimestres restants pour atterrir au budget : budget − consommé réel. Répartition à parts égales proposée
 * par « Répartir à parts égales » (jamais négative).
 */
export const repartitionEgale = (trimestres: readonly TrimestreAtterrissage[], budget: number): Record<string, number> => {
  const restants = modulables(trimestres)
  const aRepartir = Math.max(0, budget - trimestres.reduce((s, t) => s + (t.consomme ?? 0), 0))
  const parts = repartirLineaire(aRepartir, restants.length)
  return Object.fromEntries(restants.map((t, i) => [t.libelle, parts[i] ?? 0]))
}

/** Écart restant après une modulation proposée (`nouveaux` : libellé → montant) : 0 = rattrapé, positif = encore au-dessus du budget. */
export const ecartApresModulation = (trimestres: readonly TrimestreAtterrissage[], nouveaux: Readonly<Record<string, number>>, budget: number): number =>
  situation(trimestres.map((t) => (t.consomme === null && t.libelle in nouveaux ? { ...t, module: nouveaux[t.libelle] ?? t.prevu } : t)), budget).ecart

/** Lit une saisie en k€ (« 40 », « 12,5 », espaces tolérés) : euros, `null` si vide, `'invalide'` sinon. */
export const lireMontantK = (saisie: string | undefined): number | null | 'invalide' => {
  const v = (saisie ?? '').replaceAll(/\s/g, '').replace(',', '.')
  if (v === '') return null
  return /^\d{1,9}(\.\d{1,2})?$/.test(v) ? Number(v) * 1_000 : 'invalide'
}

export type EtatTrimestre = 'clos' | 'en_cours' | 'a_venir'
/** Un trimestre avec relevé est clos ; le premier sans relevé est en cours ; les suivants sont à venir. */
export const etatsTrimestres = (trimestres: readonly TrimestreAtterrissage[]): EtatTrimestre[] => {
  let courant = false
  return trimestres.map((t) => {
    if (t.consomme !== null) return 'clos'
    if (courant) return 'a_venir'
    courant = true
    return 'en_cours'
  })
}

/** Numéro d'une décision (`DEC-041` → 41) ; 0 si l'identifiant n'a pas cette forme. */
export const numeroDecision = (id: string): number => Number(/^DEC-(\d+)$/.exec(id)?.[1] ?? 0)
export const identifiantDecision = (n: number): string => `DEC-${String(n).padStart(3, '0')}`

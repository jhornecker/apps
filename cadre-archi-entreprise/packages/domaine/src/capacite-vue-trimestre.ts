import { SEUIL_ALLONGER_TRIMESTRES, SEUIL_STAFFER_TRIMESTRES } from './budget.ts'

// Vue capacitaire au trimestre (UX-E03-F04) : besoin en développeurs d'un portefeuille par trimestre, comparé à son enveloppe de squads.
// Fonctions **pures et déterministes**, codes neutres (les libellés sont ceux du front), aucune IA. Aide à la décision : rien n'est modifié.
// **Jamais d'agrégat entre portefeuilles** : le besoin d'un portefeuille ne se compense pas avec la marge d'un autre.

const EPS = 1e-9
const arrondi1 = (n: number): number => Math.round(n * 10) / 10

export const VERDICTS_VUE_CAPACITAIRE = ['dans_enveloppe', 'allonger', 'a_arbitrer', 'staffer_ou_supprimer'] as const
export type VerdictVueCapacitaire = (typeof VERDICTS_VUE_CAPACITAIRE)[number]

/** Engagement des squads de l'enveloppe : engagée sur la durée minimale, puis à renouveler. */
export type EngagementTrimestre = 'engagee' | 'a_renouveler'

export type SeuilsVerdict = { readonly seuilAllongerTrimestres: number; readonly seuilStafferTrimestres: number }
export const SEUILS_VERDICT_PAR_DEFAUT: SeuilsVerdict = { seuilAllongerTrimestres: SEUIL_ALLONGER_TRIMESTRES, seuilStafferTrimestres: SEUIL_STAFFER_TRIMESTRES }

/**
 * Besoin d'un portefeuille sur un trimestre en développeurs : Σ des charges des lots présents (en jours-hommes, déjà ramenées au trimestre,
 * charge ÷ durée) ÷ jours productifs d'un développeur par trimestre (`joursProductifsTrimestre` × `focalisation`).
 */
export const besoinDev = (jhTrimestre: number, p: { readonly joursProductifsTrimestre: number; readonly focalisation: number }): number =>
  jhTrimestre / (p.joursProductifsTrimestre * p.focalisation)

/**
 * Répartition de `developpeurs` en squads de `max` au plus, à parts égales (6 dev, max 5 : 2 squads de 3 ; 16 dev : 4 squads de 4).
 * Le plus grand effectif est donné en premier ; aucun développeur : aucune squad.
 */
export const repartirEnSquads = (developpeurs: number, max = 5): readonly number[] => {
  const total = Math.max(0, Math.floor(developpeurs))
  if (total === 0) return []
  const nombre = Math.ceil(total / Math.max(1, max))
  const base = Math.floor(total / nombre)
  const reste = total - base * nombre
  return Array.from({ length: nombre }, (_, i) => base + (i < reste ? 1 : 0))
}

/** Plus longue suite de trimestres consécutifs au-dessus de l'enveloppe (besoin strictement supérieur à la capacité). */
export const plusLongueSuiteAuDessus = (besoins: readonly number[], enveloppeDev: number): number => {
  let max = 0
  let courante = 0
  for (const b of besoins) {
    courante = b > enveloppeDev + EPS ? courante + 1 : 0
    max = Math.max(max, courante)
  }
  return max
}

/** Verdict d'après la plus longue suite au-dessus de l'enveloppe : 0, dans l'enveloppe ; au plus le seuil « allonger », allonger ; au moins le seuil « staffer », staffer ou supprimer ; entre les deux, à arbitrer. */
export const verdictDeSuite = (suite: number, s: SeuilsVerdict = SEUILS_VERDICT_PAR_DEFAUT): VerdictVueCapacitaire => {
  if (suite <= 0) return 'dans_enveloppe'
  if (suite <= s.seuilAllongerTrimestres) return 'allonger'
  if (suite >= s.seuilStafferTrimestres) return 'staffer_ou_supprimer'
  return 'a_arbitrer'
}

/** Dimensionnement soutenu : moyenne des besoins des trimestres de l'exercice, **arrondie au-dessus** (jamais sur un pic). */
export const besoinSoutenu = (besoinsExercice: readonly number[]): number => {
  if (besoinsExercice.length === 0) return 0
  const moyenne = besoinsExercice.reduce((s, b) => s + b, 0) / besoinsExercice.length
  return Math.ceil(moyenne - EPS)
}

export type EntreePortefeuilleTrimestre = {
  readonly portefeuille: string
  readonly trimestres: readonly string[]
  /** Besoin en développeurs de chaque trimestre (même longueur que `trimestres`). */
  readonly besoins: readonly number[]
  /** Effectif de chaque squad de l'enveloppe du portefeuille. */
  readonly squads: readonly number[]
  /** Trimestres de l'exercice affiché : le besoin soutenu en est la moyenne arrondie au-dessus. */
  readonly trimestresExercice: readonly string[]
  /** Nombre de trimestres d'engagement des squads (4 pour 12 mois) ; les suivants sont à renouveler. */
  readonly trimestresEngages: number
  /** Coût annuel d'une squad ; `null` : non paramétré. */
  readonly coutSquadAn: number | null
  /**
   * Coût d'un développeur pendant un trimestre (coefficient projet × jours productifs × coût journalier de squad, UX-E03-F06) : convertit
   * le dépassement de l'enveloppe en budget. Nul ou absent : aucune conversion (extension Budget inactive).
   */
  readonly coutDevTrimestre?: number | null | undefined
}

export type TrimestreVueCapacitaire = {
  readonly trimestre: string
  readonly besoin: number
  /** Besoin moins enveloppe : positif au-dessus de l'enveloppe. */
  readonly ecart: number
  readonly auDessus: boolean
  /** Part du besoin au-dessus de l'enveloppe (en rouge dans l'histogramme). */
  readonly depassement: number
  /** Dépassement converti en budget (dépassement × coût d'un développeur par trimestre) ; `null` sans conversion. */
  readonly coutDepassement: number | null
  readonly engagement: EngagementTrimestre
}

export type PortefeuilleVueCapacitaire = {
  readonly portefeuille: string
  readonly enveloppe: { readonly squads: number; readonly developpeurs: number; readonly composition: readonly number[] }
  readonly trimestres: readonly TrimestreVueCapacitaire[]
  readonly besoinSoutenu: number
  /** Enveloppe moins besoin soutenu : positif, de la marge ; négatif, un manque. Propre au portefeuille. */
  readonly ecartSoutenu: number
  readonly trimestresAuDessus: number
  readonly suiteAuDessus: number
  /** Plus grand dépassement d'un trimestre (0 si dans l'enveloppe). */
  readonly pic: number
  /** Budget du dépassement sur les trimestres affichés (somme, arrondie à l'unité) ; `null` sans conversion. */
  readonly coutDepassement: number | null
  readonly verdict: VerdictVueCapacitaire
  readonly coutSquads: number | null
}

/** Vue d'un portefeuille : ses trimestres, son enveloppe, son besoin soutenu, son verdict. */
export const calculerPortefeuilleTrimestre = (e: EntreePortefeuilleTrimestre, seuils: SeuilsVerdict = SEUILS_VERDICT_PAR_DEFAUT): PortefeuilleVueCapacitaire => {
  const developpeurs = e.squads.reduce((s, n) => s + n, 0)
  const cout = e.coutDevTrimestre ?? null
  const trimestres = e.trimestres.map((trimestre, i): TrimestreVueCapacitaire => {
    const besoin = e.besoins[i] ?? 0
    const au = besoin > developpeurs + EPS
    return {
      trimestre, besoin: arrondi1(besoin), ecart: arrondi1(besoin - developpeurs), auDessus: au, depassement: au ? arrondi1(besoin - developpeurs) : 0,
      coutDepassement: cout === null ? null : Math.round((au ? besoin - developpeurs : 0) * cout),
      engagement: i < e.trimestresEngages ? 'engagee' : 'a_renouveler',
    }
  })
  const exercice = e.trimestres.flatMap((t, i) => (e.trimestresExercice.includes(t) ? [e.besoins[i] ?? 0] : []))
  const soutenu = besoinSoutenu(exercice)
  const suite = plusLongueSuiteAuDessus(e.besoins.slice(0, e.trimestres.length), developpeurs)
  return {
    portefeuille: e.portefeuille,
    enveloppe: { squads: e.squads.length, developpeurs, composition: e.squads },
    trimestres, besoinSoutenu: soutenu, ecartSoutenu: developpeurs - soutenu,
    trimestresAuDessus: trimestres.filter((t) => t.auDessus).length, suiteAuDessus: suite,
    pic: trimestres.reduce((m, t) => Math.max(m, t.depassement), 0),
    coutDepassement: cout === null ? null : trimestres.reduce((s, t) => s + (t.coutDepassement ?? 0), 0),
    verdict: verdictDeSuite(suite, seuils),
    coutSquads: e.coutSquadAn === null ? null : e.squads.length * e.coutSquadAn,
  }
}

export type BandeauVueCapacitaire = {
  /** Une ligne par portefeuille : jamais de besoin ni d'écart additionné entre portefeuilles. */
  readonly portefeuilles: readonly { readonly portefeuille: string; readonly squads: number; readonly developpeurs: number; readonly besoinSoutenu: number; readonly ecartSoutenu: number; readonly trimestresAuDessus: number; readonly pic: number; readonly coutDepassement: number | null; readonly verdict: VerdictVueCapacitaire; readonly coutSquads: number | null }[]
  /** Squads et coût sont additifs (des ressources engagées, pas un besoin qui se compense) ; `null` quand aucun portefeuille n'a de coût. */
  readonly squads: number
  readonly developpeurs: number
  readonly coutSquads: number | null
  /** Budget des dépassements (additif : une dépense à prévoir par portefeuille) ; `null` sans conversion. */
  readonly coutDepassement: number | null
}

export const bandeauVueCapacitaire = (lignes: readonly PortefeuilleVueCapacitaire[]): BandeauVueCapacitaire => {
  const couts = lignes.flatMap((l) => (l.coutSquads === null ? [] : [l.coutSquads]))
  const depassements = lignes.flatMap((l) => (l.coutDepassement === null ? [] : [l.coutDepassement]))
  return {
    portefeuilles: lignes.map((l) => ({
      portefeuille: l.portefeuille, squads: l.enveloppe.squads, developpeurs: l.enveloppe.developpeurs, besoinSoutenu: l.besoinSoutenu,
      ecartSoutenu: l.ecartSoutenu, trimestresAuDessus: l.trimestresAuDessus, pic: l.pic, coutDepassement: l.coutDepassement, verdict: l.verdict, coutSquads: l.coutSquads,
    })),
    squads: lignes.reduce((s, l) => s + l.enveloppe.squads, 0),
    developpeurs: lignes.reduce((s, l) => s + l.enveloppe.developpeurs, 0),
    coutSquads: couts.length === 0 ? null : couts.reduce((s, c) => s + c, 0),
    coutDepassement: depassements.length === 0 ? null : depassements.reduce((s, c) => s + c, 0),
  }
}

/**
 * Vue capacitaire au trimestre de la roadmap (UX-E03-F04), telle que `GET /capacite/vue-trimestre` la rend : codes neutres, un bloc
 * par portefeuille, jamais d'agrégat de besoin entre portefeuilles. Aucune règle de gestion ici : le serveur calcule besoins, écarts
 * et verdicts ; ce module ne fait que de la géométrie d'histogramme et des aides de présentation.
 */
export const VERDICTS_VUE = ['dans_enveloppe', 'allonger', 'a_arbitrer', 'staffer_ou_supprimer'] as const
export type VerdictVueApi = (typeof VERDICTS_VUE)[number]

export type TrimestreVueApi = { trimestre: string; besoin: number; ecart: number; auDessus: boolean; depassement: number; coutDepassement?: number | null; engagement: 'engagee' | 'a_renouveler' }
export type PortefeuilleVueApi = {
  portefeuille: string
  enveloppe: { squads: number; developpeurs: number; composition: readonly number[] }
  trimestres: readonly TrimestreVueApi[]
  besoinSoutenu: number
  ecartSoutenu: number
  trimestresAuDessus: number
  suiteAuDessus: number
  pic: number
  /** Budget du dépassement (UX-E03-F06), calculé par le serveur ; absent ou nul sans conversion. */
  coutDepassement?: number | null
  verdict: VerdictVueApi
  coutSquads: number | null
}
export type VueCapacitaireTrimestreApi = {
  exercice: number
  fenetre: { annee: number; trimestres: readonly string[] }
  seuils: { seuilAllongerTrimestres: number; seuilStafferTrimestres: number }
  portefeuilles: readonly PortefeuilleVueApi[]
  bandeau: {
    portefeuilles: readonly { portefeuille: string; squads: number; developpeurs: number; besoinSoutenu: number; ecartSoutenu: number; trimestresAuDessus: number; pic?: number; coutDepassement?: number | null; verdict: VerdictVueApi; coutSquads: number | null }[]
    squads: number
    developpeurs: number
    coutSquads: number | null
    coutDepassement?: number | null
  }
}

/** Ton visuel d'un verdict : couleurs de statut du thème (rouge, orange, accent, vert). */
export const tonVerdict = (v: VerdictVueApi): 'ecart' | 'attente' | 'info' | 'conforme' => {
  if (v === 'staffer_ou_supprimer') return 'ecart'
  if (v === 'allonger') return 'attente'
  if (v === 'a_arbitrer') return 'info'
  return 'conforme'
}

/** Graduations « rondes » de l'axe (0, 5, 10…) jusqu'au plus grand besoin ou à la capacité ; le haut de l'axe est la dernière graduation. */
export const echelleHistogramme = (p: PortefeuilleVueApi): { max: number; graduations: readonly number[] } => {
  const plus = Math.max(1, p.enveloppe.developpeurs, ...p.trimestres.map((t) => t.besoin))
  const pas = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find((s) => plus / s <= 6) ?? 1000
  const max = Math.ceil(plus / pas) * pas
  return { max, graduations: Array.from({ length: Math.floor(max / pas) + 1 }, (_, i) => i * pas) }
}

/** Plus longue suite de trimestres au-dessus de l'enveloppe : index de début et longueur (le chiffre vient du serveur, ici on la situe). */
export const situerSuite = (trimestres: readonly TrimestreVueApi[]): { debut: number; longueur: number } | null => {
  let meilleure: { debut: number; longueur: number } | null = null
  let debut = -1
  trimestres.forEach((t, i) => {
    if (t.auDessus) {
      if (debut < 0) debut = i
      const longueur = i - debut + 1
      if (meilleure === null || longueur > meilleure.longueur) meilleure = { debut, longueur }
    } else debut = -1
  })
  return meilleure
}

/** Écart signé, avec le vrai signe moins typographique (« −6 », « +2 », « 0 »). */
export const ecartAvecSigne = (v: number, nombre: (n: number) => string): string => {
  if (v > 0) return `+${nombre(v)}`
  if (v < 0) return `−${nombre(Math.abs(v))}`
  return '0'
}

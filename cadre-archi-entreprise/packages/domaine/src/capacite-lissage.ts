import { devDeJh, jhParPersonneTrimestre, type ParametresCaf } from './capacite.ts'
import { indexDe, trimestreDe, type Placement, type Trimestre } from './consolidation.ts'
import type { StatutLot } from './lots.ts'

// Lissage automatique et dimensionnement stable (L5-E01-F04, RG-CAP-07) : ordonnancement de liste sous contraintes de ressources.
// Fonctions **pures et déterministes** : jamais le LLM. Même entrée, même sortie ; les ex æquo se départagent par ID de lot.

const EPS = 1e-9
const comparer = (a: string, b: string): number => {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

export type PredecesseurLot = { readonly cle: string; readonly nature: 'fin_debut' | 'debut_debut' | 'livrable' }

export type LotLissable = {
  readonly cle: string
  readonly initiative: string
  /** Clé de classement (P1 classées, P1 non classées, P2, P3) : `cleClassement(priorite, rang)`. Plus petite = plus prioritaire. */
  readonly classement: number
  readonly souhaite: Trimestre | null
  readonly statut: StatutLot
  /** `null` : non chiffré, placé sans consommer de capacité et signalé (RG-CAP-06). */
  readonly chargeJh: number | null
  /** Placement dans le scénario source : conservé tel quel pour un lot en cours ou livré. */
  readonly placement: Placement | null
  readonly predecesseurs: readonly PredecesseurLot[]
}

export type EntreeLissage = {
  readonly lots: readonly LotLissable[]
  /** Premier trimestre où l'on peut placer un lot qui n'est pas déjà commencé (le trimestre courant). */
  readonly debut: Trimestre
  /** Squads fixes disponibles (enveloppe plus engagements) et leurs effectifs. */
  readonly squads: number
  readonly effectifNominal: number
  readonly effectifEtendu: number
  readonly parametres: Pick<ParametresCaf, 'joursProductifsTrimestre' | 'focalisation' | 'toleranceRetardTrimestres'>
  /** Placements de lots hors du périmètre (autres portefeuilles) : ils bornent les dépendances sans bouger. */
  readonly externes?: Readonly<Record<string, Placement>>
  /** Nombre maximal de trimestres explorés après le premier trimestre possible d'un lot. */
  readonly horizon?: number
}

export type LotPlace = {
  readonly cle: string
  readonly initiative: string
  readonly debut: Trimestre
  readonly duree: number
  /** Début idéal : date souhaitée et dépendances, capacité infinie. */
  readonly debutIdeal: Trimestre
  /** Retard en trimestres sur le début idéal. */
  readonly retard: number
  /** Au-delà de la tolérance (spec : « hors tolérance »). */
  readonly horsTolerance: boolean
  /** Le lot n'a pas bougé (en cours, livré). */
  readonly fixe: boolean
  readonly nonChiffre: boolean
  /** Placé en extension : au moins un trimestre au-delà du nominal. */
  readonly extension: boolean
  /** Aucune place trouvée dans l'horizon : placé au plus tôt, la capacité est dépassée. */
  readonly depasseCapacite: boolean
}

export type ResultatLissage = {
  readonly lots: readonly LotPlace[]
  readonly placements: readonly { readonly lot: string; readonly debut: Trimestre; readonly duree: number }[]
  readonly stats: {
    readonly squads: number
    /** Besoin au pic **avec le lissage** (dev) et **si tout démarrait à son début idéal**. */
    readonly besoinPic: number
    readonly besoinPicSimultane: number
    readonly squadsAuPic: number
    readonly squadsAuPicSimultane: number
    readonly retardMax: number
    readonly retardMoyen: number
    readonly horsTolerance: number
    /** Occupation du nominal (0 à n) sur les trimestres occupés. */
    readonly occupationMoyenne: number
    readonly occupationMinimale: number
    readonly nonChiffres: number
  }
}

const dureeParDefaut = (l: LotLissable, jhSquadTrimestre: number): number =>
  l.placement?.duree ?? (l.chargeJh === null || jhSquadTrimestre <= 0 ? 1 : Math.min(8, Math.max(1, Math.ceil(l.chargeJh / jhSquadTrimestre))))

const estFixe = (l: LotLissable): boolean => (l.statut === 'en_cours' || l.statut === 'livre') && l.placement !== null

/** Début idéal de chaque lot : date souhaitée et dépendances, sans contrainte de capacité (mémoïsé, cycles ignorés). */
const debutsIdeaux = (e: EntreeLissage, durees: ReadonlyMap<string, number>): ReadonlyMap<string, number> => {
  const parCle = new Map(e.lots.map((l) => [l.cle, l]))
  const base = indexDe(e.debut)
  const memo = new Map<string, number>()
  const enCours = new Set<string>()
  const ideal = (cle: string): number => {
    const connu = memo.get(cle)
    if (connu !== undefined) return connu
    const l = parCle.get(cle)
    if (l === undefined) return base
    if (estFixe(l) && l.placement !== null) {
      const d = indexDe(l.placement.debut)
      memo.set(cle, d)
      return d
    }
    if (enCours.has(cle)) return base
    enCours.add(cle)
    let debut = Math.max(base, l.souhaite === null ? base : indexDe(l.souhaite))
    for (const p of l.predecesseurs) {
      const interne = parCle.get(p.cle)
      const externe = e.externes?.[p.cle]
      if (interne !== undefined) {
        const dp = ideal(p.cle)
        const fp = interne.placement !== null && estFixe(interne) ? indexDe(interne.placement.debut) + interne.placement.duree : dp + (durees.get(p.cle) ?? 1)
        debut = Math.max(debut, p.nature === 'debut_debut' ? dp : fp)
      } else if (externe !== undefined) debut = Math.max(debut, p.nature === 'debut_debut' ? indexDe(externe.debut) : indexDe(externe.debut) + externe.duree)
    }
    enCours.delete(cle)
    memo.set(cle, debut)
    return debut
  }
  for (const l of e.lots) ideal(l.cle)
  return memo
}

export const lisser = (e: EntreeLissage): ResultatLissage => {
  const jhPers = jhParPersonneTrimestre(e.parametres)
  const jhSquad = e.effectifNominal * jhPers
  const horizon = e.horizon ?? 40
  const nominal = e.squads * e.effectifNominal
  const etendue = e.squads * e.effectifEtendu
  const base = indexDe(e.debut)
  const durees = new Map(e.lots.map((l) => [l.cle, dureeParDefaut(l, jhSquad)]))
  const ideaux = debutsIdeaux(e, durees)
  const charge = new Map<number, number>()
  const ajouter = (debut: number, duree: number, par: number): void => {
    for (let q = debut; q < debut + duree; q++) charge.set(q, (charge.get(q) ?? 0) + par)
  }
  const parDev = (l: LotLissable, duree: number): number => (l.chargeJh === null ? 0 : devDeJh(l.chargeJh / duree, e.parametres))

  const places = new Map<string, { debut: number; duree: number; extension: boolean; depasse: boolean }>()
  // 3. Un lot en cours ou livré ne bouge jamais : il occupe sa place et sa capacité.
  for (const l of e.lots) {
    if (!estFixe(l) || l.placement === null) continue
    const d = indexDe(l.placement.debut)
    places.set(l.cle, { debut: d, duree: l.placement.duree, extension: false, depasse: false })
    ajouter(d, l.placement.duree, parDev(l, l.placement.duree))
  }
  // 1 et 2. Ordre de liste : classement, date souhaitée, ID ; un lot n'est placé qu'après ses prédécesseurs du périmètre.
  const restants = e.lots.filter((l) => !places.has(l.cle))
  const parCle = new Map(e.lots.map((l) => [l.cle, l]))
  const parSouhait = (a: LotLissable, b: LotLissable): number => {
    if (a.souhaite === null) return b.souhaite === null ? 0 : 1
    if (b.souhaite === null) return -1
    return indexDe(a.souhaite) - indexDe(b.souhaite)
  }
  const ordre = (a: LotLissable, b: LotLissable): number =>
    a.classement - b.classement || parSouhait(a, b) || comparer(a.cle, b.cle)
  const enAttente = new Set(restants.map((l) => l.cle))
  const prets = (l: LotLissable): boolean => l.predecesseurs.every((p) => !enAttente.has(p.cle) || p.cle === l.cle)
  let garde = restants.length + 1
  while (enAttente.size > 0 && garde-- > 0) {
    const candidats = [...enAttente].map((c) => parCle.get(c)).filter((l): l is LotLissable => l !== undefined)
    // Cycle de dépendances (exclu des calculs, RG-DEP-01) : si personne n'est prêt, le mieux classé passe.
    const pret = candidats.filter(prets)
    const choisi = (pret.length > 0 ? pret : candidats).toSorted(ordre)[0]
    if (choisi === undefined) break
    enAttente.delete(choisi.cle)
    const duree = durees.get(choisi.cle) ?? 1
    let plusTot = Math.max(base, choisi.souhaite === null ? base : indexDe(choisi.souhaite))
    for (const p of choisi.predecesseurs) {
      const interne = places.get(p.cle)
      const externe = e.externes?.[p.cle]
      if (interne !== undefined) plusTot = Math.max(plusTot, p.nature === 'debut_debut' ? interne.debut : interne.debut + interne.duree)
      else if (externe !== undefined) plusTot = Math.max(plusTot, p.nature === 'debut_debut' ? indexDe(externe.debut) : indexDe(externe.debut) + externe.duree)
    }
    if (choisi.chargeJh === null) {
      places.set(choisi.cle, { debut: plusTot, duree, extension: false, depasse: false })
      continue
    }
    const par = parDev(choisi, duree)
    let retenu: number | null = null
    for (let s = plusTot; s <= plusTot + horizon; s++) {
      let tient = true
      for (let q = s; q < s + duree && tient; q++) tient = (charge.get(q) ?? 0) + par <= etendue + EPS
      if (tient) {
        retenu = s
        break
      }
    }
    const debut = retenu ?? plusTot
    let extension = false
    for (let q = debut; q < debut + duree; q++) if ((charge.get(q) ?? 0) + par > nominal + EPS) extension = true
    ajouter(debut, duree, par)
    places.set(choisi.cle, { debut, duree, extension, depasse: retenu === null })
  }

  const tolerance = e.parametres.toleranceRetardTrimestres
  const lots: LotPlace[] = e.lots
    .map((l): LotPlace => {
      const p = places.get(l.cle) ?? { debut: base, duree: 1, extension: false, depasse: false }
      const ideal = ideaux.get(l.cle) ?? base
      const fixe = estFixe(l)
      const retard = fixe ? 0 : Math.max(0, p.debut - ideal)
      return {
        cle: l.cle, initiative: l.initiative, debut: trimestreDe(p.debut), duree: p.duree, debutIdeal: trimestreDe(ideal), retard, horsTolerance: retard > tolerance,
        fixe, nonChiffre: l.chargeJh === null, extension: p.extension, depasseCapacite: p.depasse,
      }
    })
    .toSorted((a, b) => comparer(a.cle, b.cle))

  // Statistiques : besoin au pic lissé, au pic si tout démarrait à son début idéal, retards, occupation.
  const simultane = new Map<number, number>()
  for (const l of e.lots) {
    if (l.chargeJh === null) continue
    const duree = durees.get(l.cle) ?? 1
    const debut = estFixe(l) && l.placement !== null ? indexDe(l.placement.debut) : (ideaux.get(l.cle) ?? base)
    for (let q = debut; q < debut + duree; q++) simultane.set(q, (simultane.get(q) ?? 0) + parDev(l, duree))
  }
  const pic = Math.max(0, ...charge.values())
  const picSimultane = Math.max(0, ...simultane.values())
  const occupes = [...charge.entries()].filter(([, v]) => v > EPS).toSorted(([a], [b]) => a - b).map(([, v]) => v)
  const mobiles = lots.filter((l) => !l.fixe)
  const parNominal = (v: number): number => (e.effectifNominal > 0 ? v / e.effectifNominal : 0)
  return {
    lots,
    placements: lots.map((l) => ({ lot: l.cle, debut: l.debut, duree: l.duree })),
    stats: {
      squads: e.squads, besoinPic: pic, besoinPicSimultane: picSimultane,
      squadsAuPic: Math.ceil(parNominal(pic) - EPS), squadsAuPicSimultane: Math.ceil(parNominal(picSimultane) - EPS),
      retardMax: mobiles.reduce((m, l) => Math.max(m, l.retard), 0),
      retardMoyen: mobiles.length === 0 ? 0 : mobiles.reduce((s, l) => s + l.retard, 0) / mobiles.length,
      horsTolerance: lots.filter((l) => l.horsTolerance).length,
      occupationMoyenne: occupes.length === 0 || nominal <= 0 ? 0 : occupes.reduce((s, v) => s + v, 0) / occupes.length / nominal,
      occupationMinimale: occupes.length === 0 || nominal <= 0 ? 0 : Math.min(...occupes) / nominal,
      nonChiffres: lots.filter((l) => l.nonChiffre).length,
    },
  }
}

export type EssaiDimensionnement = { readonly squads: number; readonly retardMax: number; readonly horsTolerance: number }
export type DimensionnementStable = {
  /** Plus petit nombre de squads fixes qui tient le portefeuille dans la tolérance ; `null` : aucun dans la borne. */
  readonly squads: number | null
  readonly resultat: ResultatLissage | null
  readonly essais: readonly EssaiDimensionnement[]
  /** Squads nécessaires au pic si tout démarrait à son début idéal (« au lieu de monter à 9 au pic »). */
  readonly squadsAuPicSimultane: number
}

/**
 * Dimensionnement stable : le plus petit nombre de squads fixes qui livre tout avec au plus la tolérance de retard (aucun lot
 * « hors tolérance », aucune capacité dépassée). Essais de 1 à `max` squads, dans l'ordre : déterministe.
 */
export const dimensionnementStable = (e: Omit<EntreeLissage, 'squads'>, max = 30): DimensionnementStable => {
  const essais: EssaiDimensionnement[] = []
  let resultat: ResultatLissage | null = null
  let trouve: number | null = null
  let simultane = 0
  for (let n = 1; n <= max; n++) {
    const r = lisser({ ...e, squads: n })
    if (n === 1) simultane = r.stats.squadsAuPicSimultane
    essais.push({ squads: n, retardMax: r.stats.retardMax, horsTolerance: r.stats.horsTolerance })
    if (r.stats.horsTolerance === 0 && !r.lots.some((l) => l.depasseCapacite)) {
      trouve = n
      resultat = r
      break
    }
  }
  return { squads: trouve, resultat, essais, squadsAuPicSimultane: simultane }
}

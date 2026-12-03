import {
  arrondi2, chargeJhDe, devDeJh, effectifEtendu, effectifNominal, finEffective, indexMois, jhParPersonneTrimestre, moisDe, PARAMETRES_CAF_PAR_DEFAUT, parametresDuGabarit,
  type Confiance, type GabaritSquad, type MoisAnnee, type ParametresCaf, type SquadScenario, type TailleMacro,
} from './capacite.ts'
import { indexDe, trimestreDe, type Placement, type Trimestre } from './consolidation.ts'
import type { StatutLot } from './lots.ts'
import type { Priorite } from './priorisation.ts'
import { cleClassement } from './priorisation.ts'

// Moteur de capacité (L5-E01-F02 et F03) : besoin en dev, absorption nominal → extension → nouvelle squad, verdict, recrutement, coût.
// Fonctions **pures et déterministes** (RG-CAP-01 à 04, 06, 07) : aucune horloge, aucun hasard ; les ex æquo se départagent par ID.
// Rien ne bloque : tout écart est une alerte.

const EPS = 1e-9
const comparer = (a: string, b: string): number => {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

// --- Entrées structurelles (aucun import de l'initiative : seuls ces champs comptent) ---

export type LotCapacite = {
  readonly id: string
  readonly titre: string
  readonly statut: StatutLot
  readonly taille: TailleMacro | null
  readonly chargeJh: number | null
  /** Développeurs par trimestre (UX-E03-F06) : quand il est renseigné, il pilote la charge du lot. Absent : non chiffré en développeurs. */
  readonly devParTrimestre?: number | null | undefined
  readonly confiance: Confiance | null
}
export type InitiativeCapacite = {
  readonly id: string
  readonly titre: string
  readonly statut: string
  readonly priorite: Priorite
  readonly rang: number | null
  readonly taille: TailleMacro | null
  readonly chargeJh: number | null
  readonly devParTrimestre?: number | null | undefined
  readonly confiance: Confiance | null
  readonly accompagnementPct: number | null
  readonly lots: readonly LotCapacite[]
}

export const STATUT_LOT_IMPLICITE: Readonly<Record<string, StatutLot>> = {
  en_realisation: 'en_cours', cloturee: 'livre', abandonnee: 'abandonne',
}
const statutImplicite = (statut: string): StatutLot => STATUT_LOT_IMPLICITE[statut] ?? 'a_planifier'

/** Un lot (ou le lot implicite d'une initiative sans lot) prêt pour le calcul. */
export type LotChiffre = {
  readonly cle: string
  readonly initiative: string
  readonly titreInitiative: string
  readonly titreLot: string | null
  readonly implicite: boolean
  readonly statut: StatutLot
  readonly priorite: Priorite
  readonly rang: number | null
  /** `null` : non chiffré, exclu des calculs et compté à part (RG-CAP-06). */
  readonly chargeJh: number | null
  /** Développeurs par trimestre saisis (UX-E03-F06) ; `null` : la charge vient de la taille. */
  readonly devParTrimestre: number | null
  readonly confiance: Confiance | null
  /** Part « faire faire » en % (portefeuille par défaut, 0 sans défaut). */
  readonly accompagnementPct: number
  readonly origineCharge: 'lot' | 'initiative' | 'repartie' | null
}

/**
 * Charge de chaque lot : sa propre taille ou charge ; sinon, quand **aucun** lot non abandonné n'a la sienne, celle de l'initiative
 * répartie à parts égales (jamais comptée deux fois) ; sinon non chiffré. Une initiative sans lot a un lot implicite (RG-LOT-02).
 * Les lots abandonnés sont écartés. Tri par clé (déterministe).
 */
export const chargerLots = (
  initiatives: readonly InitiativeCapacite[], p: Pick<ParametresCaf, 'taillesJh'> & Partial<Pick<ParametresCaf, 'joursProductifsTrimestre' | 'focalisation'>>, accompagnementDefaut: number | null,
  placements: Readonly<Record<string, Pick<Placement, 'duree'>>> = {},
): readonly LotChiffre[] => {
  const sortie: LotChiffre[] = []
  const jhDev = jhParPersonneTrimestre({ joursProductifsTrimestre: p.joursProductifsTrimestre ?? PARAMETRES_CAF_PAR_DEFAUT.joursProductifsTrimestre, focalisation: p.focalisation ?? PARAMETRES_CAF_PAR_DEFAUT.focalisation })
  // UX-E03-F06 : quand les développeurs par trimestre sont renseignés, ils pilotent ; la charge en j·h en est dérivée (durée du placement, un trimestre à défaut).
  const chargeDe = (e: { readonly taille: TailleMacro | null; readonly chargeJh: number | null; readonly devParTrimestre?: number | null | undefined }, cle: string): number | null =>
    e.devParTrimestre === null || e.devParTrimestre === undefined ? chargeJhDe(e, p) : e.devParTrimestre * jhDev * (placements[cle]?.duree ?? 1)
  for (const ini of initiatives) {
    const pct = ini.accompagnementPct ?? accompagnementDefaut ?? 0
    const commun = { initiative: ini.id, titreInitiative: ini.titre, priorite: ini.priorite, rang: ini.rang, accompagnementPct: pct }
    // Les développeurs de l'initiative ne servent que sans lot (lot implicite) ; avec des lots, seule sa taille se répartit.
    const chargeIni = ini.lots.length === 0 ? chargeDe(ini, ini.id) : chargeJhDe(ini, p)
    const actifs = ini.lots.filter((l) => l.statut !== 'abandonne')
    if (ini.lots.length === 0) {
      if (statutImplicite(ini.statut) === 'abandonne') continue
      sortie.push({ ...commun, cle: ini.id, titreLot: null, implicite: true, statut: statutImplicite(ini.statut), chargeJh: chargeIni, devParTrimestre: ini.devParTrimestre ?? null, confiance: ini.confiance, origineCharge: chargeIni === null ? null : 'initiative' })
      continue
    }
    const unPropre = actifs.some((l) => chargeDe(l, l.id) !== null)
    for (const l of actifs) {
      const propre = chargeDe(l, l.id)
      const charge = propre ?? (unPropre || chargeIni === null ? null : chargeIni / actifs.length)
      const origineChargeLot = propre === null ? 'repartie' : 'lot'
      sortie.push({
        ...commun, cle: l.id, titreLot: l.titre, implicite: false, statut: l.statut, chargeJh: charge, devParTrimestre: l.devParTrimestre ?? null, confiance: l.confiance ?? ini.confiance,
        origineCharge: charge === null ? null : origineChargeLot,
      })
    }
  }
  return sortie.toSorted((a, b) => comparer(a.cle, b.cle))
}

// --- Besoin par trimestre ---

export type BesoinTrimestre = { readonly trimestre: Trimestre; readonly jh: number; readonly dev: number; readonly devInterne: number; readonly lots: readonly string[] }

export type Besoin = {
  readonly parTrimestre: readonly BesoinTrimestre[]
  /** Lots chiffrés sans placement dans le scénario : ils ne pèsent sur aucun trimestre. */
  readonly aPlacer: readonly LotChiffre[]
  readonly nonChiffres: readonly LotChiffre[]
}

/**
 * Besoin en dev par trimestre : la charge d'un lot est répartie uniformément sur la durée de son placement, convertie en dev
 * (jours productifs × focalisation). `devInterne` retire la part « faire faire » (utilisée seulement par le recrutement et le coût).
 */
export const besoinParTrimestre = (
  lots: readonly LotChiffre[], placements: Readonly<Record<string, Placement>>, trimestres: readonly Trimestre[], p: Pick<ParametresCaf, 'joursProductifsTrimestre' | 'focalisation'>,
): Besoin => {
  const index = new Map(trimestres.map((t, i) => [t, i]))
  const jh = trimestres.map(() => 0)
  const interne = trimestres.map(() => 0)
  const presents: string[][] = trimestres.map(() => [])
  const aPlacer: LotChiffre[] = []
  const nonChiffres: LotChiffre[] = []
  for (const l of lots) {
    if (l.chargeJh === null) {
      nonChiffres.push(l)
      continue
    }
    const place = placements[l.cle]
    if (place === undefined) {
      aPlacer.push(l)
      continue
    }
    const par = l.chargeJh / place.duree
    for (let k = 0; k < place.duree; k++) {
      const i = index.get(trimestreDe(indexDe(place.debut) + k))
      if (i === undefined) continue
      jh[i] = (jh[i] ?? 0) + par
      interne[i] = (interne[i] ?? 0) + (par * (100 - l.accompagnementPct)) / 100
      presents[i]?.push(l.cle)
    }
  }
  return {
    parTrimestre: trimestres.map((t, i) => ({ trimestre: t, jh: jh[i] ?? 0, dev: devDeJh(jh[i] ?? 0, p), devInterne: devDeJh(interne[i] ?? 0, p), lots: (presents[i] ?? []).toSorted(comparer) })),
    aPlacer, nonChiffres,
  }
}

const niveauConfiance = (m: number): Confiance => {
  if (m < 1.67) return 'faible'
  return m < 2.34 ? 'moyenne' : 'haute'
}

/** Confiance moyenne des tailles utilisées : 1 (faible) à 3 (haute), pondérée par la charge ; `null` sans lot chiffré ni confiance. */
export const NIVEAU_CONFIANCE: Readonly<Record<Confiance, number>> = { faible: 1, moyenne: 2, haute: 3 }
export const confianceMoyenne = (lots: readonly Pick<LotChiffre, 'chargeJh' | 'confiance'>[]): { readonly moyenne: number | null; readonly niveau: Confiance | null; readonly lotsPris: number; readonly sansConfiance: number } => {
  const chiffres = lots.filter((l) => l.chargeJh !== null && l.chargeJh > 0)
  const avec = chiffres.filter((l) => l.confiance !== null)
  const poids = avec.reduce((s, l) => s + (l.chargeJh ?? 0), 0)
  if (poids <= 0) return { moyenne: null, niveau: null, lotsPris: avec.length, sansConfiance: chiffres.length - avec.length }
  const m = avec.reduce((s, l) => s + (l.chargeJh ?? 0) * NIVEAU_CONFIANCE[l.confiance ?? 'moyenne'], 0) / poids
  return { moyenne: arrondi2(m), niveau: niveauConfiance(m), lotsPris: avec.length, sansConfiance: chiffres.length - avec.length }
}

// --- Capacité par trimestre ---

const moisDuTrimestre = (t: Trimestre): readonly [number, number] => {
  const debut = Number(t.slice(0, 4)) * 12 + (Number(t.slice(6)) - 1) * 3
  return [debut, debut + 2]
}
/** Part (0 à 1) d'un trimestre couverte par `[debut, fin]` en mois. */
export const fractionTrimestre = (t: Trimestre, debut: MoisAnnee, fin: MoisAnnee): number => {
  const [a, b] = moisDuTrimestre(t)
  const couverts = Math.max(0, Math.min(b, indexMois(fin)) - Math.max(a, indexMois(debut)) + 1)
  return couverts / 3
}

export type PretSquad = { readonly debut: MoisAnnee; readonly fin: MoisAnnee }

export type CapaciteTrimestre = { readonly trimestre: Trimestre; readonly squads: number; readonly nominal: number; readonly etendue: number }

export type EntreeCapaciteSquads = {
  readonly trimestres: readonly Trimestre[]
  readonly parametres: ParametresCaf
  /** Gabarits du portefeuille ; le premier est le gabarit principal. */
  readonly gabarits: readonly GabaritSquad[]
  readonly enveloppe: number | null
  readonly squads: readonly SquadScenario[]
  /** Squads de ce portefeuille prêtées à un autre : elles se retranchent de sa capacité (RG-PF-02). */
  readonly prets: readonly PretSquad[]
}

export const gabaritDe = (e: Pick<EntreeCapaciteSquads, 'gabarits'>, code: string | null): GabaritSquad | null =>
  (code === null ? undefined : e.gabarits.find((g) => g.code === code)) ?? e.gabarits[0] ?? null

/** Capacité de chaque trimestre : enveloppe permanente + squads du scénario (prorata des mois) − squads prêtées, en personnes. */
export const capaciteParTrimestre = (e: EntreeCapaciteSquads): readonly CapaciteTrimestre[] => {
  const principal = gabaritDe(e, null)
  const pp = parametresDuGabarit(e.parametres, principal)
  const nomP = effectifNominal(principal, pp)
  const extP = effectifEtendu(principal, pp)
  return e.trimestres.map((t) => {
    let squads = e.enveloppe ?? 0
    let nominal = squads * nomP
    let etendue = squads * extP
    for (const s of e.squads) {
      const g = gabaritDe(e, s.gabarit)
      const ps = parametresDuGabarit(e.parametres, g)
      const f = fractionTrimestre(t, s.debut, finEffective(s, ps.engagementMinMois))
      squads += f
      nominal += f * effectifNominal(g, ps)
      etendue += f * effectifEtendu(g, ps)
    }
    for (const pret of e.prets) {
      const f = Math.min(fractionTrimestre(t, pret.debut, pret.fin), Math.max(0, squads))
      squads -= f
      nominal -= f * nomP
      etendue -= f * extP
    }
    return { trimestre: t, squads: Math.max(0, squads), nominal: Math.max(0, nominal), etendue: Math.max(0, etendue) }
  })
}

// --- Absorption : nominal → extension → nouvelle squad ---

export const ETATS_VERDICT = ['nominal', 'etendu', 'ne_rentre_pas'] as const
export type EtatVerdict = (typeof ETATS_VERDICT)[number]

export type LigneAbsorption = {
  readonly trimestre: Trimestre
  readonly besoin: number
  readonly etat: EtatVerdict
  /** Personnes d'extension mobilisées (RG-CAP-01) : le besoin au-delà du nominal, dans la limite de l'étendue. */
  readonly renfort: number
  /** Besoin au-delà de l'étendue : appelle une nouvelle squad ou un décalage. */
  readonly excedent: number
  /** Capacité nominale non occupée (une capacité engagée mais inoccupée est montrée telle quelle). */
  readonly inoccupee: number
}

export const etatDuBesoin = (besoin: number, c: Pick<CapaciteTrimestre, 'nominal' | 'etendue'>): EtatVerdict => {
  if (besoin <= c.nominal + EPS) return 'nominal'
  if (besoin <= c.etendue + EPS) return 'etendu'
  return 'ne_rentre_pas'
}

export const absorber = (besoins: readonly number[], caps: readonly CapaciteTrimestre[]): readonly LigneAbsorption[] =>
  caps.map((c, i) => {
    const b = besoins[i] ?? 0
    return {
      trimestre: c.trimestre, besoin: b, etat: etatDuBesoin(b, c),
      renfort: Math.max(0, Math.min(b, c.etendue) - c.nominal), excedent: Math.max(0, b - c.etendue), inoccupee: Math.max(0, c.nominal - b),
    }
  })

export type NouvelleSquadProposee = {
  readonly debut: Trimestre
  /** Début de l'engagement (premier mois du trimestre) et fin (engagement minimum, RG-CAP-02). */
  readonly debutMois: MoisAnnee
  readonly finMois: MoisAnnee
  readonly nombre: number
  /** Occupation moyenne (0 à 1) du besoin excédentaire sur la capacité nominale des squads proposées, sur la durée d'engagement. */
  readonly occupation: number
}

const MAX_ITERATIONS = 500

/**
 * RG-CAP-01 à 03 : au-delà de l'extension, une nouvelle squad est ajoutée, engagée `engagement_min_mois` au moins, et **proposée
 * seulement si** le besoin excédentaire occupe au moins le seuil de sa capacité nominale sur la durée d'engagement (réduite aux trimestres connus de la fenêtre en fin de période). On retient le
 * plus grand nombre de squads qui tient le seuil. Sous le seuil : aucune proposition (allonger ou décaler d'abord).
 */
export const proposerNouvellesSquads = (
  excedents: readonly number[], trimestres: readonly Trimestre[], p: Pick<ParametresCaf, 'engagementMinMois' | 'seuilOccupationNouvelleSquad'>, nominal: number, etendue: number,
): readonly NouvelleSquadProposee[] => {
  const restant = [...excedents]
  const duree = Math.max(1, Math.ceil(p.engagementMinMois / 3))
  const propositions: NouvelleSquadProposee[] = []
  if (nominal <= 0) return propositions
  let t = 0
  for (let tour = 0; tour < MAX_ITERATIONS && t < restant.length; tour++) {
    if ((restant[t] ?? 0) <= EPS) {
      t += 1
      continue
    }
    const fenetre = restant.slice(t, t + duree)
    // Fin de fenêtre : seuls les trimestres connus comptent (les suivants ne sont pas du « zéro excédent »), sinon l'occupation est sous-estimée.
    const connus = fenetre.length
    const maxExcedent = Math.max(...fenetre)
    let meilleur = 0
    let occupation = 0
    for (let k = 1; k <= Math.ceil(maxExcedent / nominal) + 1; k++) {
      const occ = fenetre.reduce((s, x) => s + Math.min(x, k * nominal), 0) / (connus * k * nominal)
      if (occ + EPS >= p.seuilOccupationNouvelleSquad) {
        meilleur = k
        occupation = occ
      } else break
    }
    if (meilleur === 0) {
      t += 1
      continue
    }
    const debutTrimestre = trimestres[t] ?? trimestres.at(-1)
    if (debutTrimestre === undefined) break
    const [debutMois] = moisDuTrimestre(debutTrimestre)
    propositions.push({ debut: debutTrimestre, debutMois: moisDe(debutMois), finMois: moisDe(debutMois + p.engagementMinMois - 1), nombre: meilleur, occupation: arrondi2(occupation) })
    for (let q = t; q < Math.min(restant.length, t + duree); q++) restant[q] = Math.max(0, (restant[q] ?? 0) - meilleur * etendue)
  }
  return propositions
}

// --- Verdict, propositions nommées ---

export const TYPES_PROPOSITION = ['allonger', 'ajouter_squad', 'decaler'] as const
export type TypeProposition = (typeof TYPES_PROPOSITION)[number]

export type CibleProposition = { readonly initiative: string; readonly titre: string; readonly lots: readonly string[] }
export type PropositionCapacite = {
  readonly type: TypeProposition
  readonly trimestres: readonly Trimestre[]
  /** Initiatives nommées (allonger, décaler) ; vide pour une squad. */
  readonly cibles: readonly CibleProposition[]
  /** `ajouter_squad` : nombre de squads et début. */
  readonly squads?: { readonly nombre: number; readonly debut: Trimestre } | undefined
}

const FINAUX: ReadonlySet<StatutLot> = new Set<StatutLot>(['livre', 'abandonne'])

/**
 * Propositions quand « ça ne rentre pas », **dans l'ordre de la spec** : (1) allonger les initiatives en cours dans la tolérance de
 * retard, (2) ajouter une squad un an si la charge est soutenue, (3) sinon décaler les moins prioritaires, nommées (jusqu'à libérer
 * l'excédent du pire trimestre). Les initiatives sont toujours nommées ; l'ordre est stable.
 */
export const proposer = (
  lignes: readonly LigneAbsorption[], besoin: Besoin, lots: readonly LotChiffre[], placements: Readonly<Record<string, Placement>>,
  nouvelles: readonly NouvelleSquadProposee[], p: Pick<ParametresCaf, 'toleranceRetardTrimestres' | 'joursProductifsTrimestre' | 'focalisation'>,
): readonly PropositionCapacite[] => {
  const surcharges = lignes.filter((l) => l.etat === 'ne_rentre_pas')
  if (surcharges.length === 0) return []
  const trimestres = surcharges.map((l) => l.trimestre)
  const parCle = new Map(lots.map((l) => [l.cle, l]))
  const lotsEnCause = new Set(besoin.parTrimestre.filter((b) => trimestres.includes(b.trimestre)).flatMap((b) => b.lots))
  const nomme = (cles: readonly string[]): readonly CibleProposition[] => {
    const parIni = new Map<string, { titre: string; lots: string[] }>()
    for (const c of cles) {
      const l = parCle.get(c)
      if (l === undefined) continue
      const e = parIni.get(l.initiative) ?? { titre: l.titreInitiative, lots: [] }
      e.lots.push(c)
      parIni.set(l.initiative, e)
    }
    return [...parIni.entries()].toSorted(([a], [b]) => comparer(a, b)).map(([initiative, e]) => ({ initiative, titre: e.titre, lots: e.lots.toSorted(comparer) }))
  }
  const propositions: PropositionCapacite[] = []
  if (p.toleranceRetardTrimestres > 0) {
    const enCours = [...lotsEnCause].filter((c) => parCle.get(c)?.statut === 'en_cours').toSorted(comparer)
    if (enCours.length > 0) propositions.push({ type: 'allonger', trimestres, cibles: nomme(enCours) })
  }
  const premiere = nouvelles[0]
  if (premiere === undefined) {
    // Moins prioritaires d'abord : P3, puis P2, puis P1 de rang le plus bas ; à égalité, la clé. On ne décale ni un lot en cours, ni un livré.
    const pire = surcharges.reduce((m, l) => Math.max(m, l.excedent), 0)
    const candidats = [...lotsEnCause]
      .map((c) => parCle.get(c))
      .filter((l): l is LotChiffre => l !== undefined && !FINAUX.has(l.statut) && l.statut !== 'en_cours')
      .toSorted((a, b) => cleClassement(b.priorite, b.rang) - cleClassement(a.priorite, a.rang) || comparer(a.cle, b.cle))
    const retenus: string[] = []
    let libere = 0
    for (const l of candidats) {
      if (libere + EPS >= pire && retenus.length > 0) break
      const place = placements[l.cle]
      retenus.push(l.cle)
      libere += place === undefined || l.chargeJh === null ? 0 : devDeJh(l.chargeJh / place.duree, p)
    }
    if (retenus.length > 0) propositions.push({ type: 'decaler', trimestres, cibles: nomme(retenus) })
  } else {
    propositions.push({ type: 'ajouter_squad', trimestres, cibles: [], squads: { nombre: nouvelles.reduce((s, n) => s + n.nombre, 0), debut: premiere.debut } })
  }
  return propositions
}

// --- Squads : engagées, proposées, libérables ---

export type SquadVue = {
  readonly code: string
  readonly debut: MoisAnnee
  readonly fin: MoisAnnee
  readonly finEffective: MoisAnnee
  /** `engagee` seulement si le scénario est élu (RG-CAP-04) ; sinon `proposee`. */
  readonly etat: 'engagee' | 'proposee'
  readonly empruntee: boolean
  readonly pretePar: string | null
  readonly decision: string | null
  /** Premier trimestre où l'engagement minimum est passé **et** la squad est inoccupée : elle est libérable. */
  readonly liberable: Trimestre | null
}

export const CODES_ALERTE_CAPACITE = [
  'gabarit_manquant', 'enveloppe_manquante', 'non_chiffres', 'a_placer', 'engagement_court', 'squad_fin_avant_debut', 'emprunt_non_trace', 'squad_liberable',
] as const
export type CodeAlerteCapacite = (typeof CODES_ALERTE_CAPACITE)[number]
export type AlerteCapacite = { readonly code: CodeAlerteCapacite; readonly objet: string | null; readonly nombre?: number | undefined }

// --- Recrutement et coût ---

export type Recrutement = {
  /** Squads pérennes à créer, avec leur année de démarrage. */
  readonly squads: readonly { readonly annee: number; readonly debut: Trimestre; readonly nombre: number }[]
  /** Renforts d'extension par profil et par trimestre (le profil d'extension est `dev`). */
  readonly renforts: readonly { readonly trimestre: Trimestre; readonly profil: string; readonly personnes: number }[]
  readonly totalSquads: number
  readonly picRenforts: number
}

export type LigneCout = { readonly trimestre: Trimestre; readonly existantes: number; readonly extensions: number; readonly nouvelles: number; readonly total: number }
export type ProjectionCout = {
  readonly parTrimestre: readonly LigneCout[]
  readonly total: { readonly existantes: number; readonly extensions: number; readonly nouvelles: number; readonly total: number }
  /** Coût plein des nouvelles squads proposées sur leur engagement minimum, indépendamment de la fenêtre affichée. */
  readonly engagementNouvelles: number
}

export type VueCapacite = {
  readonly parametres: ParametresCaf
  readonly gabarit: string | null
  readonly enveloppe: number | null
  readonly scenarioElu: boolean
  readonly trimestres: readonly (LigneAbsorption & { readonly squads: number; readonly capaciteNominale: number; readonly capaciteEtendue: number; readonly occupation: number | null; readonly jh: number })[]
  /** Pire état sur la fenêtre. */
  readonly verdict: EtatVerdict
  readonly nouvellesSquads: readonly NouvelleSquadProposee[]
  readonly propositions: readonly PropositionCapacite[]
  readonly squads: readonly SquadVue[]
  readonly confiance: ReturnType<typeof confianceMoyenne>
  readonly nonChiffres: readonly { readonly cle: string; readonly initiative: string }[]
  readonly aPlacer: readonly { readonly cle: string; readonly initiative: string }[]
  readonly recrutement: Recrutement
  readonly cout: ProjectionCout
  readonly alertes: readonly AlerteCapacite[]
}

export type EntreeCalculCapacite = EntreeCapaciteSquads & {
  readonly portefeuille: string
  readonly initiatives: readonly InitiativeCapacite[]
  readonly accompagnementDefaut: number | null
  readonly placements: Readonly<Record<string, Placement>>
  readonly scenarioElu: boolean
}

const pireEtat = (etats: readonly EtatVerdict[]): EtatVerdict => etats.reduce<EtatVerdict>((m, e) => (ETATS_VERDICT.indexOf(e) > ETATS_VERDICT.indexOf(m) ? e : m), 'nominal')

/**
 * Le calcul complet de la capacité d'un portefeuille pour un scénario : besoin, capacité, verdict par trimestre, propositions
 * nommées, confiance moyenne, besoin de recrutement et projection de coût. **Point d'accroche des vues capacitaires** de la
 * planification et de la roadmap (reportées) : elles consomment cette vue sans recalcul.
 */
export const calculerCapacite = (e: EntreeCalculCapacite): VueCapacite => {
  const principal = e.gabarits[0] ?? null
  const pp = parametresDuGabarit(e.parametres, principal)
  const lots = chargerLots(e.initiatives, pp, e.accompagnementDefaut, e.placements)
  const besoin = besoinParTrimestre(lots, e.placements, e.trimestres, pp)
  const caps = capaciteParTrimestre({ ...e, parametres: e.parametres })
  const brut = absorber(besoin.parTrimestre.map((b) => b.dev), caps)
  const interne = absorber(besoin.parTrimestre.map((b) => b.devInterne), caps)
  const nomP = effectifNominal(principal, pp)
  const extP = effectifEtendu(principal, pp)
  const nouvelles = proposerNouvellesSquads(brut.map((l) => l.excedent), e.trimestres, pp, nomP, extP)
  const nouvellesInternes = proposerNouvellesSquads(interne.map((l) => l.excedent), e.trimestres, pp, nomP, extP)
  const propositions = proposer(brut, besoin, lots, e.placements, nouvelles, pp)

  const alertes: AlerteCapacite[] = []
  if (principal === null) alertes.push({ code: 'gabarit_manquant', objet: e.portefeuille })
  if (e.enveloppe === null) alertes.push({ code: 'enveloppe_manquante', objet: e.portefeuille })
  if (besoin.nonChiffres.length > 0) alertes.push({ code: 'non_chiffres', objet: null, nombre: besoin.nonChiffres.length })
  if (besoin.aPlacer.length > 0) alertes.push({ code: 'a_placer', objet: null, nombre: besoin.aPlacer.length })

  const squads: SquadVue[] = e.squads.map((s) => {
    const g = gabaritDe(e, s.gabarit)
    const ps = parametresDuGabarit(e.parametres, g)
    const fin = finEffective(s, ps.engagementMinMois)
    if (indexMois(s.fin) < indexMois(s.debut)) alertes.push({ code: 'squad_fin_avant_debut', objet: s.code })
    else if (fin !== s.fin) alertes.push({ code: 'engagement_court', objet: s.code })
    if (s.pretePar !== null && s.decision === null) alertes.push({ code: 'emprunt_non_trace', objet: s.code })
    // Libérable (RG-CAP-02) : l'engagement minimum est passé, la squad est encore engagée et le besoin tient sans elle.
    const nomS = effectifNominal(g, ps)
    const finMinimum = indexMois(s.debut) + ps.engagementMinMois - 1
    const apres = brut.findIndex((l, i) => {
      const c = caps[i]
      const [premierMois] = moisDuTrimestre(l.trimestre)
      return c !== undefined && premierMois > finMinimum && fractionTrimestre(l.trimestre, s.debut, s.fin) > EPS && l.besoin <= c.nominal - nomS + EPS
    })
    const liberable = apres === -1 ? null : (brut[apres]?.trimestre ?? null)
    if (liberable !== null) alertes.push({ code: 'squad_liberable', objet: s.code })
    return { code: s.code, debut: s.debut, fin: s.fin, finEffective: fin, etat: e.scenarioElu ? 'engagee' : 'proposee', empruntee: s.pretePar !== null, pretePar: s.pretePar, decision: s.decision, liberable }
  })

  const recrutement: Recrutement = {
    squads: nouvellesInternes.map((n) => ({ annee: Number(n.debutMois.slice(0, 4)), debut: n.debut, nombre: n.nombre })),
    renforts: interne.flatMap((l) => (l.renfort > EPS ? [{ trimestre: l.trimestre, profil: 'dev', personnes: Math.ceil(l.renfort - EPS) }] : [])),
    totalSquads: nouvellesInternes.reduce((s, n) => s + n.nombre, 0),
    picRenforts: interne.reduce((m, l) => Math.max(m, Math.ceil(l.renfort - EPS)), 0),
  }

  // Coût prospectif : squads de l'enveloppe, squads du scénario (hors empruntées : comptées chez le prêteur), extensions (part interne), nouvelles squads proposées.
  const coutAn = (g: GabaritSquad | null): number => g?.coutAnnuel ?? 0
  const lignes: LigneCout[] = e.trimestres.map((t, i) => {
    const existantes = ((e.enveloppe ?? 0) * coutAn(principal)) / 4
    let scenario = 0
    for (const s of e.squads) {
      if (s.pretePar !== null) continue
      const g = gabaritDe(e, s.gabarit)
      scenario += (fractionTrimestre(t, s.debut, finEffective(s, parametresDuGabarit(e.parametres, g).engagementMinMois)) * coutAn(g)) / 4
    }
    const extensions = (Math.ceil((interne[i]?.renfort ?? 0) - EPS) * (principal?.coutExtensionPersonneAn ?? 0)) / 4
    const enNouvelle = nouvellesInternes.reduce((s, n) => s + n.nombre * fractionTrimestre(t, n.debutMois, n.finMois), 0)
    const nouvelles = scenario + (enNouvelle * coutAn(principal)) / 4
    return { trimestre: t, existantes: Math.round(existantes), extensions: Math.round(extensions), nouvelles: Math.round(nouvelles), total: Math.round(existantes + extensions + nouvelles) }
  })
  const somme = (k: 'existantes' | 'extensions' | 'nouvelles' | 'total'): number => lignes.reduce((s, l) => s + l[k], 0)
  const cout: ProjectionCout = {
    parTrimestre: lignes,
    total: { existantes: somme('existantes'), extensions: somme('extensions'), nouvelles: somme('nouvelles'), total: somme('total') },
    engagementNouvelles: Math.round(nouvellesInternes.reduce((s, n) => s + (n.nombre * coutAn(principal) * pp.engagementMinMois) / 12, 0)),
  }

  return {
    parametres: pp, gabarit: principal?.code ?? null, enveloppe: e.enveloppe, scenarioElu: e.scenarioElu,
    trimestres: brut.map((l, i) => {
      const c = caps[i]
      const b = besoin.parTrimestre[i]
      return { ...l, besoin: arrondi2(l.besoin), renfort: arrondi2(l.renfort), excedent: arrondi2(l.excedent), inoccupee: arrondi2(l.inoccupee), squads: arrondi2(c?.squads ?? 0), capaciteNominale: arrondi2(c?.nominal ?? 0), capaciteEtendue: arrondi2(c?.etendue ?? 0), occupation: c === undefined || c.nominal <= EPS ? null : arrondi2(l.besoin / c.nominal), jh: arrondi2(b?.jh ?? 0) }
    }),
    verdict: pireEtat(brut.map((l) => l.etat)),
    nouvellesSquads: nouvelles, propositions, squads,
    confiance: confianceMoyenne(lots.filter((l) => e.placements[l.cle] !== undefined)),
    nonChiffres: besoin.nonChiffres.map((l) => ({ cle: l.cle, initiative: l.initiative })),
    aPlacer: besoin.aPlacer.map((l) => ({ cle: l.cle, initiative: l.initiative })),
    recrutement, cout, alertes,
  }
}

/** Trimestres consécutifs de `debut` sur `nombre` trimestres. */
export const suiteDeTrimestres = (debut: Trimestre, nombre: number): readonly Trimestre[] => Array.from({ length: nombre }, (_, i) => trimestreDe(indexDe(debut) + i))

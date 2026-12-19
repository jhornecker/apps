import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import type { IniId } from './id.ts'
import { normaliserEquipe, placementsDeInitiative, type LotDate } from './lots-dates.ts'
import { statutLotImplicite } from './lots.ts'
import { indexDe, type Trimestre } from './temps.ts'
import { Tjm } from './tjm.ts'

// Référentiel des équipes (maquette Équipes) : une équipe est déclarée une fois, dans le paramétrage à côté des portefeuilles ; la capacité est
// **déclarative** (nombre de personnes, en ETP), la charge est calculée par le code (fonction pure ci-dessous). Rien n'est stocké au-delà de la
// déclaration : ni charge, ni taux, ni capacité de portefeuille (la somme de ses équipes).

const texteCourt = z.string().trim().min(1).max(120)

/** Nombre de personnes d'une équipe (ETP, entier, zéro permis : équipe déclarée sans effectif). */
export const PersonnesEquipe = z.number().int().min(0).max(10_000)

/** Trimestre « AAAA-Tn » (n de 1 à 4) ; l'ordre alphabétique est l'ordre chronologique. */
export const TrimestreEquipe = z.string().regex(/^\d{4}-T[1-4]$/)

/** L'équipe compte-t-elle sur ce trimestre ? Active, et dans sa période si elle en a une. */
export const equipeActiveAuTrimestre = (e: Pick<Equipe, 'active' | 'debut' | 'fin'>, trimestre: string): boolean =>
  e.active && (e.debut === undefined || e.debut <= trimestre) && (e.fin === undefined || trimestre <= e.fin)

/** Nombre d'internes ou d'externes d'une équipe (enveloppe de coût, sans détail par personne). */
export const EffectifEquipe = z.number().int().min(0).max(10_000)
/** Coût annuel global, en euros, des internes ou des externes d'une équipe : une enveloppe, jamais un coût par personne. */
export const CoutAnnuelEquipe = z.number().int().min(0).max(1_000_000_000)

/**
 * Équipe déclarée. `portefeuille` nul : équipe transverse (sécurité, architecture…), au service de tous les portefeuilles ; son `%` du Budget
 * reste sa règle de charge. Jamais supprimée : `active: false` la retire des choix, les lots qui la citent la gardent.
 */
export const Equipe = z.object({
  code: CodeParametre,
  libelle: texteCourt,
  portefeuille: CodeParametre.nullable().default(null),
  personnes: PersonnesEquipe.default(0),
  /** Enveloppe de coût facultative (absente = non renseignée) : nombre d'internes et coût annuel global, nombre d'externes et coût annuel global. Ne sert qu'à l'affichage du coût facial. */
  internes: EffectifEquipe.optional(),
  coutInternes: CoutAnnuelEquipe.optional(),
  externes: EffectifEquipe.optional(),
  coutExternes: CoutAnnuelEquipe.optional(),
  /** TJM propres de l'équipe (UX-E34) : nul = hérite du portefeuille puis du global. Une équipe inactive garde sa valeur. */
  tjmInterne: Tjm.nullable().default(null),
  tjmExterne: Tjm.nullable().default(null),
  /** Période d'activité facultative, en trimestres « AAAA-Tn » (début et fin inclus). Absente : l'équipe compte sur tous les trimestres. */
  debut: TrimestreEquipe.optional(),
  fin: TrimestreEquipe.optional(),
  active: z.boolean().default(true),
}).refine((e) => e.debut === undefined || e.fin === undefined || e.debut <= e.fin, { path: ['fin'], message: 'fin_avant_debut' })
export type Equipe = z.infer<typeof Equipe>

/**
 * Coût facial d'une équipe sur un trimestre, en euros : le quart de l'enveloppe annuelle (internes + externes), arrondi à l'euro. `null` : aucun coût renseigné.
 * Un coût facial, pas une affectation : rien ne dépend du détail des personnes, et le Budget n'en tient pas compte.
 */
export const coutFacialTrimestriel = (e: Pick<Equipe, 'coutInternes' | 'coutExternes'>): number | null =>
  e.coutInternes === undefined && e.coutExternes === undefined ? null : Math.round(((e.coutInternes ?? 0) + (e.coutExternes ?? 0)) / 4)

/** Jours productifs d'un ETP sur un trimestre : un seul paramètre fait foi, `joursProductifsTrimestre(exercice)` (RG-PB-06 bis), passé en argument aux calculs. */
/** Un lot sans estimation occupe, faute de mieux, une personne à plein temps (1 ETP) pendant sa durée. */
export const ETP_LOT_SANS_ESTIMATION = 1
/** Seuils du taux d'occupation, en part de la capacité : orange sous 50 % (équipe sous-occupée), rouge au-delà de 100 % (surcharge) ; entre les deux, neutre. */
export const SEUIL_SOUS_OCCUPATION = 0.5
export const SEUIL_SURCHARGE = 1

/** Capacité d'un portefeuille : la somme des personnes de ses équipes actives (jamais saisie à part). */
export const capaciteEquipesPortefeuille = (equipes: readonly Pick<Equipe, 'portefeuille' | 'personnes' | 'active'>[], portefeuille: string | null): number =>
  equipes.filter((e) => e.active && e.portefeuille === portefeuille).reduce((s, e) => s + e.personnes, 0)

/**
 * Équipe d'une valeur stockée sur un lot : son code, ou (reprise d'un ancien texte libre) un libellé dont la graphie normalisée (casse et
 * accents ignorés) est celle d'une équipe déclarée. Équipe inactive comprise : un lot ancien la cite encore.
 */
export const reconnaitreEquipe = (valeur: string, equipes: readonly Equipe[]): Equipe | undefined => {
  const texte = valeur.trim()
  const parCode = equipes.find((e) => e.code === texte)
  if (parCode !== undefined) return parCode
  const graphie = normaliserEquipe(texte)
  return equipes.find((e) => normaliserEquipe(e.libelle) === graphie)
}

/** Ce que dit une valeur stockée d'équipe (lot ou initiative) : équipe déclarée, ancien texte non reconnu, ou rien. */
export type EquipeResolue = { readonly genre: 'declaree'; readonly equipe: Equipe } | { readonly genre: 'non_reconnue'; readonly texte: string }

export const resoudreEquipe = (valeur: string | null | undefined, equipes: readonly Equipe[]): EquipeResolue | null => {
  if (valeur === null || valeur === undefined || valeur.trim() === '') return null
  const equipe = reconnaitreEquipe(valeur, equipes)
  return equipe === undefined ? { genre: 'non_reconnue', texte: valeur.trim() } : { genre: 'declaree', equipe }
}

/** Équipe effective d'un lot : la sienne si elle en a une, sinon celle de son initiative. */
export const equipeEffective = (lot: { readonly equipe: string | null }, initiative: { readonly equipe: string | null }): string | null => lot.equipe ?? initiative.equipe

export const GROUPES_CHOIX_EQUIPE = ['portefeuille', 'transverse', 'autre'] as const
export type GroupeChoixEquipe = (typeof GROUPES_CHOIX_EQUIPE)[number]

/**
 * Équipes proposées à la saisie, actives seulement : celles du portefeuille d'abord, puis les transverses, puis celles des autres portefeuilles
 * (un lot peut être confié à l'équipe d'un autre portefeuille). Chaque groupe est trié par libellé.
 */
export const choixEquipes = (equipes: readonly Equipe[], portefeuille: string | null): readonly { readonly equipe: Equipe; readonly groupe: GroupeChoixEquipe }[] => {
  const tri = (a: Equipe, b: Equipe): number => a.libelle.localeCompare(b.libelle, 'fr')
  const actives = equipes.filter((e) => e.active)
  const siennes = portefeuille === null ? [] : actives.filter((e) => e.portefeuille === portefeuille).toSorted(tri)
  const transverses = actives.filter((e) => e.portefeuille === null).toSorted(tri)
  const autres = actives.filter((e) => e.portefeuille !== null && e.portefeuille !== portefeuille).toSorted((a, b) => (a.portefeuille ?? '').localeCompare(b.portefeuille ?? '') || tri(a, b))
  return [
    ...siennes.map((equipe) => ({ equipe, groupe: 'portefeuille' as const })),
    ...transverses.map((equipe) => ({ equipe, groupe: 'transverse' as const })),
    ...autres.map((equipe) => ({ equipe, groupe: 'autre' as const })),
  ]
}

// --- Charge ---------------------------------------------------------------------------------------------------------------------

export type LotACharger = LotDate & {
  readonly equipe: string | null
  readonly chargeJh: number | null
  readonly budget?: number | null | undefined
  /** Part interne du budget du lot quand il est rattaché à des sous-enveloppes (budget interne ÷ budget total) ; absente : la part de l'initiative s'applique. */
  readonly ratioInterne?: number | undefined
}
export type InitiativeACharger = {
  readonly id: IniId
  readonly statut: string
  readonly demarrage: Trimestre | null
  readonly dureeTrimestres: number | null
  /** Code de l'équipe affectée à l'initiative ; ses lots en héritent, sauf ceux qui la remplacent. */
  readonly equipe: string | null
  readonly lots: readonly LotACharger[]
  /** TJ interne résolu et part interne du build (UX-E40) : permettent de convertir le budget d'un lot en jours (`joursDuLot`). Absents : le budget d'un lot ne charge rien. */
  readonly tjInterne?: number | null | undefined
  readonly ratioInterne?: number | undefined
  /** Budget (build) de l'initiative sans lot : celui de son lot implicite (C2, aucune saisie en jours). */
  readonly budget?: number | null | undefined
  /**
   * Avec Budget : la charge ETP de l'initiative par trimestre de la fenêtre (même ordre), répartie entre ses lots actifs. `null` ou absent :
   * la charge vient des lots eux-mêmes (sans Budget).
   */
  readonly chargeBudgetEtp?: readonly number[] | null | undefined
}

/** Charge par trimestre de la fenêtre (ETP). `parEquipe` : par code d'équipe déclarée ; `nonReconnues` : par graphie normalisée d'un ancien texte. */
export type ChargeDesEquipes = {
  readonly parEquipe: Readonly<Record<string, readonly number[]>>
  readonly sansEquipe: readonly number[]
  readonly nonReconnues: Readonly<Record<string, { readonly texte: string; readonly charge: readonly number[] }>>
}

const STATUTS_SANS_CHARGE: ReadonlySet<string> = new Set(['abandonne', 'livre'])

/** Charge d'un lot sans Budget, en ETP par trimestre de sa période : ses jours estimés répartis sur sa durée, à défaut 1 ETP (`ETP_LOT_SANS_ESTIMATION`). */
/**
 * Jours d'un lot par trimestre de sa période, par ordre de priorité (LLD wizards § 2.3) : `chargeJh ÷ durée` saisi ; sinon le budget du lot converti
 * en jours internes (`budget ÷ durée × part interne ÷ TJ`) ; sinon `null` (le lot occupe alors 1 ETP).
 */
export const joursDuLot = (lot: { readonly chargeJh: number | null; readonly budget?: number | null | undefined }, duree: number, tjInterne: number | null | undefined, ratioInterne: number | undefined): number | null => {
  if (lot.chargeJh !== null) return lot.chargeJh / duree
  if (lot.budget !== null && lot.budget !== undefined && tjInterne !== null && tjInterne !== undefined && tjInterne > 0) return ((lot.budget / duree) * (ratioInterne ?? 1)) / tjInterne
  return null
}

const etpDuLot = (jours: number | null, joursTrimestre: number): number => (jours === null ? ETP_LOT_SANS_ESTIMATION : jours / joursTrimestre)

const arrondir = (n: number): number => Math.round(n * 100) / 100

/**
 * Charge des équipes par trimestre (ETP), fonction pure. Les lots actifs d'un trimestre (ni abandonnés ni livrés, dont la période couvre le
 * trimestre ; une initiative sans lot a son lot implicite) portent la charge, chaque part allant à l'équipe effective du lot (la sienne, sinon
 * celle de l'initiative ; `sansEquipe` si aucune).
 *
 * - **Avec Budget** (`chargeBudgetEtp`) : la charge ETP de l'initiative au trimestre est répartie entre ses lots actifs au prorata de leurs
 *   jours estimés (`chargeJh`) quand tous en ont, sinon à parts égales.
 * - **Sans Budget** : la charge vient des lots. Un lot estimé en jours occupe `jours ÷ (jours productifs du trimestre × durée du lot)` ETP par trimestre ;
 *   un lot sans estimation occupe 1 ETP pendant sa durée.
 */
export const chargeDesEquipes = (initiatives: readonly InitiativeACharger[], equipes: readonly Equipe[], trimestres: readonly Trimestre[], joursTrimestre: number): ChargeDesEquipes => {
  const vide = (): number[] => trimestres.map(() => 0)
  const parEquipe: Record<string, number[]> = {}
  const sansEquipe = vide()
  const nonReconnues: Record<string, { texte: string; charge: number[] }> = {}
  const verser = (valeur: string | null, k: number, etp: number): void => {
    const resolue = resoudreEquipe(valeur, equipes)
    if (resolue === null) sansEquipe[k] = (sansEquipe[k] ?? 0) + etp
    else if (resolue.genre === 'declaree') {
      const ligne = (parEquipe[resolue.equipe.code] ??= vide())
      ligne[k] = (ligne[k] ?? 0) + etp
    } else {
      const entree = (nonReconnues[normaliserEquipe(resolue.texte)] ??= { texte: resolue.texte, charge: vide() })
      entree.charge[k] = (entree.charge[k] ?? 0) + etp
    }
  }
  for (const i of initiatives) {
    const placements = placementsDeInitiative({ ...i, lots: i.lots })
    const explicites = i.lots.map((l) => ({ cle: l.id as string, statut: l.statut, equipe: l.equipe, chargeJh: l.chargeJh, budget: l.budget ?? null, ratioInterne: l.ratioInterne }))
    // UX-E20-F07 : la charge de l'initiative est calculée (budget), plus saisie : sans lot, le lot implicite n'a pas d'estimation (1 ETP, ou la charge budgétaire).
    const lots = explicites.length > 0 ? explicites : [{ cle: i.id as string, statut: statutLotImplicite(i.statut), equipe: null, chargeJh: null, budget: i.budget ?? null, ratioInterne: undefined }]
    trimestres.forEach((q, k) => {
      const actifs = lots.flatMap((l) => {
        const p = placements[l.cle]
        if (p === undefined || STATUTS_SANS_CHARGE.has(l.statut)) return []
        const debut = indexDe(p.debut)
        return indexDe(q) >= debut && indexDe(q) < debut + p.duree ? [{ ...l, duree: p.duree }] : []
      })
      if (actifs.length === 0) return
      const base = i.chargeBudgetEtp?.[k]
      if (base === undefined || base === null) {
        for (const l of actifs) verser(l.equipe ?? i.equipe, k, etpDuLot(joursDuLot(l, l.duree, i.tjInterne, l.ratioInterne ?? i.ratioInterne), joursTrimestre))
        return
      }
      const estimes = actifs.every((l) => l.chargeJh !== null && l.chargeJh > 0)
      const poids = actifs.map((l) => (estimes ? (l.chargeJh ?? 1) : 1))
      const total = poids.reduce((s, p) => s + p, 0)
      actifs.forEach((l, n) => verser(l.equipe ?? i.equipe, k, (base * (poids[n] ?? 0)) / total))
    })
  }
  const rond = (ligne: readonly number[]): readonly number[] => ligne.map(arrondir)
  return {
    parEquipe: Object.fromEntries(Object.entries(parEquipe).map(([code, ligne]) => [code, rond(ligne)])),
    sansEquipe: rond(sansEquipe),
    nonReconnues: Object.fromEntries(Object.entries(nonReconnues).map(([cle, e]) => [cle, { texte: e.texte, charge: rond(e.charge) }])),
  }
}

export const NIVEAUX_CHARGE = ['normal', 'orange', 'rouge'] as const
export type NiveauCharge = (typeof NIVEAUX_CHARGE)[number]

/**
 * Niveau d'une charge face à une capacité (ETP) : `rouge` au-delà de 100 % (surcharge), `orange` sous 50 % (sous-occupation), sinon `normal` ; `null` sans
 * charge (une case sans charge reste neutre). Une charge sur une capacité nulle est rouge (rien ne la porte).
 */
export const niveauDeCharge = (charge: number, capacite: number): NiveauCharge | null => {
  if (charge <= 0) return null
  if (capacite <= 0) return 'rouge'
  // Calculé sur le pourcentage entier affiché : couleur et chiffre ne se contredisent jamais (49,6 % s'affiche 50 % : neutre).
  const pour100 = Math.round((charge / capacite) * 100)
  if (pour100 > SEUIL_SURCHARGE * 100) return 'rouge'
  return pour100 < SEUIL_SOUS_OCCUPATION * 100 ? 'orange' : 'normal'
}

/** Taux de charge en pour cent entier ; `null` si la capacité est nulle. */
export const tauxDeCharge = (charge: number, capacite: number): number | null => (capacite > 0 ? Math.round((charge / capacite) * 100) : null)

export type EcartCapaciteEquipes = {
  /** Coût facial du trimestre des équipes actives (euros) ; nul si aucune équipe ou si une équipe active n'a pas de coût renseigné. */
  readonly coutTrimestre: number | null
  readonly equipesSansCout: number
  /** Staffing annuel : somme des coûts annuels des équipes actives du trimestre (euros) ; nul comme `coutTrimestre`. */
  readonly coutAnnuel: number | null
  /** Enveloppe annuelle du portefeuille et son écart avec le staffing annuel (euros) ; nuls tant qu'un des deux manque. */
  readonly capaciteAnnuelle: number | null
  readonly ecartAnnuel: number | null
  /** Lecture de l'écart annuel (enveloppe − staffing), calculée ici : la pastille de la Roadmap et la fenêtre Équipes disent la même chose. */
  readonly statutAnnuel: 'aucune_equipe' | 'cout_non_renseigne' | 'capacite_non_fixee' | 'disponible' | 'depassement' | 'equilibre'
  /** ETP staffés : somme des personnes (internes et externes) des équipes actives du trimestre, comme la capacité staffée de la Roadmap. */
  readonly etpStaffes: number
  /** Enveloppe du portefeuille fixée par la campagne, pour un trimestre (euros) ; nulle si non fixée. */
  readonly capaciteTrimestre: number | null
  /** capacité − coût, en euros : positif = disponible, négatif = dépassement ; nul tant qu'un des deux manque. */
  readonly ecart: number | null
  readonly statut: 'aucune_equipe' | 'cout_non_renseigne' | 'capacite_non_fixee' | 'disponible' | 'depassement' | 'equilibre'
}

/** Arrondi au millier d'euros, l'unité affichée du signal : on arrondit UNE fois, à la source, puis on calcule sur les nombres arrondis (150 − 128 = 22, jamais 23). */
const auMillier = (euros: number): number => Math.round(euros / 1_000) * 1_000
const auMillierOuNul = (euros: number | null): number | null => (euros === null ? null : auMillier(euros))

/**
 * Écart entre la capacité fixée (Budget et Arbitrage) et le coût facial des équipes actives d'un trimestre. Un signal de pilotage, jamais une
 * limite ni une affectation : rien d'autre n'en dépend. Un coût partiel (une équipe sans coût) ne donne pas d'écart, il le dit.
 */
/** A12 : coût d'une équipe sur l'année du trimestre regardé : son enveloppe annuelle au prorata des trimestres de l'année où elle est active (une équipe qui démarre en T3 coûte la moitié). */
const coutDeLAnnee = (e: Pick<Equipe, 'active' | 'debut' | 'fin' | 'coutInternes' | 'coutExternes'>, annee: string): number => {
  const trimestresActifs = [1, 2, 3, 4].filter((k) => equipeActiveAuTrimestre(e, `${annee}-T${String(k)}`)).length
  return (((e.coutInternes ?? 0) + (e.coutExternes ?? 0)) * trimestresActifs) / 4
}

export const ecartCapaciteEquipes = (equipes: readonly Pick<Equipe, 'portefeuille' | 'active' | 'debut' | 'fin' | 'coutInternes' | 'coutExternes' | 'personnes'>[], portefeuille: string | null, trimestre: string, capaciteBrute: number | null, capaciteAnnuelleBrute: number | null = null): EcartCapaciteEquipes => {
  const capaciteTrimestre = auMillierOuNul(capaciteBrute), capaciteAnnuelle = auMillierOuNul(capaciteAnnuelleBrute)
  const actives = equipes.filter((e) => e.portefeuille === portefeuille && equipeActiveAuTrimestre(e, trimestre))
  const etpStaffes = actives.reduce<number>((s, e) => s + e.personnes, 0)
  const couts = actives.map(coutFacialTrimestriel)
  const equipesSansCout = couts.filter((c) => c === null).length
  const base = { equipesSansCout, capaciteTrimestre, capaciteAnnuelle, etpStaffes }
  const vide = { coutAnnuel: null, ecartAnnuel: null }
  if (actives.length === 0) return { ...base, ...vide, statutAnnuel: 'aucune_equipe', coutTrimestre: null, ecart: null, statut: 'aucune_equipe' }
  if (equipesSansCout > 0) return { ...base, ...vide, statutAnnuel: 'cout_non_renseigne', coutTrimestre: null, ecart: null, statut: 'cout_non_renseigne' }
  const coutTrimestre = auMillier(couts.reduce<number>((s, c) => s + (c ?? 0), 0))
  const coutAnnuel = auMillier(equipes.filter((e) => e.portefeuille === portefeuille).reduce<number>((s, e) => s + coutDeLAnnee(e, trimestre.slice(0, 4)), 0))
  const ecartAnnuel = capaciteAnnuelle === null ? null : capaciteAnnuelle - coutAnnuel
  const statutAnnuel = ecartAnnuel === null ? 'capacite_non_fixee' : ecartAnnuel > 0 ? 'disponible' : ecartAnnuel < 0 ? 'depassement' : 'equilibre'
  if (capaciteTrimestre === null) return { ...base, coutAnnuel, ecartAnnuel, statutAnnuel, coutTrimestre, ecart: null, statut: 'capacite_non_fixee' }
  const ecart = capaciteTrimestre - coutTrimestre
  return { ...base, coutAnnuel, ecartAnnuel, statutAnnuel, coutTrimestre, ecart, statut: ecart > 0 ? 'disponible' : ecart < 0 ? 'depassement' : 'equilibre' }
}

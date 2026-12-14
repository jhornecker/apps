import {
  classementLePlusSevere, couvertureCapacite, critiqueARisque, estOrpheline, ok, servantes,
  type AppId, type Application, type CapId, type Capacite, type ClassementTime, type CouvertureCapacite, type Gap, type GapId, type Result,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

/** Ce que la carte dit d'une capacité, à tout niveau : calculé sur elle-même et sur tout ce qu'elle contient. */
export type NoeudCapacite = {
  id: CapId
  titre: string
  criticite: Capacite['criticite']
  /** Applications qui servent la capacité ou l'un de ses descendants actifs (décommissionnées exclues). */
  nbApplications: number
  couverture: CouvertureCapacite
  /** Classement TIME le plus sévère des applications servantes ; `null` si aucune n'est classée. */
  time: ClassementTime | null
  /** Gaps `ouvert` qui portent sur la capacité ou l'un de ses descendants actifs. */
  gapsOuverts: number
}
/**
 * Une orpheline (capacité hors zone sans parent, ADR projet `capacites-orphelines`) et son sous-arbre actif : ses enfants
 * restent attachés à elle, à tous les niveaux. Couverture agrégée comme ailleurs.
 */
export type NoeudOrphelin = NoeudCapacite & { niveau: Capacite['niveau']; statut: Capacite['statut']; enfants: readonly NoeudOrphelin[] }
export type IlotCarte = NoeudCapacite & { capacitesMetier: readonly NoeudCapacite[] }
export type QuartierCarte = NoeudCapacite & { ilots: readonly IlotCarte[] }
export type ZoneCarte = NoeudCapacite & { quartiers: readonly QuartierCarte[] }

/** Niveau d'une capacité signalée par une alerte : l'unité d'une alerte est la capacité métier, ou l'îlot qui n'en a aucune. */
export type NiveauAlerte = Extract<Capacite['niveau'], 'ilot' | 'capacite_metier'>

export type CarteCapacites = {
  /** Nombre de capacités actives affichées sur la carte, par niveau. */
  totaux: { zones: number; quartiers: number; ilots: number; capacitesMetier: number }
  zones: readonly ZoneCarte[]
  /** Orphelines actives et leurs sous-arbres, triées par niveau (quartier, îlot, capacité métier) puis titre. Hors des agrégats des zones, comptées dans les totaux. */
  orphelines: readonly NoeudOrphelin[]
  alertes: {
    /** Capacités orphelines (racines de sous-arbre) : leur nombre est la longueur de la liste. */
    orphelines: readonly { id: CapId; titre: string; niveau: Capacite['niveau'] }[]
    /** Capacités sans application, avec leurs gaps ouverts que nulle initiative ne vise. */
    sansApplication: readonly { id: CapId; titre: string; niveau: NiveauAlerte; gapsSansInitiative: readonly GapId[] }[]
    redondances: readonly { id: CapId; titre: string; niveau: NiveauAlerte; nbApplications: number }[]
    criticiteARisque: readonly { id: CapId; titre: string; niveau: NiveauAlerte; applications: readonly { id: AppId; titre: string; time: ClassementTime | null }[] }[]
  }
}

type Couverture = 'totale' | 'partielle' | null
type Servante = { id: AppId; titre: string; statut: Application['statut']; time: ClassementTime | null; couverture: Couverture }

/** Meilleure couverture d'une application qui sert une capacité par plusieurs de ses descendants. */
const meilleure = (a: Couverture, b: Couverture): Couverture =>
  a === 'totale' || b === 'totale' ? 'totale' : (a ?? b)

const nbAuNiveau = (capacites: readonly Capacite[], niveau: Capacite['niveau']): number => capacites.filter((c) => c.niveau === niveau).length
const parId = (a: { id: string }, b: { id: string }): number => a.id.localeCompare(b.id)

type AlertesCarte = CarteCapacites['alertes']
type AlertesAccumulees = {
  sansApplication: AlertesCarte['sansApplication'][number][]
  redondances: AlertesCarte['redondances'][number][]
  criticiteARisque: AlertesCarte['criticiteARisque'][number][]
}

/** Applications qui servent chaque capacité (par id de capacité, puis par id d'application). */
const indexerServantes = (applications: readonly Application[]): Map<string, Map<string, Servante>> => {
  const servantesPar = new Map<string, Map<string, Servante>>()
  for (const app of applications) {
    for (const l of app.liens) {
      if (l.type !== 'sert') continue
      const m = servantesPar.get(l.cible) ?? new Map<string, Servante>()
      m.set(app.id, { id: app.id, titre: app.titre, statut: app.statut, time: app.time, couverture: l.couverture })
      servantesPar.set(l.cible, m)
    }
  }
  return servantesPar
}

/** Gaps ouverts qui portent sur chaque capacité. */
const indexerGaps = (gaps: readonly Gap[]): Map<string, Set<GapId>> => {
  const gapsPar = new Map<string, Set<GapId>>()
  for (const g of gaps) {
    for (const l of g.liens) if (l.type === 'porte_sur') gapsPar.set(l.cible, (gapsPar.get(l.cible) ?? new Set()).add(g.id))
  }
  return gapsPar
}

/** Agrège applications (meilleure couverture par application) et gaps sur une capacité et ses descendants. */
const agregerFamille = (
  famille: readonly Capacite[], servantesPar: ReadonlyMap<string, ReadonlyMap<string, Servante>>, gapsPar: ReadonlyMap<string, ReadonlySet<GapId>>,
): { agregees: Map<string, Servante>; gapsOuverts: Set<GapId> } => {
  const agregees = new Map<string, Servante>()
  const gapsOuverts = new Set<GapId>()
  for (const f of famille) {
    for (const s of servantesPar.get(f.id)?.values() ?? []) {
      const deja = agregees.get(s.id)
      agregees.set(s.id, deja === undefined ? s : { ...s, couverture: meilleure(deja.couverture, s.couverture) })
    }
    for (const g of gapsPar.get(f.id) ?? []) gapsOuverts.add(g)
  }
  return { agregees, gapsOuverts }
}

/** Ajoute les alertes d'une unité (capacité métier, ou îlot sans capacité métier) ; sans effet pour les autres niveaux. */
const signalerAlertes = (
  c: Capacite, couverture: CouvertureCapacite, actives: readonly Servante[], gapsOuverts: ReadonlySet<GapId>, gapsVises: ReadonlySet<string>, alertes: AlertesAccumulees,
): void => {
  if (c.niveau !== 'ilot' && c.niveau !== 'capacite_metier') return
  const niveau = c.niveau
  if (couverture === 'sans_application') {
    alertes.sansApplication.push({ id: c.id, titre: c.titre, niveau, gapsSansInitiative: [...gapsOuverts].filter((g) => !gapsVises.has(g)).sort((x, y) => Number(x > y) - Number(x < y)) })
  }
  if (actives.length >= 2) alertes.redondances.push({ id: c.id, titre: c.titre, niveau, nbApplications: actives.length })
  if (critiqueARisque(c.criticite, actives)) {
    alertes.criticiteARisque.push({ id: c.id, titre: c.titre, niveau, applications: actives.map(({ id, titre, time }) => ({ id, titre, time })) })
  }
}

/**
 * Carte des capacités (spec, Écrans › 9, niveaux POS) : les capacités actives imbriquées zone › quartier › îlot › capacité métier,
 * avec couverture applicative, classement TIME et gaps ouverts, et les trois alertes. Calculée à la demande depuis l'index.
 * Les applications et les gaps d'un niveau profond comptent pour leurs ancêtres. Une capacité dont un ancêtre n'est pas actif
 * n'est pas affichée. Les alertes portent sur la capacité métier, ou sur l'îlot qui n'en a aucune : un îlot ne signale pas
 * ce que disent déjà ses capacités métier.
 */
export const carteCapacites =
  (deps: DepsRequete) =>
  async (): Promise<Result<CarteCapacites, ErreurCommande>> => {
    const acces = autoriser(deps, 'carteCapacites')
    if (!acces.ok) return acces
    const [capacites, applications, gaps, initiatives] = await Promise.all([
      tous(deps.index, 'capacite', 'active'), tous(deps.index, 'application'), tous(deps.index, 'gap', 'ouvert'), tous(deps.index, 'initiative'),
    ])
    const enfantsDe = new Map<string, Capacite[]>()
    for (const c of capacites) if (c.parent !== null) enfantsDe.set(c.parent, [...(enfantsDe.get(c.parent) ?? []), c])
    const fils = (id: string, niveau: Capacite['niveau']): Capacite[] => (enfantsDe.get(id) ?? []).filter((c) => c.niveau === niveau).sort(parId)
    /** La capacité et tous ses descendants actifs. */
    const famille = (c: Capacite): Capacite[] => [c, ...(enfantsDe.get(c.id) ?? []).flatMap(famille)]

    const servantesPar = indexerServantes(applications)
    const gapsPar = indexerGaps(gaps)
    const gapsVises = new Set(initiatives.filter((i) => i.statut !== 'abandonnee').flatMap((i) => i.liens.flatMap((l) => (l.type === 'vise' ? [l.cible as string] : []))))

    const sansApplication: CarteCapacites['alertes']['sansApplication'][number][] = []
    const redondances: CarteCapacites['alertes']['redondances'][number][] = []
    const criticiteARisque: CarteCapacites['alertes']['criticiteARisque'][number][] = []

    /** `unite` : la capacité est une unité d'alerte (capacité métier, ou îlot sans capacité métier). */
    const noeud = (c: Capacite, unite: boolean): NoeudCapacite => {
      const { agregees, gapsOuverts } = agregerFamille(famille(c), servantesPar, gapsPar)
      const actives = servantes([...agregees.values()])
      const brute = couvertureCapacite(actives)
      // La redondance ne se dit que d'une unité d'alerte (capacité métier, ou îlot sans capacité métier) : un îlot, un quartier ou une zone qui agrège
      // deux applications servant des capacités différentes n'est pas redondant (UX-E20, E7).
      const couverture = brute === 'redondante' && !unite ? 'couverte' : brute
      if (unite) signalerAlertes(c, couverture, actives, gapsOuverts, gapsVises, { sansApplication, redondances, criticiteARisque })
      return { id: c.id, titre: c.titre, criticite: c.criticite, nbApplications: actives.length, couverture, time: classementLePlusSevere(actives), gapsOuverts: gapsOuverts.size }
    }

    // Parcours dans l'ordre de la carte (zone, quartier, îlot, capacité métier) : les alertes sortent dans cet ordre.
    const zones: ZoneCarte[] = []
    for (const z of capacites.filter((c) => c.niveau === 'zone').sort(parId)) {
      const quartiers: QuartierCarte[] = []
      for (const q of fils(z.id, 'quartier')) {
        const ilots: IlotCarte[] = []
        for (const i of fils(q.id, 'ilot')) {
          const metiers = fils(i.id, 'capacite_metier')
          const cellule = noeud(i, metiers.length === 0)
          ilots.push({ ...cellule, capacitesMetier: metiers.map((m) => noeud(m, true)) })
        }
        quartiers.push({ ...noeud(q, false), ilots })
      }
      zones.push({ ...noeud(z, false), quartiers })
    }
    const ilots = zones.flatMap((z) => z.quartiers.flatMap((q) => q.ilots))

    // Orphelines : hors des zones, donc hors de leurs agrégats ; jamais unité d'alerte de couverture (l'alerte dédiée les signale).
    const ORDRE_NIVEAU: readonly Capacite['niveau'][] = ['zone', 'quartier', 'ilot', 'capacite_metier']
    const parTitre = (a: Capacite, b: Capacite): number => a.titre.localeCompare(b.titre, 'fr') || parId(a, b)
    const sousArbre = (c: Capacite): NoeudOrphelin => ({
      ...noeud(c, false), niveau: c.niveau, statut: c.statut, enfants: (enfantsDe.get(c.id) ?? []).slice().sort(parTitre).map(sousArbre),
    })
    const racines = capacites.filter(estOrpheline).sort((a, b) => ORDRE_NIVEAU.indexOf(a.niveau) - ORDRE_NIVEAU.indexOf(b.niveau) || parTitre(a, b))
    const orphelines = racines.map(sousArbre)
    const compter = (niveau: Capacite['niveau']): number => racines.reduce((n, r) => n + nbAuNiveau(famille(r), niveau), 0)

    return ok({
      totaux: {
        zones: zones.length,
        quartiers: zones.reduce((n, z) => n + z.quartiers.length, 0) + compter('quartier'),
        ilots: ilots.length + compter('ilot'),
        capacitesMetier: ilots.reduce((n, i) => n + i.capacitesMetier.length, 0) + compter('capacite_metier'),
      },
      zones,
      orphelines,
      alertes: { orphelines: racines.map(({ id, titre, niveau }) => ({ id, titre, niveau })), sansApplication, redondances, criticiteARisque },
    })
  }

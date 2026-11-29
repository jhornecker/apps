import {
  classementLePlusSevere, couvertureCapacite, critiqueARisque, ok, servantes,
  type AppId, type Application, type CapId, type Capacite, type ClassementTime, type CouvertureCapacite, type GapId, type Result,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

export type CelluleCapacite = {
  id: CapId
  titre: string
  criticite: Capacite['criticite']
  /** Applications qui servent la capacité ou l'une de ses sous-capacités (décommissionnées exclues). */
  nbApplications: number
  nbSousCapacites: number
  couverture: CouvertureCapacite
  /** Classement TIME le plus sévère des applications servantes ; `null` si aucune n'est classée. */
  time: ClassementTime | null
  /** Gaps `ouvert` qui portent sur la capacité ou l'une de ses sous-capacités. */
  gapsOuverts: number
}

export type CarteCapacites = {
  /** Nombre de capacités (hors domaines) affichées sur la carte. */
  total: number
  domaines: readonly { id: CapId; titre: string; capacites: readonly CelluleCapacite[] }[]
  alertes: {
    /** Capacités sans application, avec leurs gaps ouverts que nulle initiative ne vise. */
    sansApplication: readonly { id: CapId; titre: string; gapsSansInitiative: readonly GapId[] }[]
    redondances: readonly { id: CapId; titre: string; nbApplications: number }[]
    criticiteARisque: readonly { id: CapId; titre: string; applications: readonly { id: AppId; titre: string; time: ClassementTime | null }[] }[]
  }
}

type Servante = { id: AppId; titre: string; statut: Application['statut']; time: ClassementTime | null; couverture: 'totale' | 'partielle' | null }

/** Meilleure couverture d'une application qui sert une capacité par plusieurs de ses sous-capacités. */
const meilleure = (a: 'totale' | 'partielle' | null, b: 'totale' | 'partielle' | null): 'totale' | 'partielle' | null =>
  a === 'totale' || b === 'totale' ? 'totale' : (a ?? b)

/**
 * Carte des capacités (spec, Écrans › 9) : les capacités actives groupées par domaine, avec couverture applicative,
 * classement TIME et gaps ouverts, et les trois alertes. Calculée à la demande depuis l'index ; les sous-capacités sont
 * regroupées dans leur capacité. Une capacité dont le domaine n'est pas actif n'est pas affichée.
 */
export const carteCapacites =
  (deps: DepsRequete) =>
  async (): Promise<Result<CarteCapacites, ErreurCommande>> => {
    const acces = autoriser(deps, 'carteCapacites')
    if (!acces.ok) return acces
    const [capacites, applications, gaps, initiatives] = await Promise.all([
      tous(deps.index, 'capacite', 'active'), tous(deps.index, 'application'), tous(deps.index, 'gap', 'ouvert'), tous(deps.index, 'initiative'),
    ])
    const parId = new Map(capacites.map((c) => [c.id as string, c]))
    const domaines = capacites.filter((c) => c.niveau === 'domaine').sort((a, b) => a.id.localeCompare(b.id))
    const sousDe = (id: string): readonly Capacite[] => capacites.filter((c) => c.niveau === 'sous_capacite' && c.parent === id)

    const servantesPar = new Map<string, Map<string, Servante>>()
    for (const app of applications) {
      for (const l of app.liens) {
        if (l.type !== 'sert') continue
        const m = servantesPar.get(l.cible) ?? new Map<string, Servante>()
        m.set(app.id, { id: app.id, titre: app.titre, statut: app.statut, time: app.time, couverture: l.couverture })
        servantesPar.set(l.cible, m)
      }
    }
    const gapsPar = new Map<string, Set<GapId>>()
    for (const g of gaps) {
      for (const l of g.liens) if (l.type === 'porte_sur') gapsPar.set(l.cible, (gapsPar.get(l.cible) ?? new Set()).add(g.id))
    }
    const gapsVises = new Set(initiatives.filter((i) => i.statut !== 'abandonnee').flatMap((i) => i.liens.flatMap((l) => (l.type === 'vise' ? [l.cible as string] : []))))

    const sansApplication: CarteCapacites['alertes']['sansApplication'][number][] = []
    const redondances: CarteCapacites['alertes']['redondances'][number][] = []
    const criticiteARisque: CarteCapacites['alertes']['criticiteARisque'][number][] = []
    const cellule = (c: Capacite): CelluleCapacite => {
      const familles = [c, ...sousDe(c.id)]
      const agregees = new Map<string, Servante>()
      const gapsOuverts = new Set<GapId>()
      for (const f of familles) {
        for (const s of servantesPar.get(f.id)?.values() ?? []) {
          const deja = agregees.get(s.id)
          agregees.set(s.id, deja === undefined ? s : { ...s, couverture: meilleure(deja.couverture, s.couverture) })
        }
        for (const g of gapsPar.get(f.id) ?? []) gapsOuverts.add(g)
      }
      const actives = servantes([...agregees.values()])
      const couverture = couvertureCapacite(actives)
      if (couverture === 'sans_application') {
        sansApplication.push({ id: c.id, titre: c.titre, gapsSansInitiative: [...gapsOuverts].filter((g) => !gapsVises.has(g)).sort() })
      }
      if (actives.length >= 2) redondances.push({ id: c.id, titre: c.titre, nbApplications: actives.length })
      if (critiqueARisque(c.criticite, actives)) {
        criticiteARisque.push({ id: c.id, titre: c.titre, applications: actives.map(({ id, titre, time }) => ({ id, titre, time })) })
      }
      return {
        id: c.id, titre: c.titre, criticite: c.criticite, nbApplications: actives.length, nbSousCapacites: familles.length - 1, couverture,
        time: classementLePlusSevere(actives), gapsOuverts: gapsOuverts.size,
      }
    }

    const sortie = domaines.map((d) => ({
      id: d.id,
      titre: d.titre,
      capacites: capacites.filter((c) => c.niveau === 'capacite' && c.parent === d.id && parId.has(d.id)).sort((a, b) => a.id.localeCompare(b.id)).map(cellule),
    }))
    return ok({ total: sortie.reduce((n, d) => n + d.capacites.length, 0), domaines: sortie, alertes: { sansApplication, redondances, criticiteARisque } })
  }

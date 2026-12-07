import {
  calculerDependances, dependancesNonTenues, dependDe, err, JOURS_PAR_TRIMESTRE, noeudsDependances, ok, periodeEstimee, requisPar, SelectionPortefeuille,
  type DependanceCalculee, type IniId, type Initiative, type NoeudDependance, type Periode, type Placement, type ResultatDependances, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import { calculerRoadmap, type DepsCompositions } from './compositions.ts'

/** Placements d'un scénario imposés à son portefeuille dans le calcul (écran de planification : le scénario affiché peut être archivé). */
export type SurchargePlacements = { readonly portefeuille: string; readonly placements: readonly { readonly lot: string; readonly debut: Placement['debut']; readonly duree: number }[] }

export type DonneesDependances = {
  readonly resultat: ResultatDependances
  readonly initiatives: readonly Initiative[]
  readonly titres: ReadonlyMap<string, string>
  /** Placements de la composition affichée, par ID de lot (ID d'initiative pour le lot implicite) : réutilisés par les adhérences. */
  readonly placements: Readonly<Record<string, Placement>>
}

/**
 * Dépendances calculées sur des placements donnés (par ID de lot, ID d'initiative pour le lot implicite) : décisions (toutes), dérogations et
 * calcul du domaine. Aucun contrôle d'accès : l'appelant l'a fait. La Roadmap (UX-E12-F03) l'appelle avec les **dates des initiatives et des lots**.
 */
export const dependancesSurPlacements = async (deps: DepsCompositions, initiatives: readonly Initiative[], placements: Readonly<Record<string, Placement>>): Promise<ResultatDependances> => {
  const decisions = await tous(deps.index, 'decision')
  const derogations = decisions.flatMap((d) => d.liens.flatMap((l) => (l.type === 'deroge' && d.typeDecision === 'derogation' ? [{ decision: d.id, statut: d.statut, source: l.cible, dependance: l.dependance }] : [])))
  return calculerDependances(initiatives, {
    aujourdhui: deps.horloge.aujourdhui(), placements,
    decisions: decisions.map((d) => ({ id: d.id, statut: d.statut, titre: d.titre })), derogations,
  })
}

/**
 * Calcul commun des lectures de dépendances et des alertes d'autres écrans : initiatives, décisions (toutes : une cible `adr` masquée par
 * l'extension reste résolue, son titre n'est simplement pas rendu), dérogations et **composition affichée** (`calculerRoadmap`). Aucun
 * contrôle d'accès : l'appelant l'a fait. `selection` simule une autre composition (rien n'est écrit).
 */
export const chargerDependances = async (deps: DepsCompositions, selection?: readonly SelectionPortefeuille[], surcharge?: SurchargePlacements): Promise<Result<DonneesDependances, ErreurCommande>> => {
  const roadmap = await calculerRoadmap(deps, selection === undefined ? {} : { selection })
  if (!roadmap.ok) return roadmap
  const placements: Record<string, Placement> = {}
  for (const vue of roadmap.valeur.vue.portefeuilles) {
    // La planification d'un scénario (même archivé) impose ses propres placements à son portefeuille ; les autres gardent leur choix.
    const retenus = surcharge?.portefeuille === vue.portefeuille ? surcharge.placements : vue.placements
    for (const p of retenus) placements[p.lot] = { debut: p.debut, duree: p.duree }
  }
  const resultat = await dependancesSurPlacements(deps, roadmap.valeur.initiatives, placements)
  const decisions = await tous(deps.index, 'decision')
  const titres = new Map<string, string>([...roadmap.valeur.initiatives.flatMap((i) => [[i.id as string, i.titre] as const, ...i.lots.map((l) => [l.id as string, l.titre] as const)]), ...decisions.map((d) => [d.id as string, d.titre] as const)])
  return ok({ resultat, initiatives: roadmap.valeur.initiatives, titres, placements })
}

/** Une dépendance prête à afficher : le calcul du domaine, plus les libellés (jamais une requête par cellule) et l'écart en jours. */
export type DependanceVue = DependanceCalculee & {
  readonly sourceTitre: string | null
  readonly cibleTitre: string | null
  readonly sourcePortefeuille: string | null
  readonly sourceOrigine: string | null
  /** Écart converti en jours (90 jours par trimestre) : l'indication que reçoit « Proposer un arbitrage ». */
  readonly ecartJours: number | null
}

const vue = (d: DependanceCalculee, donnees: DonneesDependances): DependanceVue => {
  const source = donnees.initiatives.find((i) => i.id === d.sourceInitiative)
  return {
    ...d,
    sourceTitre: donnees.titres.get(d.source) ?? null,
    cibleTitre: donnees.titres.get(d.cible) ?? null,
    sourcePortefeuille: source?.portefeuille ?? null,
    sourceOrigine: source?.origine ?? null,
    ecartJours: d.ecartTrimestres === null || d.ecartTrimestres === 0 ? null : d.ecartTrimestres * JOURS_PAR_TRIMESTRE,
  }
}

export type DependancesNoeud = {
  /** ID du lot, ou de l'initiative (son lot implicite, ou l'initiative entière). */
  readonly noeud: string
  readonly genre: NoeudDependance['genre']
  readonly titre: string
  readonly statut: NoeudDependance['statut']
  readonly dependDe: readonly DependanceVue[]
  readonly requisPar: readonly DependanceVue[]
}

export type DependancesInitiative = {
  readonly initiative: IniId
  /** L'utilisateur peut déclarer, modifier et retirer des dépendances (rôle et état de l'initiative). */
  readonly modifiable: boolean
  /** L'initiative d'abord (ses propres dépendances, et ce qui dépend d'un de ses éléments), puis chaque lot. */
  readonly noeuds: readonly DependancesNoeud[]
  /**
   * Périodes estimées des projets liés (par ID de lot ou d'initiative) qu'aucun scénario ne place : date souhaitée et durées de leur propre
   * initiative, calculées d'un coup côté serveur (jamais une lecture par voisin). Les projets placés par le scénario affiché n'y figurent pas.
   */
  readonly periodesEstimees: Readonly<Record<string, Periode>>
}

const EntreeInitiative = z.strictObject({ id: z.string(), selection: z.array(SelectionPortefeuille).max(100).optional() })

/**
 * « Dépend de » et « requis par » d'une initiative et de chacun de ses lots, avec l'état et l'alerte de chaque dépendance, calculés sur
 * la composition affichée (RG-DEP-01 à RG-DEP-06). Pour l'initiative, « requis par » rassemble ce qui dépend d'un de ses éléments depuis
 * une autre initiative ; pour un lot, ce qui le vise après résolution (une dépendance sur l'initiative vise son dernier lot).
 */
export const lireDependancesInitiative =
  (deps: DepsCompositions) =>
  async (entree: { id: IniId; selection?: readonly SelectionPortefeuille[] | undefined }): Promise<Result<DependancesInitiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireDependancesInitiative', entree.id)
    if (!acces.ok) return acces
    const lu = EntreeInitiative.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const donnees = await chargerDependances(deps, lu.data.selection)
    if (!donnees.ok) return donnees
    const ini = donnees.valeur.initiatives.find((i) => i.id === entree.id)
    if (ini === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    const r = donnees.valeur.resultat
    const siens = noeudsDependances([ini]).map((n) => n.id)
    const noeuds: DependancesNoeud[] = noeudsDependances([ini]).map((n) => ({
      noeud: n.id,
      genre: n.genre,
      titre: n.titre,
      statut: n.statut,
      dependDe: dependDe(r, [n.id]).map((d) => vue(d, donnees.valeur)),
      requisPar: (n.genre === 'initiative' ? requisPar(r, siens).filter((d) => d.sourceInitiative !== ini.id) : requisPar(r, [n.id])).map((d) => vue(d, donnees.valeur)),
    }))
    const periodesEstimees: Record<string, Periode> = {}
    for (const n of noeuds) {
      const voisins = [...n.dependDe.map((d) => ({ cle: d.cibleResolue ?? d.cible, initiative: d.cibleInitiative, periode: d.periodeCible })), ...n.requisPar.map((d) => ({ cle: d.source, initiative: d.sourceInitiative, periode: d.periodeSource }))]
      for (const v of voisins) {
        if (v.periode !== null || v.initiative === null || v.initiative === ini.id || v.cle in periodesEstimees) continue
        const voisine = donnees.valeur.initiatives.find((i) => i.id === v.initiative)
        const p = voisine === undefined ? null : periodeEstimee(voisine, v.cle, deps.horloge.aujourdhui())
        if (p !== null) periodesEstimees[v.cle] = p
      }
    }
    return ok({ initiative: ini.id, modifiable: roleSurObjet(ini, acces.valeur) && ini.statut !== 'cloturee' && ini.statut !== 'abandonnee', noeuds, periodesEstimees })
  }

export type EntreeDependancesNonTenues = {
  portefeuille?: string | undefined
  origine?: string | undefined
  selection?: readonly SelectionPortefeuille[] | undefined
}

export type DependancesNonTenues = {
  /** Alertes non classées, triées par criticité (rouge d'abord), début de la source, puis ID. */
  readonly dependances: readonly DependanceVue[]
  readonly rouges: number
  readonly oranges: number
  /** Alertes classées par une décision de dérogation acceptée : hors du bloc, comptées à part. */
  readonly classees: number
}

const Filtre = z.strictObject({ portefeuille: z.string().max(60).optional(), origine: z.string().max(60).optional(), selection: z.array(SelectionPortefeuille).max(100).optional() })

/**
 * Bloc « dépendances non tenues » du Flash : les dépendances qui portent une alerte, sans celles qu'une dérogation acceptée classe.
 * Filtrable par portefeuille et origine **de la source** (l'initiative qui attend).
 */
export const lireDependancesNonTenues =
  (deps: DepsCompositions) =>
  async (entree: EntreeDependancesNonTenues = {}): Promise<Result<DependancesNonTenues, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireDependancesNonTenues')
    if (!acces.ok) return acces
    const lu = Filtre.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const donnees = await chargerDependances(deps, lu.data.selection)
    if (!donnees.ok) return donnees
    const retenues = dependancesNonTenues(donnees.valeur.resultat)
      .map((d) => vue(d, donnees.valeur))
      .filter((d) => (lu.data.portefeuille === undefined || d.sourcePortefeuille === lu.data.portefeuille) && (lu.data.origine === undefined || d.sourceOrigine === lu.data.origine))
    const ouvertes = retenues.filter((d) => d.classeePar === null)
    return ok({
      dependances: ouvertes,
      rouges: ouvertes.filter((d) => d.alerte?.niveau === 'rouge').length,
      oranges: ouvertes.filter((d) => d.alerte?.niveau === 'orange').length,
      classees: retenues.length - ouvertes.length,
    })
  }


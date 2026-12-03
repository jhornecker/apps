import { appliquerEcartsAuxPlacements, PlacementScenario as SchemaPlacement, ScnId as SchemaScnId, dependancesNonTenues, err, initiativeDeLot, ok, empreintePlacements, type BrouillonRoadmap, type Initiative, type IniId, type PlacementScenario, type Result, type ScnId } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { calculerRoadmap, type DepsCompositions } from '../requetes/compositions.ts'
import { chargerDependances } from '../requetes/dependances.ts'
import { selectionsDuBrouillon } from '../requetes/parametres-brouillon.ts'
import { abandonnerInitiative } from './abandon-initiative.ts'
import { depotBrouillonRoadmap, type DepsBrouillonRoadmap } from './brouillon-roadmap.ts'
import { creerAvecId, enEcriture, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

type Deps = DepsBrouillonRoadmap & DepsCompositions & DepsEcriture

export type PlanValidation = {
  /** Un scénario brouillon « Roadmap X » par portefeuille touché. */
  readonly scenarios: readonly { readonly portefeuille: string; readonly titre: string; readonly placements: readonly PlacementScenario[]; readonly notes: readonly string[] }[]
  /** Initiatives annulées dans le brouillon, encore actives : abandonnées à la validation. */
  readonly abandons: readonly { readonly initiative: IniId; readonly titre: string }[]
  /** Annulées dans le brouillon mais déjà abandonnées ou clôturées : rien à faire. */
  readonly dejaFinales: readonly IniId[]
  readonly dependancesNonTenues: number
  /** La roadmap en vigueur a changé depuis la création du brouillon : avertissement, jamais un blocage. */
  readonly roadmapChangee: boolean
}

const FINALES = ['abandonnee', 'cloturee']

const corpsNotes = (notes: readonly string[], brouillon: BrouillonRoadmap): string =>
  `## Origine\nScénario généré à la validation du brouillon de roadmap « ${brouillon.nom} » (créé par ${brouillon.creePar}) : à retravailler pour en faire la version de base.\n${notes.length === 0 ? '' : `\n## Notes du codir\n${notes.map((n) => `- ${n}`).join('\n')}\n`}`

/** Calcule ce que la validation ferait, sans rien écrire (récapitulatif avant confirmation et base de la validation). */
const planifier = async (deps: Deps, b: BrouillonRoadmap): Promise<Result<PlanValidation, ErreurCommande>> => {
  const sel = await selectionsDuBrouillon(deps, b)
  if (!sel.ok) return sel
  const roadmap = await calculerRoadmap(deps, sel.valeur.courante === undefined ? {} : { selection: sel.valeur.courante })
  if (!roadmap.ok) return roadmap
  const dependances = await chargerDependances(deps, sel.valeur.base)
  if (!dependances.ok) return dependances
  const apres = await chargerDependances(deps, sel.valeur.courante, undefined, b.ecarts)
  if (!apres.ok) return apres
  const initiatives = roadmap.valeur.initiatives
  const touches = new Set<string>()
  for (const e of b.ecarts) {
    const ini = initiatives.find((i) => i.id === e.initiative)
    if (ini?.portefeuille != null) touches.add(ini.portefeuille)
  }
  const idsDe = (portefeuille: string): Set<string> => new Set(initiatives.filter((i) => i.portefeuille === portefeuille).map((i) => i.id as string))
  const scenarios = [...touches].toSorted().map((portefeuille) => {
    const vue = roadmap.valeur.vue.portefeuilles.find((p) => p.portefeuille === portefeuille)
    const vigueur: Record<string, { debut: PlacementScenario['debut']; duree: number }> = {}
    for (const p of vue?.placements ?? []) vigueur[p.lot] = { debut: p.debut, duree: p.duree }
    const nouveaux = appliquerEcartsAuxPlacements(vigueur, b.ecarts)
    const ids = idsDe(portefeuille)
    const placements: PlacementScenario[] = Object.keys(nouveaux).toSorted()
      .filter((lot) => ids.has(initiativeDeLot(lot)))
      .flatMap((lot) => {
        const p = SchemaPlacement.safeParse({ lot, ...nouveaux[lot] })
        return p.success ? [p.data] : []
      })
    const notes = b.postits.filter((p) => p.initiative === null || ids.has(p.initiative)).map((p) => (p.initiative === null ? p.texte : `${p.initiative} : ${p.texte}`))
    return { portefeuille, titre: `Roadmap ${b.nom}`, placements, notes }
  })
  const annulees = b.ecarts.filter((e) => e.annulee).map((e) => e.initiative)
  const abandons: { initiative: IniId; titre: string }[] = []
  const dejaFinales: IniId[] = []
  for (const id of annulees) {
    const i: Initiative | undefined = initiatives.find((x) => x.id === id)
    if (i === undefined) continue
    if (FINALES.includes(i.statut)) dejaFinales.push(id)
    else abandons.push({ initiative: id, titre: i.titre })
  }
  const nonTenues = dependancesNonTenues(apres.valeur.resultat).filter((d) => !annulees.includes(d.sourceInitiative) && !(d.cibleInitiative !== null && annulees.includes(d.cibleInitiative)))
  return ok({ scenarios, abandons, dejaFinales, dependancesNonTenues: nonTenues.length, roadmapChangee: empreintePlacements(dependances.valeur.placements) !== b.empreinteVigueur })
}

/** Récapitulatif avant validation (UX-E02-F05) : N scénarios, M abandons, K dépendances non tenues, avertissement si la roadmap a changé. Architecte. */
export const previsualiserValidationBrouillon =
  (deps: Deps) =>
  async (): Promise<Result<PlanValidation, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserValidationBrouillon')
    if (!acces.ok) return acces
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    const b = await depot.valeur.lire()
    if (b === undefined) return err({ code: 'objet_introuvable', id: 'brouillon-roadmap' })
    return planifier(deps, b)
  }

export type ResultatValidationBrouillon = { readonly scenarios: readonly ScnId[]; readonly abandonnees: readonly IniId[]; readonly plan: PlanValidation }

/**
 * Valide le brouillon (UX-E02-F05) : un scénario brouillon « Roadmap X » par portefeuille touché (placements du brouillon, notes du codir
 * dans le corps), les initiatives annulées passent à `abandonnee` (motif automatique, décision d'arbitrage au registre, sans partenaire),
 * puis le brouillon est archivé (plus de brouillon courant). Contrôles faits avant toute écriture ; si une écriture échoue en route, le
 * brouillon est conservé et les écritures déjà faites sont visibles (scénarios en brouillon, abandons réactivables). Architecte seulement.
 */
export const validerBrouillonRoadmap =
  (deps: Deps) =>
  async (entree: { confirmer: boolean }): Promise<Result<ResultatValidationBrouillon, ErreurCommande>> => {
    const acces = autoriser(deps, 'validerBrouillonRoadmap')
    if (!acces.ok) return acces
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    if (!entree.confirmer) return err(validation('confirmer', 'confirmation_requise'))
    const b = await depot.valeur.lire()
    if (b === undefined) return err({ code: 'objet_introuvable', id: 'brouillon-roadmap' })
    const plan = await planifier(deps, b)
    if (!plan.ok) return plan
    if (plan.valeur.scenarios.length === 0 && plan.valeur.abandons.length === 0) return err(validation('brouillon', 'rien_a_valider'))
    const date = deps.horloge.aujourdhui()
    const scenarios: ScnId[] = []
    const ecrits = await enEcriture(async (): Promise<Result<null, ErreurCommande>> => {
      for (const s of plan.valeur.scenarios) {
        const id = await prochainId(deps.depot, 'scenario')
        const cree = await creerAvecId(deps, id, { id, type: 'scenario', statut: 'brouillon', portefeuille: s.portefeuille, titre: s.titre, placements: s.placements, squads: [], eluPar: null, corps: corpsNotes(s.notes, b), creeLe: date, creePar: acces.valeur.id }, acces.valeur.id)
        if (!cree.ok) return cree
        scenarios.push(SchemaScnId.parse(id))
      }
      return ok(null)
    })
    if (!ecrits.ok) return ecrits
    const abandonnees: IniId[] = []
    for (const a of plan.valeur.abandons) {
      const r = await abandonnerInitiative(deps)({ initiative: a.initiative, motif: `Annulée en codir, roadmap ${b.nom}`, contexte: `Initiative annulée lors du codir (roadmap ${b.nom}), à la validation du brouillon.` })
      if (!r.ok) return r
      abandonnees.push(a.initiative)
    }
    await depot.valeur.supprimer()
    return ok({ scenarios, abandonnees, plan: plan.valeur })
  }

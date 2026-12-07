import {
  adherencesParInitiative, anneeDeDepart, barresDeBande, chevauchements, CodeParametre, CmpId, Priorite, correspondances, err, fenetreDe, insightsCorrespondances, insightsRoadmap, JOURS_PAR_TRIMESTRE,
  losangesDePorte, resteADecouper, MATURITES_CHIFFRAGE, maturiteChiffrage, matriceFlux, moisDansFenetre, niveauxNonTenus, noeudsRoadmap, ok, SelectionPortefeuille,
  type Correspondance, type Fenetre, type Initiative, type InfoInitiative, type Insight, type MatriceFlux, type MaturiteChiffrage, type NiveauAlerte, type NoeudRoadmap, type PlacementLot,
  type Result, type SelectionPortefeuille as Selection, type Trimestre, type VuePortefeuille,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { chargerAdherences } from './adherences.ts'
import { calculerRoadmap, type ChoixPortefeuille, type DepsCompositions, type VueRoadmap } from './compositions.ts'

/** Un losange de porte posé sur une barre : plein si la porte est franchie, vide si elle est prévue. */
export type LosangeRoadmap = {
  readonly porte: 'a' | 'b'
  readonly etat: 'franchie' | 'prevue'
  readonly date: string
  /** Position en mois depuis janvier de l'année de départ (0 à 24) ; `null` : hors de la fenêtre, non dessiné. */
  readonly mois: number | null
}

/** Une barre de la roadmap : une initiative dans la bande de son portefeuille. */
export type BarreRoadmap = {
  readonly initiative: string
  readonly titre: string
  readonly origine: string | null
  readonly maturite: MaturiteChiffrage
  /** Priorité et rang en vigueur (L4-E05) : pastille P1, P2 ou P3 après le titre. */
  readonly priorite: Priorite
  readonly rang: number | null
  readonly debut: Trimestre
  readonly duree: number
  readonly fin: Trimestre
  /** Reste à découper de l'initiative (trimestres) : affiché à la suite de la barre, en pointillé. Lecture seule. */
  readonly reste: number
  /** Ligne de la vue simplifiée dans la bande (à partir de 0) ; -1 : hors fenêtre. */
  readonly ligne: number
  /** Ligne de la vue dépendances (compacte : seules les initiatives visibles sont rangées) ; -1 : masquée ou hors fenêtre. */
  readonly ligneMetro: number
  readonly horsFenetre: boolean
  /** Date souhaitée non arbitrée : barre en pointillé. */
  readonly pointille: boolean
  /** Badge ⛓ : cette initiative attend un autre portefeuille qui ne la tient pas (niveau de la pire correspondance non tenue). */
  readonly nonTenu: NiveauAlerte | null
  /** Badge ⚠ : adhérence avec une initiative placée dont la période se chevauche (nombre de paires). */
  readonly adherences: number
  /** Visible dans le plan de métro : porte au moins une correspondance ou une adhérence en chevauchement. */
  readonly enRelation: boolean
  readonly losanges: readonly LosangeRoadmap[]
}

export type BandeRoadmap = {
  readonly portefeuille: string
  readonly source: VuePortefeuille['source']
  readonly elu: VuePortefeuille['elu']
  readonly alerte: VuePortefeuille['alerte']
  readonly lignes: number
  readonly lignesMetro: number
  readonly barres: readonly BarreRoadmap[]
  readonly horsFenetre: number
}

export type CorrespondanceVue = Correspondance & {
  readonly fournitTitre: string
  readonly attendTitre: string
  /** Écart en jours (90 par trimestre) : l'indication que reçoit « Proposer un arbitrage ». */
  readonly ecartJours: number | null
}

export type VueRoadmapAgregee = {
  readonly etat: VueRoadmap['etat']
  readonly raisons: VueRoadmap['raisons']
  readonly composition: VueRoadmap['composition']
  readonly choix: readonly ChoixPortefeuille[]
  /** Ce que chaque portefeuille affiche : la sélection à rejouer (figer un cliché, exporter). */
  readonly selection: readonly Selection[]
  readonly fenetre: Fenetre & { readonly annees: readonly number[] }
  readonly filtres: { readonly origine: string | null; readonly maturite: MaturiteChiffrage | null; readonly priorite: Priorite | null }
  readonly bandes: readonly BandeRoadmap[]
  /** Initiatives affichées / initiatives placées de la roadmap (les filtres n'agissent que sur les barres). */
  readonly affichees: number
  readonly total: number
  /** Initiatives du plan de métro sans correspondance ni adhérence : masquées par défaut. */
  readonly masquees: number
  readonly insights: { readonly simplifiee: { readonly bandeau: readonly Insight[]; readonly lecture: readonly Insight[] }; readonly dependances: { readonly bandeau: readonly Insight[]; readonly lecture: readonly Insight[] } }
  readonly correspondances: readonly CorrespondanceVue[]
  readonly noeuds: readonly NoeudRoadmap[]
  readonly flux: MatriceFlux
}

const Entree = z.strictObject({
  selection: z.array(SelectionPortefeuille).max(100).optional(),
  composition: CmpId.optional(),
  annee: z.number().int().min(2000).max(2100).optional(),
  origine: CodeParametre.optional(),
  maturite: z.enum(MATURITES_CHIFFRAGE).optional(),
  priorite: Priorite.optional(),
})
export type EntreeRoadmapVues = z.input<typeof Entree>

const placementsDe = (v: VuePortefeuille): readonly PlacementLot[] => v.placements.map((p) => ({ lot: p.lot, debut: p.debut, duree: p.duree }))

/**
 * Lecture de la roadmap agrégée (L4-E09-F01 et F02) : la composition par défaut, une sélection simulée ou une composition enregistrée
 * (`calculerRoadmap`, L4-E08 : l'état est **calculé**, jamais saisi), une bande par portefeuille (barres d'initiative rangées sur le moins
 * de lignes possible, pointillé des dates souhaitées, badges ⛓ et ⚠, losanges de porte, maturité du chiffrage) et, pour la vue dépendances,
 * les correspondances entre portefeuilles (RG-DEP-06), leur matrice et les nœuds. Dépendances et adhérences sont évaluées **sur la
 * composition affichée** : la roadmap et le Flash disent la même chose. Tout est calculé par du code ; rien n'est écrit ni bloqué.
 * `calculerVuesRoadmap` : le calcul seul, **sans contrôle d'accès** (l'appelant l'a fait : `lireRoadmapVues`, `exporterRoadmap`).
 */
export const calculerVuesRoadmap = async (deps: DepsCompositions, entree: EntreeRoadmapVues = {}): Promise<Result<VueRoadmapAgregee, ErreurCommande>> => {
  const lu = Entree.safeParse(entree)
  if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
  const { annee: anneeDemandee, origine, maturite, priorite } = lu.data

  const roadmap = await calculerRoadmap(deps, { selection: lu.data.selection, composition: lu.data.composition })
  if (!roadmap.ok) return roadmap
  const vue = roadmap.valeur.vue
  // Ce que chaque portefeuille affiche : la même composition sert aux dépendances et aux adhérences.
  const selection: Selection[] = vue.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, choix: p.source.type === 'scenario' ? p.source.id : p.source.type }))
  const donnees = await chargerAdherences(deps, { selection })
  if (!donnees.ok) return donnees
  const { initiatives, adherences, dependances } = donnees.valeur

  const parIni = new Map<string, Initiative>(initiatives.map((i) => [i.id as string, i]))
  const infos = new Map<string, InfoInitiative>(initiatives.map((i) => [i.id as string, { titre: i.titre, portefeuille: i.portefeuille ?? null, origine: i.origine ?? null }]))

  // Toute la roadmap (avant filtre) : le verdict ne dépend pas des filtres.
  const debutsTous = vue.portefeuilles.flatMap((p) => placementsDe(p).map((x) => x.debut))
  const annee = anneeDemandee ?? anneeDeDepart(debutsTous, deps.horloge.aujourdhui())
  const fenetre = fenetreDe(annee)
  const brutes = vue.portefeuilles.map((p) => ({ p, ...barresDeBande(placementsDe(p), fenetre) }))
  const toutes = brutes.flatMap((b) => b.barres.filter((x) => parIni.has(x.initiative)).map((x) => ({ ...x, portefeuille: b.p.portefeuille })))

  const cs = correspondances(dependances.resultat.dependances, infos)
  const niveaux = niveauxNonTenus(cs)
  const paires = adherences
    .filter((r) => r.etat !== 'qualifiee' || r.qualification === 'conflit' || r.qualification === 'doublon')
    .map((r) => ({ a: r.a, b: r.b, elements: r.signaux[0]?.elements ?? [] }))
  const chevauches = chevauchements(paires, toutes.map((b) => ({ cle: b.initiative, debut: b.debut, duree: b.duree })))
  const adh = adherencesParInitiative(chevauches)
  const enCorrespondance = new Set(cs.flatMap((c) => [c.attend, c.fournit]))
  const enRelation = (id: string): boolean => enCorrespondance.has(id) || (adh.get(id) ?? 0) > 0

  // Filtres (origine, maturité) : n'agissent que sur les barres affichées.
  const retenue = (id: string): boolean => {
    const i = parIni.get(id)
    if (i === undefined) return false
    return (origine === undefined || (i.origine ?? null) === origine) && (maturite === undefined || maturiteChiffrage(i) === maturite) && (priorite === undefined || i.priorite === priorite)
  }
  const bandes: BandeRoadmap[] = vue.portefeuilles.map((p) => {
    const placements = placementsDe(p).filter((x) => retenue(x.lot.replace(/-L\d+$/, '')))
    const { barres, lignes } = barresDeBande(placements, fenetre)
    const metro = barresDeBande(placements.filter((x) => enRelation(x.lot.replace(/-L\d+$/, ''))), fenetre)
    const ligneMetro = new Map(metro.barres.map((b) => [b.initiative, b.ligne]))
    return {
      portefeuille: p.portefeuille, source: p.source, elu: p.elu, alerte: p.alerte, lignes, lignesMetro: metro.lignes,
      horsFenetre: barres.filter((b) => b.horsFenetre).length,
      barres: barres.flatMap((b): BarreRoadmap[] => {
        const i = parIni.get(b.initiative)
        if (i === undefined) return []
        return [{
          initiative: b.initiative, titre: i.titre, origine: i.origine ?? null, maturite: maturiteChiffrage(i), priorite: i.priorite, rang: i.rang,
          debut: b.debut, duree: b.duree, fin: b.fin, reste: resteADecouper(i.dureeTrimestres, i.lots), ligne: b.ligne, ligneMetro: ligneMetro.get(b.initiative) ?? -1, horsFenetre: b.horsFenetre,
          pointille: p.source.type === 'souhaite', nonTenu: niveaux.get(b.initiative) ?? null, adherences: adh.get(b.initiative) ?? 0, enRelation: enRelation(b.initiative),
          losanges: losangesDePorte(i).map((l) => ({ ...l, mois: moisDansFenetre(l.date, fenetre) })),
        }]
      }),
    }
  })
  const affichees = bandes.flatMap((b) => b.barres)
  const visiblesMetro = affichees.filter((b) => !b.horsFenetre)

  const flux = matriceFlux(cs, vue.portefeuilles.map((p) => p.portefeuille))
  const noeuds = noeudsRoadmap(cs, adh)
  // UX-E12-F01 : un portefeuille est « arbitré » quand il affiche les dates de ses initiatives et qu'aucune n'est à dater ; sinon (dates souhaitées, ou une initiative à dater), il ne l'est pas.
  const aDater = new Set(vue.raisons.nonArbitres)
  const nonArbitres = vue.portefeuilles.filter((p) => p.source.type === 'souhaite' || (p.source.type === 'initiatives' && aDater.has(p.portefeuille))).map((p) => p.portefeuille)
  const arbitres = vue.portefeuilles.filter((p) => p.source.type === 'initiatives' && p.placements.length > 0 && !aDater.has(p.portefeuille)).map((p) => p.portefeuille)
  const simplifiee = insightsRoadmap({
    fenetre, portefeuilles: vue.portefeuilles.length, barres: toutes.map((b) => ({ initiative: b.initiative, debut: b.debut, portefeuille: b.portefeuille, priorite: parIni.get(b.initiative)?.priorite })),
    correspondances: cs, infos, nonArbitres, arbitres, adherences: adh,
  })
  const annees = [...new Set([annee - 1, annee, annee + 1, annee + 2, ...debutsTous.map((d) => Number(d.slice(0, 4)))])].sort((a, b) => a - b)
  return ok({
    etat: vue.etat, raisons: vue.raisons, composition: vue.composition, choix: vue.choix, selection,
    fenetre: { ...fenetre, annees }, filtres: { origine: origine ?? null, maturite: maturite ?? null, priorite: priorite ?? null },
    bandes, affichees: affichees.length, total: toutes.length,
    masquees: visiblesMetro.filter((b) => !b.enRelation).length,
    insights: { simplifiee, dependances: insightsCorrespondances(cs, noeuds, flux, infos) },
    correspondances: cs.map((c) => ({
      ...c, fournitTitre: infos.get(c.fournit)?.titre ?? '', attendTitre: infos.get(c.attend)?.titre ?? '',
      ecartJours: c.ecartTrimestres === null || c.ecartTrimestres === 0 ? null : c.ecartTrimestres * JOURS_PAR_TRIMESTRE,
    })),
    noeuds, flux,
  })
}

export const lireRoadmapVues =
  (deps: DepsCompositions) =>
  async (entree: EntreeRoadmapVues = {}): Promise<Result<VueRoadmapAgregee, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireRoadmapVues')
    if (!acces.ok) return acces
    return calculerVuesRoadmap(deps, entree)
  }

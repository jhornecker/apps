import {
  anneeDeDepart, bandeauSquads, calculerTransverse, CmpId, err, fenetreDe, insightsSquads, lectureCapacitaire, ok, repartirParSquad, resumeCapacitaire, ScnId, SelectionPortefeuille,
  type BandeCapacitaire, type InsightCapacite, type Placement, type RepartitionSquads, type ResumeCapacitaire, type Result, type Trimestre, type VueCapacite, type VueTransverse,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerCapacite } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import { contexteCapacite, type ContexteCapacite, type ScenarioCapacite } from './capacite-contexte.ts'
import { calculerRoadmap, type DepsCompositions } from './compositions.ts'
import { lirePlanification } from './planification.ts'
import { initiativesTransverses } from './transverse.ts'

// Vues capacitaires reportées de L4-E04-F03 (planification, une ligne par squad) et L4-E09-F03 (roadmap, courbe par portefeuille) : lectures
// **calculées par le code** à partir du moteur de L5-E01 (`contexteCapacite` = `calculerCapacite`, `calculerTransverse`), jamais par l'IA.
// Extension Capacité inactive : `extension_inactive`, aucune trace. Rien n'est écrit ni bloqué.

// --- Planification : une ligne par squad (L4-E04-F03) ---

export type VueCapacitaireSquads = {
  readonly scenario: { readonly id: string; readonly titre: string; readonly statut: string; readonly portefeuille: string }
  readonly annee: number
  readonly trimestres: readonly Trimestre[]
  /** Pire état du verdict agrégé du moteur sur la fenêtre (le même que l'écran de capacité). */
  readonly verdict: VueCapacite['verdict']
  readonly repartition: RepartitionSquads
  /** Origine de chaque lot porté (couleur du bloc), titres déjà connus : jamais une requête par bloc. */
  readonly origines: Readonly<Record<string, string | null>>
  readonly insights: readonly InsightCapacite[]
  /** Bandeau : verdict du moteur, propositions nommées et coût projeté (phrases composées par l'écran). */
  readonly bandeau: readonly InsightCapacite[]
  /** Enveloppe de squads du portefeuille. */
  readonly enveloppe: number | null
}

const EntreeSquads = z.strictObject({ scenario: ScnId, annee: z.number().int().min(2000).max(2100).optional() })

/**
 * Vue capacitaire de la planification : quelle squad porte quel lot, son occupation, les relais entre squads (dépendances de lots portés par deux
 * squads) et la ligne « hors capacité ». `repartirParSquad` est pur et consomme les entrées du moteur ; le verdict agrégé reste celui de `calculerCapacite`.
 */
export const lireCapacitaireSquads =
  (deps: DepsCompositions & { horloge: { aujourdhui(): string } }) =>
  async (entree: { scenario: string; annee?: number | undefined }): Promise<Result<VueCapacitaireSquads, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireCapacitaireSquads', typeof entree.scenario === 'string' ? entree.scenario : undefined)
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const lu = EntreeSquads.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const scenario = await deps.index.lire(lu.data.scenario)
    if (scenario?.type !== 'scenario') return err({ code: 'objet_introuvable', id: lu.data.scenario })
    const c = await contexteCapacite(deps, scenario, { annee: lu.data.annee })
    if (!c.ok) return c
    // Dépendances entre lots du scénario et origines : celles de la planification (même calcul, même composition).
    const planification = await lirePlanification(deps)({ scenario: scenario.id, annee: c.valeur.annee })
    if (!planification.ok) return planification
    const x = c.valeur
    const repartition = repartirParSquad({
      trimestres: x.trimestres, parametres: x.parametrage.parametresCaf, gabarits: x.portefeuille?.gabarits ?? [], enveloppe: x.portefeuille?.enveloppeSquads ?? null,
      squads: x.squads, prets: x.prets, lots: x.lots, placements: x.placements, scenarioElu: scenario.statut === 'elu',
      liens: planification.valeur.dependances.liens.map((l) => ({ source: l.source, cible: l.cible })),
    })
    return ok({
      scenario: { id: scenario.id, titre: scenario.titre, statut: scenario.statut, portefeuille: scenario.portefeuille },
      annee: x.annee, trimestres: x.trimestres, verdict: x.vue.verdict, repartition,
      origines: Object.fromEntries(planification.valeur.lots.map((l) => [l.cle, l.origine])),
      insights: insightsSquads(repartition), bandeau: bandeauSquads(x.vue, repartition), enveloppe: x.portefeuille?.enveloppeSquads ?? null,
    })
  }

// --- Roadmap : une bande de capacité par portefeuille (L4-E09-F03) ---

export type BandeCapaciteRoadmap = {
  readonly portefeuille: string
  readonly source: { readonly type: 'scenario'; readonly id: string; readonly statut: string; readonly titre: string } | { readonly type: 'souhaite' | 'initiatives' }
  readonly vue: VueCapacite
  readonly insights: readonly InsightCapacite[]
}
export type VueCapacitaireRoadmap = {
  readonly etat: 'officielle' | 'simulee' | 'non_arbitree'
  readonly fenetre: { readonly annee: number; readonly trimestres: readonly Trimestre[] }
  readonly resume: ResumeCapacitaire
  readonly bandes: readonly BandeCapaciteRoadmap[]
  /** Équipes transverses : le besoin des portefeuilles de la composition **additionné** (les équipes sont communes), tension au trimestre. */
  readonly transverse: VueTransverse & { readonly titres: Readonly<Record<string, string>> }
}

const EntreeRoadmap = z.strictObject({
  selection: z.array(SelectionPortefeuille).max(100).optional(),
  composition: CmpId.optional(),
  annee: z.number().int().min(2000).max(2100).optional(),
})
export type EntreeCapacitaireRoadmap = z.input<typeof EntreeRoadmap>

/**
 * Vue capacitaire de la roadmap : pour chaque portefeuille de la **composition affichée** (la même que la roadmap), le calcul de capacité de son
 * scénario (élu, simulé ou, sans élu, les dates souhaitées : besoin estimé, squads « proposées », RG-CAP-04), la lecture calculée, le résumé
 * (squads, squads-années, coût) et la bande « Ressources transverses ». Même fenêtre que la roadmap (`anneeDeDepart` de toute la composition).
 */
export const lireCapacitaireRoadmap =
  (deps: DepsCompositions & { horloge: { aujourdhui(): string } }) =>
  async (entree: EntreeCapacitaireRoadmap = {}): Promise<Result<VueCapacitaireRoadmap, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireCapacitaireRoadmap')
    if (!acces.ok) return acces
    return calculerCapacitaireRoadmap(deps, entree)
  }

/** Le calcul seul de `lireCapacitaireRoadmap`, **sans contrôle d'accès** (l'appelant l'a fait : la lecture, l'export pptx) ; l'extension reste exigée. */
export const calculerCapacitaireRoadmap = async (deps: DepsCompositions & { horloge: { aujourdhui(): string } }, entree: EntreeCapacitaireRoadmap = {}): Promise<Result<VueCapacitaireRoadmap, ErreurCommande>> => {
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const lu = EntreeRoadmap.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const roadmap = await calculerRoadmap(deps, { selection: lu.data.selection, composition: lu.data.composition })
    if (!roadmap.ok) return roadmap
    const vue = roadmap.valeur.vue
    const annee = lu.data.annee ?? anneeDeDepart(vue.portefeuilles.flatMap((p) => p.placements.map((x) => x.debut)), deps.horloge.aujourdhui())
    const fenetre = fenetreDe(annee)
    const scenarios = await tous(deps.index, 'scenario')

    const bandes: BandeCapaciteRoadmap[] = []
    const contextes: ContexteCapacite[] = []
    for (const p of vue.portefeuilles) {
      const idSource = p.source.type === 'scenario' ? p.source.id : null
      const reel = idSource === null ? undefined : scenarios.find((s) => s.id === idSource)
      const pseudo: ScenarioCapacite = reel ?? { portefeuille: p.portefeuille, placements: [...p.placements], squads: [], statut: 'brouillon' }
      const c = await contexteCapacite(deps, pseudo, { annee })
      if (!c.ok) return c
      contextes.push(c.valeur)
      const source: BandeCapaciteRoadmap['source'] = p.source.type === 'scenario' ? { type: 'scenario', id: p.source.id, statut: p.source.statut, titre: p.source.titre } : { type: p.source.type }
      const brute: BandeCapacitaire = { portefeuille: p.portefeuille, source: p.source.type, elu: pseudo.statut === 'elu', vue: c.valeur.vue }
      bandes.push({ portefeuille: p.portefeuille, source, vue: c.valeur.vue, insights: lectureCapacitaire(brute) })
    }
    const resume = resumeCapacitaire(bandes.map((b) => ({ portefeuille: b.portefeuille, source: b.source.type, elu: b.source.type === 'scenario' && b.source.statut === 'elu', vue: b.vue })))

    const parametrage = contextes[0]?.parametrage
    const codes = new Set(vue.portefeuilles.map((p) => p.portefeuille))
    const initiatives = (await tous(deps.index, 'initiative')).filter((i) => i.portefeuille !== null && codes.has(i.portefeuille)).toSorted((a, b) => (a.id < b.id ? -1 : 1))
    const lots = contextes.flatMap((x) => x.lots)
    const placements: Record<string, Placement> = Object.assign({}, ...contextes.map((x) => x.placements))
    const transverse = calculerTransverse({ trimestres: fenetre.trimestres, equipes: parametrage?.equipesTransverses ?? [], initiatives: initiativesTransverses(initiatives, lots, placements) })

    return ok({
      etat: vue.etat, fenetre: { annee, trimestres: fenetre.trimestres },
      resume, bandes, transverse: { ...transverse, titres: Object.fromEntries(initiatives.map((i) => [i.id, i.titre])) },
    })
  }

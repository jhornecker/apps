import {
  CampagneId, campagneDe, enteteBande, estRetenueDans, estRetenueSurExercice, lectureBudget, lectureCapacite, lireCampagneId, naturePeriode, ordreBlocsCampagne, perimetreRoadmap, tableauTrimestres,
  trimestresPeriode, type CampagneRoadmap, type Exercice, type PerimetreLissage,
  bandesRoadmap, barresCapacite, budgetParTrimestre, datees, legendeBudget, legendeCampagne, contexteMontants, dependancesCampagneNonTenues, err, ExerciceId, ligneHorizon, ok,
  poolsTransverses, repereTrimestre, TRIMESTRES_HORIZON, sansCompensation, seriesCharge, trimestresDeLHorizon,
  type LigneHorizon, type Result, type RoadmapBudget, type RoadmapCampagne, type RoadmapCapacitaire,
} from '@cadre/domaine'
import { z } from 'zod'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget, exigerCapacite } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { chargerCampagne, type CampagneChargee, type DepsCampagne } from './campagne.ts'
import { gestesDeLigne } from './grille-arbitrage.ts'
import { chargerPeriode } from './synthese-campagnes.ts'

// Roadmap pendant la campagne (UX-E04-F09, F18) : trois lectures, une par vue (V9-3). Chacune rend aussi le contenu de ses infobulles (contributeurs par barre) ; le front ne somme rien.
// Les règles sont dans le domaine (RG-ROA-01 à 15) ; la requête assemble, applique les gardes et la visibilité (contributeurs : initiatives visibles seulement).

export type DepsRoadmap = DepsCampagne

const Entree = z.strictObject({ exercice: ExerciceId, campagne: CampagneId.optional() })
export type EntreeRoadmapCampagne = { exercice: string; campagne?: string | undefined }

/** UX-E04-F18 (V18-1, V18-2) : la campagne choisie, de cet exercice et ouverte (ou clôturée) ; `null` sans campagne demandée. */
export const campagneDemandee = (exercice: Exercice, id: CampagneId | undefined): Result<CampagneRoadmap | null, ErreurCommande> => {
  if (id === undefined) return ok(null)
  const { exercice: ex, periode } = lireCampagneId(id)
  if (ex !== exercice.id) return err(validation('campagne', 'campagne_hors_exercice'))
  const c = campagneDe(exercice, periode)
  if (c === undefined) return err({ code: 'objet_introuvable', id })
  return ok({ campagne: id, nature: naturePeriode(periode), trimestres: trimestresPeriode(exercice, periode), portefeuilles: [...c.portefeuilles] })
}

/** V18-3 : les retenues de l'exercice et le périmètre de la vue (frise ou charge). */
export const perimetre = (charge: Chargee, campagne: CampagneRoadmap | null) => {
  const retenues = new Set([...charge.initiatives.values()].filter((i) => estRetenueSurExercice(i, charge.exercice.id)).map((i) => i.id as string))
  return { retenues, ...perimetreRoadmap(charge.lignesHorizon, retenues, campagne?.nature ?? null) }
}

/**
 * UX-E04-F18 (Q3, audit L11 M3) : périmètre du lissage d'une campagne. Période : ses portefeuilles et ses seules retenues ; annuelle : tout l'exercice ; sans campagne : tout.
 */
export const perimetreLissage = (charge: Chargee, campagne: CampagneRoadmap | null): PerimetreLissage =>
  campagne === null || campagne.nature === 'annuelle'
    ? { portefeuilles: null, initiatives: null }
    : { portefeuilles: campagne.portefeuilles, initiatives: new Set([...charge.initiatives.values()].filter((i) => estRetenueDans(i, campagne.campagne)).map((i) => i.id as string)) }

export type Chargee = CampagneChargee & { readonly lignesHorizon: readonly LigneHorizon[]; readonly codes: readonly string[]; readonly horizon: readonly string[] }

/** La campagne et ses huit trimestres par initiative (RG-ROA-01), calculés par le domaine. */
export const chargerRoadmap = async (deps: DepsRoadmap, id: string): Promise<Result<Chargee, ErreurCommande>> => {
  const charge = await chargerCampagne(deps, id)
  if (!charge.ok) return charge
  const { exercice, lignes, initiatives } = charge.valeur
  const lignesHorizon = lignes.flatMap((l) => {
    const i = initiatives.get(l.initiative)
    return i === undefined ? [] : [ligneHorizon(l, i, contexteMontants(exercice, l.portefeuille, i.equipe))]
  })
  const premier = charge.valeur.campagne.trimestres[0] ?? '0000-T1'
  return ok({ ...charge.valeur, lignesHorizon, codes: exercice.portefeuilles.map((p) => p.portefeuille), horizon: trimestresDeLHorizon(premier) })
}

/** Frise (RG-ROA-02 à 04) : une bande par portefeuille, des blocs sur huit trimestres, avec ce que montre l'infobulle et ce qui est déplaçable. */
export const lireRoadmapCampagne =
  (deps: DepsRoadmap) =>
  async (entree: EntreeRoadmapCampagne): Promise<Result<RoadmapCampagne, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireRoadmapCampagne', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'exercice', 'valeur_invalide'))
    const charge = await chargerRoadmap(deps, lu.data.exercice)
    if (!charge.ok) return charge
    const { exercice, initiatives, cibles, codes, horizon } = charge.valeur
    const campagne = campagneDemandee(exercice, lu.data.campagne)
    if (!campagne.ok) return campagne
    const c = campagne.valeur
    const { retenues, frise } = perimetre(charge.valeur, c)
    const ouvert = exercice.statut !== 'clos'
    const toutes = bandesRoadmap(frise, codes, horizon, (l) => {
      const i = initiatives.get(l.initiative)
      return {
        empreinte: i === undefined ? '' : empreinteObjet(i),
        annotation: i?.annotationArbitrage ?? null,
        deplacable: i !== undefined && gestesDeLigne(l.montants, i, acces.valeur, ouvert).planification,
        dependancesNonTenues: dependancesCampagneNonTenues(l, cibles),
        retenue: retenues.has(l.initiative),
      }
    }, c === null ? undefined : ordreBlocsCampagne)
    // V18-4 : une période ne montre que ses portefeuilles ; avec une campagne, chaque bande de portefeuille a son en-tête de pilotage.
    const periode = c === null ? null : chargerPeriode(charge.valeur)
    const bandes = toutes
      .filter((b) => c?.nature !== 'periode' || (b.portefeuille !== null && c.portefeuilles.includes(b.portefeuille)))
      .map((b) => (periode === null || b.portefeuille === null ? b : { ...b, entete: enteteBande(periode.cadre, periode.lignes, b.portefeuille, b.blocs.length) }))
    return ok({ exercice: exercice.id, trimestres: [...horizon], bandes, campagne: c } as RoadmapCampagne)
  }

/** Budget par trimestre (RG-ROA-05, UX-E04-F18) : barres empilées face au repère de chaque trimestre, tableau portefeuille × trimestre, lecture sous le graphe. */
export const lireRoadmapBudget =
  (deps: DepsRoadmap) =>
  async (entree: EntreeRoadmapCampagne): Promise<Result<RoadmapBudget, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireRoadmapBudget', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'exercice', 'id_invalide'))
    const charge = await chargerRoadmap(deps, lu.data.exercice)
    if (!charge.ok) return charge
    const { exercice, codes, horizon } = charge.valeur
    const choisie = campagneDemandee(exercice, lu.data.campagne)
    if (!choisie.ok) return choisie
    // V18-3, V18-5 : périmètre de la campagne ; dans l'annuelle, les projetées forment un segment clair.
    const lignesHorizon = perimetre(charge.valeur, choisie.valeur).charge
    // UX-E04-F13 (Q3, V13-10) : repère par trimestre de l'exercice (base du trimestre + reliquats), nul au-delà ; c'est aussi la référence de l'infobulle.
    const periode = chargerPeriode(charge.valeur)
    const reperes = Array.from({ length: TRIMESTRES_HORIZON }, (_, k) => {
      const v = k < 4 ? repereTrimestre(periode.cadre, periode.lignes, k + 1) : null
      return v === null ? null : Math.round(v)
    })
    const serie = budgetParTrimestre(lignesHorizon, codes, horizon, reperes, choisie.valeur?.nature === 'annuelle')
    return ok({
      exercice: exercice.id, trimestres: serie, reperes, legende: legendeBudget(lignesHorizon, codes),
      campagne: choisie.valeur, tableauTrimestres: tableauTrimestres(periode.cadre, periode.lignes), lecture: lectureBudget(serie, lignesHorizon, exercice.annee + 1),
    })
  }

/**
 * Charge interne en ETP face à la capacité (RG-ROA-11 à 15). Exige l'extension Capacité (V9-1) : sans elle, aucun ETP n'est servi (A5-4). Un seul modèle de charge :
 * ceux du budget, jamais les squads de L5-E01. `droits.lisser` : rôle de l'architecte et exercice ouvert.
 */
export const lireRoadmapCapacitaire =
  (deps: DepsRoadmap) =>
  async (entree: EntreeRoadmapCampagne): Promise<Result<RoadmapCapacitaire, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireRoadmapCapacitaire', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const capacite = exigerCapacite(deps)
    if (!capacite.ok) return capacite
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'exercice', 'valeur_invalide'))
    const charge = await chargerRoadmap(deps, lu.data.exercice)
    if (!charge.ok) return charge
    const { exercice, codes, horizon, capacites } = charge.valeur
    const choisie = campagneDemandee(exercice, lu.data.campagne)
    if (!choisie.ok) return choisie
    const lignesHorizon = perimetre(charge.valeur, choisie.valeur).charge
    // UX-E04-F18 (Q2, audit L11 M2) : dans l'annuelle, les projetées sont à part (segment clair, `projete` de chaque série).
    const annuelle = choisie.valeur?.nature === 'annuelle'
    // Capacité de chaque trimestre : celle des équipes du Paramétrage (LLD exercice-budgetaire § 2.2).
    const { series, total } = seriesCharge(lignesHorizon, exercice, codes, horizon, annuelle, capacites)
    const dates = datees(lignesHorizon)
    const pools = poolsTransverses(lignesHorizon, exercice)
    return ok({
      exercice: exercice.id, series, barres: barresCapacite(dates, codes, horizon, total.trimestres.map((q) => q.capaciteEtp), pools, annuelle), legende: legendeCampagne(dates, codes), total,
      sansCompensation: sansCompensation(series), transverses: pools, plafondMonteePct: exercice.plafondMonteeChargePct,
      droits: { lisser: exercice.statut !== 'clos' && acces.valeur.roles.some((role) => PERMISSIONS.proposerLissageCampagne.includes(role)) },
      campagne: choisie.valeur, lecture: lectureCapacite(total, exercice.annee + 1),
    })
  }

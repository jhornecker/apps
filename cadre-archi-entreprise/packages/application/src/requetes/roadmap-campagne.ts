import {
  agregatsCapexOpex, bandesRoadmap, barresCapacite, budgetParTrimestre, budgetProjets, datees, legendeBudget, legendeCampagne, contexteMontants, dependancesCampagneNonTenues, engagesSurSuivant, err, ExerciceId, indicateursBudget, ligneHorizon, lignesEnveloppes, ok,
  poolsTransverses, repereBudget, repereTrimestre, TRIMESTRES_HORIZON, runBasculant, sansCompensation, seriesCharge, tableauBudget, trimestresDeLHorizon, CodeParametre,
  type LigneHorizon, type Result, type RoadmapBudget, type RoadmapCampagne, type RoadmapCapacitaire,
} from '@cadre/domaine'
import { z } from 'zod'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget, exigerCapacite } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { chargerCampagne, sortieCampagne, type CampagneChargee, type DepsCampagne } from './campagne.ts'
import { gestesDeLigne } from './grille-arbitrage.ts'
import { sortieAgregats } from './budget-initiative.ts'
import { chargerPeriode } from './synthese-campagnes.ts'

// Roadmap pendant la campagne (UX-E04-F09) : trois lectures, une par vue (V9-3). Chacune rend aussi le contenu de ses infobulles (contributeurs par barre) ; le front ne somme rien.
// Les règles sont dans le domaine (RG-ROA-01 à 15) ; la requête assemble, applique les gardes et la visibilité (contributeurs : initiatives visibles seulement).

export type DepsRoadmap = DepsCampagne

const Entree = z.strictObject({ exercice: ExerciceId, portefeuille: CodeParametre.optional() })
const EntreeBudget = z.strictObject({ exercice: ExerciceId })
export type EntreeRoadmapCampagne = { exercice: string; portefeuille?: string | undefined }

type Chargee = CampagneChargee & { readonly lignesHorizon: readonly LigneHorizon[]; readonly codes: readonly string[]; readonly horizon: readonly string[] }

/** La campagne et ses huit trimestres par initiative (RG-ROA-01), calculés par le domaine. */
export const chargerRoadmap = async (deps: DepsRoadmap, id: string): Promise<Result<Chargee, ErreurCommande>> => {
  const charge = await chargerCampagne(deps, id)
  if (!charge.ok) return charge
  const { exercice, lignes, initiatives } = charge.valeur
  const lignesHorizon = lignes.flatMap((l) => {
    const i = initiatives.get(l.initiative)
    return i === undefined ? [] : [ligneHorizon(l, i, contexteMontants(exercice, l.portefeuille))]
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
    const { exercice, initiatives, cibles, lignesHorizon, codes, horizon } = charge.valeur
    const portefeuille = lu.data.portefeuille ?? null
    if (portefeuille !== null && !codes.includes(portefeuille)) return err(validation('portefeuille', 'portefeuille_inconnu'))
    const ouvert = exercice.statut !== 'clos'
    const bandes = bandesRoadmap(lignesHorizon, codes, horizon, (l) => {
      const i = initiatives.get(l.initiative)
      return {
        empreinte: i === undefined ? '' : empreinteObjet(i),
        annotation: i?.annotationArbitrage ?? null,
        deplacable: i !== undefined && gestesDeLigne(l.montants, l.priorite, l.rang, i, acces.valeur, ouvert).planification,
        dependancesNonTenues: dependancesCampagneNonTenues(l, cibles),
      }
    }, portefeuille)
    return ok({ exercice: exercice.id, trimestres: [...horizon], bandes } as RoadmapCampagne)
  }

/** Budget par trimestre (RG-ROA-05 à 10) : barres empilées, indicateurs, tableau, engagé sur l'exercice suivant. Sans ETP : rien à retirer. */
export const lireRoadmapBudget =
  (deps: DepsRoadmap) =>
  async (entree: { exercice: string }): Promise<Result<RoadmapBudget, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireRoadmapBudget', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeBudget.safeParse(entree)
    if (!lu.success) return err(validation('exercice', 'id_invalide'))
    const charge = await chargerRoadmap(deps, lu.data.exercice)
    if (!charge.ok) return charge
    const { exercice, lignes, lignesHorizon, codes, horizon, synthese, campagne } = charge.valeur
    const sortie = sortieCampagne(campagne, deps)
    const synth = { disponible: sortie.disponible, reliquats: sortie.reliquats }
    const repere = repereBudget(budgetProjets(synth))
    const serie = budgetParTrimestre(lignesHorizon, codes, horizon, repere)
    const indicateurs = indicateursBudget(serie, synth)
    // UX-E04-F13 (Q3, V13-10) : repère par trimestre de l'exercice (base du trimestre + reliquats), nul au-delà.
    const periode = chargerPeriode(charge.valeur)
    const reperes = Array.from({ length: TRIMESTRES_HORIZON }, (_, k) => {
      const v = k < 4 ? repereTrimestre(periode.cadre, periode.lignes, k + 1) : null
      return v === null ? null : Math.round(v)
    })
    return ok({
      exercice: exercice.id, trimestres: serie, repere, reperes, legende: legendeBudget(lignesHorizon, codes), indicateurs,
      tableau: tableauBudget(lignesHorizon, lignesEnveloppes(lignes, synthese)),
      suivant: { engages: engagesSurSuivant(lignesHorizon), runBasculant: runBasculant(lignesHorizon) },
      capexOpex: sortieAgregats(agregatsCapexOpex(lignes.map((l) => ({ ...l.montants, portefeuille: l.portefeuille })), false)[0] ?? { portefeuille: null, capex: 0, opex: 0, interne: 0, externe: 0, accompagnement: 0, run: 0 }),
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
    const { exercice, lignesHorizon, codes, horizon } = charge.valeur
    const selection = lu.data.portefeuille ?? null
    if (selection !== null && !codes.includes(selection)) return err(validation('portefeuille', 'portefeuille_inconnu'))
    const { series, total } = seriesCharge(lignesHorizon, exercice, codes, horizon)
    const capaciteEtp = selection === null ? total.capaciteEtp : (series.find((s) => s.portefeuille === selection)?.capaciteEtp ?? null)
    const dates = datees(lignesHorizon)
    return ok({
      exercice: exercice.id, selection, series, barres: barresCapacite(dates, codes, horizon, selection, capaciteEtp, poolsTransverses(lignesHorizon, exercice, selection)), legende: legendeCampagne(dates, codes, selection), total: selection === null ? total : (series.find((s) => s.portefeuille === selection) ?? total), sansCompensation: sansCompensation(series), transverses: poolsTransverses(lignesHorizon, exercice, selection),
      plafondMonteePct: exercice.plafondMonteeChargePct,
      droits: { lisser: exercice.statut !== 'clos' && acces.valeur.roles.some((role) => PERMISSIONS.proposerLissageCampagne.includes(role)) },
    })
  }

import {
  alertesScenario, err, lotsAPlacer, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, periodeDe, placementsModifiables, scenariosElus,
  type AlerteScenario, type DecisionId, type IniId, type LotPlacable, type Periode, type Result, type Scenario, type ScnId, type StatutScenario,
} from '@cadre/domaine'
import { type ErreurCommande } from '../commandes/commun.ts'
import { versInitiativeScenario } from '../commandes/scenarios-sync.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

export type LigneScenario = {
  readonly id: ScnId
  readonly titre: string
  readonly statut: StatutScenario
  readonly portefeuille: string
  readonly placements: number
  readonly eluPar: DecisionId | null
  readonly alertes: number
}

/** Scénarios (brouillons compris : tout rôle reconnu les voit), filtrés par portefeuille et statut, triés par portefeuille puis ID. */
export const listerScenarios =
  (deps: DepsPortefeuilles) =>
  async (entree: { portefeuille?: string | undefined; statut?: StatutScenario | undefined } = {}): Promise<Result<readonly LigneScenario[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerScenarios')
    if (!acces.ok) return acces
    const scenarios = (await tous(deps.index, 'scenario', entree.statut)).filter((s) => entree.portefeuille === undefined || s.portefeuille === entree.portefeuille)
    const initiatives = (await tous(deps.index, 'initiative')).map(versInitiativeScenario)
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const contexte = { aujourdhui: deps.horloge.aujourdhui(), horizonMois: etat.parametrage.horizonMois }
    return ok(
      scenarios
        .toSorted((a, b) => a.portefeuille.localeCompare(b.portefeuille) || a.id.localeCompare(b.id))
        .map((s) => ({
          id: s.id, titre: s.titre, statut: s.statut, portefeuille: s.portefeuille, placements: s.placements.length, eluPar: s.eluPar,
          alertes: alertesScenario(s, initiatives, contexte).length,
        })),
    )
  }

export type LignePlacement = {
  readonly lot: string
  /** Initiative du lot ; `null` : lot inconnu (alerte `lot_inconnu`). */
  readonly initiative: IniId | null
  readonly titreInitiative: string | null
  readonly titreLot: string | null
  readonly debut: string
  readonly duree: number
  readonly periode: Periode
}

export type VueScenario = {
  readonly scenario: Scenario
  readonly lignes: readonly LignePlacement[]
  /** Le bac : lots du portefeuille que le scénario n'a pas placés. */
  readonly bac: readonly (LotPlacable & { readonly titreInitiative: string })[]
  readonly alertes: readonly AlerteScenario[]
  /** Plus d'un scénario élu pour ce portefeuille (fichiers modifiés hors de l'outil) : alerte, jamais un refus. */
  readonly plusieursElus: boolean
  /** Les placements se modifient (brouillon ou soumis) et cet utilisateur peut les modifier. */
  readonly modifiable: boolean
  /** Proposition d'élection encore ouverte (décision de planification en brouillon ou soumise). */
  readonly election: { readonly decision: DecisionId; readonly statut: string } | null
}

/** Un scénario, ses placements enrichis, son bac et ses alertes (calculés à la lecture). */
export const lireScenario =
  (deps: DepsPortefeuilles) =>
  async (entree: { id: ScnId }): Promise<Result<VueScenario, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireScenario', entree.id)
    if (!acces.ok) return acces
    const objet = await deps.index.lire(entree.id)
    if (objet?.type !== 'scenario') return err({ code: 'objet_introuvable', id: entree.id })
    const initiatives = await tous(deps.index, 'initiative')
    const vues = initiatives.map(versInitiativeScenario)
    const titres = new Map(initiatives.map((i) => [i.id as string, i.titre]))
    const lots = new Map<string, { initiative: IniId; titreLot: string | null }>()
    for (const i of initiatives) {
      if (i.lots.length === 0) lots.set(i.id, { initiative: i.id, titreLot: null })
      for (const l of i.lots) lots.set(l.id, { initiative: i.id, titreLot: l.titre })
    }
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const alertes = alertesScenario(objet, vues, { aujourdhui: deps.horloge.aujourdhui(), horizonMois: etat.parametrage.horizonMois })
    const lignes: LignePlacement[] = objet.placements.map((p) => {
      const connu = lots.get(p.lot)
      return {
        lot: p.lot, initiative: connu?.initiative ?? null, titreInitiative: connu === undefined ? null : (titres.get(connu.initiative) ?? null),
        titreLot: connu?.titreLot ?? null, debut: p.debut, duree: p.duree, periode: periodeDe(p),
      }
    })
    const bac = lotsAPlacer(objet, vues).map((l) => ({ ...l, titreInitiative: titres.get(l.initiative) ?? '' }))
    const scenarios = await tous(deps.index, 'scenario')
    const decisions = await tous(deps.index, 'decision')
    const ouverte = decisions.find(
      (d) => d.typeDecision === 'planification' && (d.statut === 'brouillon' || d.statut === 'soumise') && d.liens.some((l) => l.type === 'elit' && l.cible === objet.id),
    )
    const role = acces.valeur.roles
    return ok({
      scenario: objet,
      lignes,
      bac,
      alertes,
      plusieursElus: scenariosElus(scenarios, objet.portefeuille).length > 1,
      modifiable: placementsModifiables(objet.statut) && (role.includes('architecte') || role.includes('porteur')),
      election: ouverte === undefined ? null : { decision: ouverte.id, statut: ouverte.statut },
    })
  }

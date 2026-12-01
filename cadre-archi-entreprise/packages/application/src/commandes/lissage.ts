import { err, indexMois, lisser, moisDe, ok, ScnId, type Decision, type Result, type Scenario, type SquadScenario, type Trimestre, type ResultatLissage, indexDe } from '@cadre/domaine'
import { z } from 'zod'
import { exigerCapacite } from '../extensions.ts'
import type { DepsCompositions } from '../requetes/compositions.ts'
import { contexteLissage } from '../requetes/lissage-contexte.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, creerAvecId, enEcriture, modifier, prochainId, validation, type ErreurCommande } from './commun.ts'
import { proposerElection } from './scenarios.ts'

export type DepsLissage = DepsAssistant & DepsCompositions

const Entree = z.strictObject({ scenario: ScnId, squads: z.number().int().min(1).max(50).optional(), tolerance: z.number().int().min(0).max(8).optional() })
export type EntreeProposerPlacementLisse = { scenario: string; squads?: number | undefined; tolerance?: number | undefined }

export type ResultatPlacementLisse = { readonly scenario: Scenario; readonly stats: ResultatLissage['stats']; readonly horsTolerance: readonly string[] }

/**
 * Bouton « Proposer un placement » (L5-E01-F04) : le lissage du scénario source devient un **nouveau scénario « Lissé »** du portefeuille,
 * en brouillon, comparable aux autres et élu comme eux par une décision de planification. Calcul pur (jamais l'IA). Le scénario source
 * n'est jamais modifié. Si le lissage demande plus de squads que l'enveloppe et les engagements du scénario source, les squads de plus
 * sont engagées dans le scénario produit (12 mois au moins, à partir du premier trimestre placé) ; un lot « hors tolérance » est placé
 * quand même et nommé dans le résultat.
 */
export const proposerPlacementLisse =
  (deps: DepsCompositions & DepsAssistant) =>
  async (entree: EntreeProposerPlacementLisse): Promise<Result<ResultatPlacementLisse, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerPlacementLisse', typeof entree.scenario === 'string' ? entree.scenario : undefined)
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const source = await charger(deps.depot, lu.data.scenario, 'scenario')
    if (!source.ok) return source
    const ctx = await contexteLissage(deps, source.valeur, { tolerance: lu.data.tolerance })
    if (!ctx.ok) return ctx
    const { entree: e, squadsParDefaut } = ctx.valeur
    const squads = lu.data.squads ?? squadsParDefaut
    const r = lisser({ ...e, squads })
    const existantes = ctx.valeur.capacite.portefeuille?.enveloppeSquads ?? 0
    const reprises = source.valeur.squads
    // Squads au-delà de l'enveloppe et des engagements repris : engagées dès le premier trimestre placé, pour la durée minimale.
    const supplementaires = Math.max(0, squads - existantes - reprises.filter((s) => s.pretePar === null).length)
    const debutsPlaces = r.lots.filter((l) => !l.nonChiffre).map((l) => indexDe(l.debut))
    const premier: Trimestre | null = debutsPlaces.length === 0 ? null : (r.lots.find((l) => indexDe(l.debut) === Math.min(...debutsPlaces))?.debut ?? null)
    const premierMois = premier === null ? null : indexMois(`${premier.slice(0, 4)}-${String((Number(premier.slice(6)) - 1) * 3 + 1).padStart(2, '0')}`)
    const engagement = ctx.valeur.capacite.parametrage.parametresCaf.engagementMinMois
    const nouvelles: SquadScenario[] = premierMois === null ? [] : Array.from({ length: supplementaires }, (_, i) => ({
      code: `L${String(i + 1)}`, debut: moisDe(premierMois), fin: moisDe(premierMois + engagement - 1), gabarit: null, pretePar: null, decision: null,
    }))
    const auteur = acces.valeur.id
    const ecrit = await enEcriture(async () => {
      const id = await prochainId(deps.depot, 'scenario')
      return creerAvecId(
        deps, id,
        {
          id, type: 'scenario', statut: 'brouillon', portefeuille: source.valeur.portefeuille, titre: `Lissé · ${source.valeur.titre}`.slice(0, 120),
          placements: r.placements, squads: [...reprises, ...nouvelles], eluPar: null, corps: `Placement lissé sur ${String(squads)} squads, tolérance de retard ${String(e.parametres.toleranceRetardTrimestres)} trimestre(s), à partir de ${source.valeur.id}.`,
          creeLe: deps.horloge.aujourdhui(), creePar: auteur,
        },
        auteur,
      )
    })
    if (!ecrit.ok) return ecrit
    return ok({ scenario: ecrit.valeur as Scenario, stats: r.stats, horsTolerance: r.lots.filter((l) => l.horsTolerance).map((l) => l.cle) })
  }

const SortieExplication = z.object({ explication: z.string().trim().min(1).max(4000) })
const TITRE_EXPLICATION = '## Explication des décalages'

export type ResultatDecisionLissage = { readonly decision: Decision; readonly mode: 'propose' | 'indisponible' }

/** Faits calculés par le code : pour chaque lot du scénario lissé, sa date souhaitée, son début et son retard (jamais rédigé par l'IA). */
const texteDecalage = (retard: number | null): string => {
  if (retard === null) return ''
  if (retard === 0) return ', sans décalage'
  return `, décalé de ${String(retard)} trimestre(s)`
}

const faitsDecalages = (s: Scenario, lignes: readonly { cle: string; titre: string; souhaite: Trimestre | null }[]): string => {
  const placements = new Map(s.placements.map((p) => [p.lot as string, p]))
  const l = lignes.flatMap((x) => {
    const p = placements.get(x.cle)
    if (p === undefined) return []
    const retard = x.souhaite === null ? null : Math.max(0, indexDe(p.debut) - indexDe(x.souhaite))
    return [`- ${x.cle} · ${x.titre} : souhaité ${x.souhaite ?? 'sans date'}, placé ${p.debut} (${String(p.duree)} trimestre(s))${texteDecalage(retard)}`]
  })
  return `## Faits calculés\n\n${l.length === 0 ? 'Aucun lot placé.' : l.join('\n')}\n`
}

/**
 * Prépare la décision de planification d'un scénario (typiquement « Lissé ») : propose son élection (décision en brouillon) et y ajoute les
 * **faits des décalages calculés par le code** ; l'assistant rédige l'**explication** à partir de ces faits seulement (brouillon à valider,
 * `generePar: assistant`). Sans assistant, la décision est créée avec ses faits (mode `indisponible`). Rien n'est élu ni soumis.
 */
export const proposerDecisionLissage =
  (deps: DepsCompositions & DepsAssistant) =>
  async (entree: { scenario: string }): Promise<Result<ResultatDecisionLissage, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerDecisionLissage', typeof entree.scenario === 'string' ? entree.scenario : undefined)
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const id = ScnId.safeParse(entree.scenario)
    if (!id.success) return err(validation('scenario', 'id_invalide'))
    const lu = await charger(deps.depot, id.data, 'scenario')
    if (!lu.ok) return lu
    const scenario = lu.valeur
    const ctx = await contexteLissage(deps, scenario)
    if (!ctx.ok) return ctx
    const lignes = ctx.valeur.entree.lots.map((l) => ({ cle: l.cle, titre: ctx.valeur.lots.find((x) => x.cle === l.cle)?.titreInitiative ?? l.cle, souhaite: l.souhaite }))
    const faits = faitsDecalages(scenario, lignes)
    let explication: string | null = null
    if (actif(deps)) {
      const r = await appeler(deps, acces.valeur.id, { usage: 'rediger_lissage', objet: scenario.id, donnees: [{ nom: 'faits', contenu: faits }] }, SortieExplication)
      if (r.ok) explication = r.valeur.sortie.explication
      else if (!ouvreDegrade(r.erreur)) return err(enErreurCommande(r.erreur))
    }
    // L'assistant est appelé avant toute écriture : une sortie refusée ne laisse aucune décision à moitié créée.
    const election = await proposerElection(deps)({ scenario: scenario.id })
    if (!election.ok) return election
    const sectionExplication = explication === null ? '' : `\n${TITRE_EXPLICATION}\n\n${explication}\n`
    const ecrit = await modifier(deps, 'decision', election.valeur.id, acces.valeur.id, (d) => ok({
      ...d, corps: `${d.corps.trimEnd()}\n\n${faits}${sectionExplication}`, generePar: explication === null ? d.generePar : 'assistant',
    }))
    if (!ecrit.ok) return ecrit
    return ok({ decision: ecrit.valeur as Decision, mode: explication === null ? 'indisponible' : 'propose' })
  }

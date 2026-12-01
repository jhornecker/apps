import {
  CodeParametre, err, indexDe, lotsDeInitiative, ok, periodeDe, trimestreDe, placementsModifiables, placementsSouhaites, PlacementScenario, verifierTransition,
  type Decision, type Initiative, type ObjetId, type ScnId, type PlacementScenario as TypePlacement, type Result, type Scenario, type StatutScenario,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { versInitiativeScenario } from './scenarios-sync.ts'
import { charger, creerAvecId, enEcriture, enregistrer, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export const MODES_CREATION = ['vide', 'souhaitees', 'copie'] as const
export type ModeCreation = (typeof MODES_CREATION)[number]

export type EntreeCreerScenario = {
  portefeuille: string
  titre: string
  /** `vide` (défaut), `souhaitees` (dates souhaitées des initiatives) ou `copie` (d'un autre scénario du même portefeuille). */
  mode?: ModeCreation | undefined
  copieDe?: string | undefined
  corps?: string | undefined
}

/**
 * Crée un scénario en brouillon, à partir de zéro, des dates souhaitées ou d'une copie (RG : plusieurs scénarios par portefeuille).
 * La copie reprend les placements d'un scénario **du même portefeuille** (jamais l'élection : `eluPar` nul, statut brouillon). Un
 * portefeuille inconnu du paramétrage n'est pas refusé (alerte de lecture), un code mal formé l'est.
 */
export const creerScenario =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerScenario): Promise<Result<Scenario, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerScenario')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const portefeuille = CodeParametre.safeParse(entree.portefeuille)
    if (!portefeuille.success) return err(validation('portefeuille', 'valeur_invalide'))
    const mode = entree.mode ?? 'vide'
    if (!MODES_CREATION.includes(mode)) return err(validation('mode', 'valeur_invalide'))
    if (mode === 'copie' && entree.copieDe === undefined) return err(validation('copieDe', 'copie_sans_source'))
    if (mode !== 'copie' && entree.copieDe !== undefined) return err(validation('copieDe', 'copie_non_attendue'))

    return enEcriture(async () => {
      let placements: readonly TypePlacement[] = []
      let squads: Scenario['squads'] = []
      if (mode === 'copie') {
        const source = await charger(deps.depot, entree.copieDe ?? '', 'scenario')
        if (!source.ok) return source
        if (source.valeur.portefeuille !== portefeuille.data) return err(validation('copieDe', 'copie_autre_portefeuille'))
        placements = source.valeur.placements
        // Les engagements de squads suivent la copie (extension Capacité : les données ne se perdent jamais).
        squads = source.valeur.squads
      } else if (mode === 'souhaitees') {
        const initiatives = (await deps.depot.lister('initiative')).filter((o): o is Initiative => o.type === 'initiative')
        placements = placementsSouhaites(initiatives.map(versInitiativeScenario), portefeuille.data)
      }
      const id = await prochainId(deps.depot, 'scenario')
      const ecrit = await creerAvecId(
        deps,
        id,
        {
          id, type: 'scenario', statut: 'brouillon', portefeuille: portefeuille.data, titre: entree.titre, placements, squads, eluPar: null, corps: entree.corps ?? '',
          creeLe: deps.horloge.aujourdhui(), creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Scenario) : ecrit
    })
  }

/** Charge un scénario dont les placements se modifient (brouillon ou soumis) ; l'élu et l'archive se dupliquent (RG-SCN-02). */
const modifierPlacements = (
  deps: DepsEcriture,
  action: 'placerLot' | 'retirerPlacement',
  id: string,
  transformer: (s: Scenario) => Result<readonly TypePlacement[], ErreurCommande>,
): Promise<Result<Scenario, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return Promise.resolve(acces)
  return enEcriture(async () => {
    const lu = await charger(deps.depot, id, 'scenario')
    if (!lu.ok) return lu
    if (!placementsModifiables(lu.valeur.statut)) return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
    const placements = transformer(lu.valeur)
    if (!placements.ok) return placements
    const ecrit = await enregistrer(deps, { ...lu.valeur, placements: placements.valeur }, acces.valeur.id)
    return ecrit.ok ? ok(ecrit.valeur as Scenario) : ecrit
  })
}

export type EntreePlacerLot = { id: ScnId; lot: string; debut: string; duree: number }

/**
 * Place un lot (ou le déplace, ou change sa durée) : début en trimestre, durée en trimestres. Un lot inconnu, d'un autre portefeuille ou
 * hors horizon est signalé par les alertes de lecture ; seuls le format et une règle de chiffrage sont contrôlés : la durée d'un lot ne
 * descend pas sous celle qui est chiffrée (on peut l'allonger, jamais la raccourcir en dessous de ce que valent ses lots).
 */
export const placerLot =
  (deps: DepsEcriture) =>
  async (entree: EntreePlacerLot): Promise<Result<Scenario, ErreurCommande>> => {
    const lu = PlacementScenario.safeParse({ lot: entree.lot, debut: entree.debut, duree: entree.duree })
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'placement', 'valeur_invalide'))
    const placement = lu.data
    const initiative = await deps.depot.lire(placement.lot.replace(/-L\d+$/, '') as ObjetId)
    if (initiative.ok && initiative.valeur.type === 'initiative') {
      const chiffre = lotsDeInitiative(versInitiativeScenario(initiative.valeur)).find((l) => l.cle === placement.lot)?.duree
      if (chiffre !== undefined && placement.duree < chiffre) return err(validation('duree', 'inferieure_au_chiffrage'))
    }
    return modifierPlacements(deps, 'placerLot', entree.id, (s) => {
      const existe = s.placements.some((p) => p.lot === placement.lot)
      return ok(existe ? s.placements.map((p) => (p.lot === placement.lot ? placement : p)) : [...s.placements, placement])
    })
  }

export type EntreeRetirerPlacement = { id: ScnId; lot: string }

/** Remet un lot au bac. Un lot qui n'est pas placé n'est pas une erreur : rien ne change. */
export const retirerPlacement =
  (deps: DepsEcriture) =>
  async (entree: EntreeRetirerPlacement): Promise<Result<Scenario, ErreurCommande>> =>
    modifierPlacements(deps, 'retirerPlacement', entree.id, (s) => ok(s.placements.filter((p) => p.lot !== entree.lot)))

export type EntreeChangerStatutScenario = { id: ScnId; vers: Extract<StatutScenario, 'brouillon' | 'soumis' | 'archive'> }

/**
 * Soumet un scénario à l'instance (`brouillon → soumis`), le repasse en brouillon ou l'archive. `elu` ne se pose jamais ici : il
 * vient de l'acceptation d'une décision de planification. Le scénario élu ne se désigne pas non plus (on élit un autre).
 */
export const changerStatutScenario =
  (deps: DepsEcriture) =>
  async (entree: EntreeChangerStatutScenario): Promise<Result<Scenario, ErreurCommande>> => {
    const acces = autoriser(deps, 'changerStatutScenario', entree.id)
    if (!acces.ok) return acces
    if (!['brouillon', 'soumis', 'archive'].includes(entree.vers)) return err(validation('vers', 'statut_non_direct'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'scenario')
      if (!lu.ok) return lu
      if (lu.valeur.statut === 'elu') return err(validation('vers', 'statut_non_direct'))
      const passage = verifierTransition('scenario', lu.valeur.statut, entree.vers)
      if (!passage.ok) return passage
      if (lu.valeur.statut === entree.vers) return ok(lu.valeur)
      const ecrit = await enregistrer(deps, { ...lu.valeur, statut: entree.vers }, acces.valeur.id)
      return ecrit.ok ? ok(ecrit.valeur as Scenario) : ecrit
    })
  }

/** Corps de la décision d'élection : faits calculés par le code (jamais par l'IA), à compléter par l'humain avant la séance. */
const corpsElection = (s: Scenario): string => {
  const debuts = s.placements.map((p) => indexDe(p.debut))
  const fins = s.placements.map((p) => indexDe(periodeDe(p).fin))
  const periode = s.placements.length === 0 ? 'aucun lot placé' : `de ${trimestreDe(Math.min(...debuts))} à ${trimestreDe(Math.max(...fins))}`
  return `## Scénario proposé\n\n- Scénario : ${s.id} · ${s.titre}\n- Portefeuille : ${s.portefeuille}\n- Lots placés : ${String(s.placements.length)} (${periode})\n\n## Décision demandée\n\nÉlire ce scénario comme référence du portefeuille ${s.portefeuille}. L'ancien scénario élu passe en archive.\n`
}

export type EntreeProposerElection = { scenario: ScnId; decideur?: string | undefined }

/**
 * Propose d'élire un scénario : crée une décision `planification` en **brouillon** (portefeuille du scénario, instance par défaut du
 * type), reliée au scénario (lien `elit`). Rien n'est élu : l'élection a lieu quand le décideur accepte la décision (`deciderAdr`).
 * Un scénario archivé ou déjà élu ne se propose pas ; une proposition encore ouverte n'est pas doublée.
 */
export const proposerElection =
  (deps: DepsEcriture) =>
  async (entree: EntreeProposerElection): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerElection', entree.scenario)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.scenario, 'scenario')
      if (!lu.ok) return lu
      const scenario = lu.valeur
      if (scenario.statut === 'archive' || scenario.statut === 'elu') return err({ code: 'etat_incompatible', id: scenario.id, statut: scenario.statut })
      const decisions = (await deps.depot.lister('decision')).filter((o): o is Decision => o.type === 'decision')
      const ouverte = decisions.some((d) => d.typeDecision === 'planification' && (d.statut === 'brouillon' || d.statut === 'soumise') && d.liens.some((l) => l.type === 'elit' && l.cible === scenario.id))
      if (ouverte) return err(validation('scenario', 'election_deja_proposee'))
      const id = await prochainId(deps.depot, 'decision')
      const ecrit = await creerAvecId(
        deps,
        id,
        {
          id, type: 'decision', typeDecision: 'planification', statut: 'brouillon', titre: `Élire le scénario ${scenario.id} · ${scenario.titre}`,
          decideur: entree.decideur?.trim() || 'comite_portefeuille', portefeuille: scenario.portefeuille, corps: corpsElection(scenario),
          liens: [{ type: 'elit', cible: scenario.id }], creeLe: deps.horloge.aujourdhui(), creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

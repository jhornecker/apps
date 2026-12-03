import {
  alertesLot, dureeDesLots, porteBAtteinte, resteADecouper, consoliderInitiative, err, pireAlerte, ok, placementsParLot, statutsLotAtteignables, suppressionLotPermise,
  pireNiveauDependances, type AlerteDependance, type AlerteLot, type Consolidation, type DecisionId, type IniId, type ScnId, type LienLot, type TailleMacro, type Confiance, type LotIniId, type NiveauAlerte, type Periode, type Result, type StatutLot,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import type { DepsCompositions } from './compositions.ts'
import { chargerDependances } from './dependances.ts'

export type LotVue = {
  readonly id: LotIniId
  readonly titre: string
  readonly statut: StatutLot
  readonly livrables: string | null
  /** Taille propre du lot en trimestres (`null` : celle de l'initiative). */
  readonly dureeTrimestres: number | null
  readonly liens: readonly LienLot[]
  /** Taille, charge et confiance (extension Capacité) : retirées des réponses de l'API quand elle est inactive. */
  readonly taille: TailleMacro | null
  readonly chargeJh: number | null
  readonly confiance: Confiance | null
  /** Statuts que le cycle de vie permet d'atteindre depuis l'état actuel (vide pour un lot final). */
  readonly statutsAtteignables: readonly StatutLot[]
  readonly supprimable: boolean
  readonly alertes: readonly AlerteLot[]
  /** Alertes de dépendances du lot (L4-E02) : code, niveau (criticité), cible déclarée, décision de dérogation qui la classe. */
  readonly alertesDependances: readonly AlerteDependanceLot[]
  /** Période du lot dans le scénario affiché ; `null` tant qu'aucun scénario ne le place (avant L4-E08). */
  readonly periode: Periode | null
}

export type AlerteDependanceLot = { readonly code: AlerteDependance; readonly niveau: NiveauAlerte; readonly cible: string; readonly classeePar: DecisionId | null }

export type LotsInitiative = {
  readonly initiative: IniId
  /** Étape de l'initiative (cycle MVP) : affichée à part de l'état d'exécution, qui est calculé. */
  readonly etape: string
  /** L'utilisateur peut ajouter, modifier, faire avancer et supprimer des lots (rôle et état de l'initiative). */
  readonly modifiable: boolean
  /** Date de démarrage partagée de l'initiative (trimestre), `null` : pas encore posée. Origine du déroulé des lots et des scénarios « depuis les dates souhaitées ». */
  readonly demarrage: string | null
  /** Durée de l'initiative (trimestres) ; avec des lots, jamais sous leur somme (`minimum`), le surplus est le `reste` à découper. */
  readonly dureeTrimestres: number | null
  readonly minimum: number
  readonly reste: number
  readonly lots: readonly LotVue[]
  readonly consolidation: Consolidation
  /** Scénario dont viennent les périodes : l'élu du portefeuille de l'initiative (L4-E08) ; `null` : aucun, aucune période. */
  readonly scenario: ScnId | null
}

const FINALS: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])

/**
 * Lots d'une initiative et leur consolidation (RG-LOT-04), lus dans l'index. Les périodes viennent des placements du scénario élu du
 * portefeuille (L4-E08), vides tant qu'il n'y en a pas ; l'alerte RG-LOT-03 s'appuie sur le cycle de validation (L4-E10 : porte B atteinte).
 */
export const lireLotsInitiative =
  (deps: DepsCompositions) =>
  async (entree: { id: IniId }): Promise<Result<LotsInitiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireLotsInitiative', entree.id)
    if (!acces.ok) return acces
    const objet = await deps.index.lire(entree.id)
    if (objet?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const alertesParLot = new Map(objet.lots.map((l) => [l.id, alertesLot(l, { porteBFranchie: porteBAtteinte(objet) })]))
    // Dépendances de l'initiative : alertes par lot (ou lot implicite), non classées par une dérogation, dans la pire alerte (RG-LOT-04).
    const donnees = await chargerDependances(deps)
    const siennes = (donnees.ok ? donnees.valeur.resultat.dependances : []).filter((d) => d.sourceInitiative === objet.id)
    const alertesDependances = (cle: string): readonly AlerteDependanceLot[] =>
      siennes.flatMap((d) => (d.source === cle && d.alerte !== null ? [{ code: d.alerte.code, niveau: d.alerte.niveau, cible: d.cible, classeePar: d.classeePar }] : []))
    const cles = objet.lots.length === 0 ? [objet.id as string] : objet.lots.map((l) => l.id as string)
    const niveaux: Record<string, NiveauAlerte> = {}
    for (const cle of cles) {
      const pire = pireNiveauDependances(siennes.filter((d) => d.source === cle))
      const lot = alertesParLot.get(cle as LotIniId) ?? []
      if (pire === 'rouge' || (pire === null && lot.length > 0)) niveaux[cle] = pire ?? 'orange'
      else if (pire === 'orange') niveaux[cle] = 'orange'
    }
    const elu = objet.portefeuille === null ? undefined : (await tous(deps.index, 'scenario', 'elu')).find((s) => s.portefeuille === objet.portefeuille)
    const consolide = consoliderInitiative(objet, { alertes: niveaux, ...(elu === undefined ? {} : { placements: placementsParLot(elu) }) })
    // Une dépendance déclarée sur l'initiative entière (qui a des lots) compte dans sa pire alerte.
    const agregee = objet.lots.length === 0 ? null : pireNiveauDependances(siennes.filter((d) => d.source === objet.id))
    const consolidation = { ...consolide, alerte: pireAlerte([consolide.alerte, agregee]) }
    const lots: LotVue[] = objet.lots.map((l, i) => ({
      id: l.id,
      titre: l.titre,
      statut: l.statut,
      livrables: l.livrables, dureeTrimestres: l.dureeTrimestres, taille: l.taille, chargeJh: l.chargeJh, confiance: l.confiance,
      liens: l.liens,
      statutsAtteignables: statutsLotAtteignables(l.statut),
      supprimable: suppressionLotPermise(l),
      alertes: alertesParLot.get(l.id) ?? [],
      alertesDependances: alertesDependances(l.id),
      periode: consolidation.lots[i]?.periode ?? null,
    }))
    return ok({
      initiative: objet.id,
      etape: objet.statut,
      modifiable: roleSurObjet(objet, acces.valeur) && !FINALS.has(objet.statut),
      demarrage: objet.dateSouhaitee,
      dureeTrimestres: objet.dureeTrimestres,
      minimum: dureeDesLots(objet.lots) ?? 1,
      reste: resteADecouper(objet.dureeTrimestres, objet.lots),
      lots,
      consolidation,
      scenario: elu?.id ?? null,
    })
  }

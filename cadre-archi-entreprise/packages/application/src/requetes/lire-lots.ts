import {
  alertesLot, consoliderInitiative, err, ok, statutsLotAtteignables, suppressionLotPermise,
  type AlerteLot, type Consolidation, type IniId, type LienLot, type LotIniId, type NiveauAlerte, type Periode, type Result, type StatutLot,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export type LotVue = {
  readonly id: LotIniId
  readonly titre: string
  readonly statut: StatutLot
  readonly livrables: string | null
  readonly liens: readonly LienLot[]
  /** Statuts que le cycle de vie permet d'atteindre depuis l'état actuel (vide pour un lot final). */
  readonly statutsAtteignables: readonly StatutLot[]
  readonly supprimable: boolean
  readonly alertes: readonly AlerteLot[]
  /** Période du lot dans le scénario affiché ; `null` tant qu'aucun scénario ne le place (avant L4-E08). */
  readonly periode: Periode | null
}

export type LotsInitiative = {
  readonly initiative: IniId
  /** Étape de l'initiative (cycle MVP) : affichée à part de l'état d'exécution, qui est calculé. */
  readonly etape: string
  /** L'utilisateur peut ajouter, modifier, faire avancer et supprimer des lots (rôle et état de l'initiative). */
  readonly modifiable: boolean
  readonly lots: readonly LotVue[]
  readonly consolidation: Consolidation
}

const FINALS = ['cloturee', 'abandonnee']

/**
 * Lots d'une initiative et leur consolidation (RG-LOT-04), lus dans l'index. Aucun placement n'existant avant les scénarios
 * (L4-E08), les périodes sont vides ; l'alerte RG-LOT-03 est inactive tant que le cycle de validation (L4-E10) n'existe pas.
 */
export const lireLotsInitiative =
  (deps: DepsRequete) =>
  async (entree: { id: IniId }): Promise<Result<LotsInitiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireLotsInitiative', entree.id)
    if (!acces.ok) return acces
    const objet = await deps.index.lire(entree.id)
    if (objet?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const alertesParLot = new Map(objet.lots.map((l) => [l.id, alertesLot(l, { porteBFranchie: null })]))
    const niveaux: Record<string, NiveauAlerte> = Object.fromEntries(
      objet.lots.filter((l) => (alertesParLot.get(l.id) ?? []).length > 0).map((l) => [l.id, 'orange' as const]),
    )
    const consolidation = consoliderInitiative(objet, { alertes: niveaux })
    const lots: LotVue[] = objet.lots.map((l, i) => ({
      id: l.id,
      titre: l.titre,
      statut: l.statut,
      livrables: l.livrables,
      liens: l.liens,
      statutsAtteignables: statutsLotAtteignables(l.statut),
      supprimable: suppressionLotPermise(l),
      alertes: alertesParLot.get(l.id) ?? [],
      periode: consolidation.lots[i]?.periode ?? null,
    }))
    return ok({
      initiative: objet.id,
      etape: objet.statut,
      modifiable: roleSurObjet(objet, acces.valeur) && !FINALS.includes(objet.statut),
      lots,
      consolidation,
    })
  }

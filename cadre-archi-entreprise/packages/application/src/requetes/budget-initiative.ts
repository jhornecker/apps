import {
  agregerParExercice, capexParTrimestre, chargeJhDe, coutDeLot, coutInitiative, coutMoyenJh, coutSurTroisAns, DateSouhaitee, ecartLots, err, exerciceDeTrimestre, IniId, ok, opexParTrimestre,
  PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, partEnveloppe, periodeDe, periodeDePlacements,
  type EcartLots, type Exercice, type MontantTrimestre, type Placement, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { capaciteActive, exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

export type DepsBudgetInitiative = DepsPortefeuilles

export type LotBudget = {
  readonly id: string | null
  readonly titre: string | null
  readonly statut: string
  readonly chargeJh: number | null
  /** Charge × coût moyen du j·h ; `null` : lot non chiffré. */
  readonly cout: number | null
  readonly placement: Placement | null
  readonly capexParTrimestre: readonly MontantTrimestre[]
}

export type LigneExercice = {
  readonly exercice: Exercice
  readonly capex: number
  readonly opex: number
  readonly enveloppeCapex: number | null
  /** Capex de l'initiative ÷ enveloppe capex du portefeuille pour cet exercice ; `null` sans enveloppe. */
  readonly partEnveloppe: number | null
}

export type BudgetInitiative = {
  readonly initiative: { readonly id: string; readonly titre: string; readonly portefeuille: string | null }
  readonly devise: string
  readonly coutJh: number
  /** Le build n'est pas saisi : `capex` est une estimation (charge × coût du j·h). */
  readonly estime: boolean
  readonly capex: number | null
  readonly opexAnnuel: number | null
  readonly chargeJh: number | null
  readonly coutTroisAns: number | null
  readonly periode: Placement | null
  /** Origine de la période : placement du scénario élu, ou trimestre souhaité de l'initiative. */
  readonly source: 'scenario' | 'souhaite' | null
  readonly exercices: readonly LigneExercice[]
  /** Part de l'enveloppe capex pour l'exercice de début de l'initiative. */
  readonly partEnveloppe: { readonly exercice: Exercice; readonly part: number | null; readonly enveloppe: number | null } | null
  readonly lots: readonly LotBudget[]
  readonly ecartLots: EcartLots | null
  readonly capexParTrimestre: readonly MontantTrimestre[]
  readonly opexParTrimestre: readonly MontantTrimestre[]
}

const Entree = z.strictObject({ id: IniId })

/**
 * Budget d'une initiative (UX-E03-F02) : capex (build réparti linéairement sur la période), opex annuel, charge, coût sur 3 ans, part
 * de l'enveloppe du portefeuille, lots avec charge et coût. La période vient du scénario **élu** du portefeuille, à défaut du trimestre
 * souhaité. Sans build saisi, le coût est estimé (`estime: true`). Extension Budget requise ; la charge n'est lue que si l'extension
 * Capacité est active. Rien n'est écrit.
 */
export const lireBudgetInitiative =
  (deps: DepsBudgetInitiative) =>
  async (entree: { id: string }): Promise<Result<BudgetInitiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireBudgetInitiative', typeof entree.id === 'string' ? entree.id : undefined)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const ini = await deps.index.lire(lu.data.id)
    if (ini?.type !== 'initiative') return err({ code: 'objet_introuvable', id: lu.data.id })

    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const parametrage = etat.parametrage
    const budget = parametrage.budget
    const portefeuille = parametrage.portefeuilles.find((p) => p.code === ini.portefeuille) ?? null
    const coutJh = coutMoyenJh(portefeuille?.coutJh, budget.coutJh)
    const avecCharge = capaciteActive(deps)
    const charge = (e: { taille: Parameters<typeof chargeJhDe>[0]['taille']; chargeJh: number | null }): number | null => (avecCharge ? chargeJhDe(e, parametrage.parametresCaf) : null)

    // Placements du scénario élu du portefeuille
    const elus = ini.portefeuille === null ? [] : (await tous(deps.index, 'scenario', 'elu')).filter((s) => s.portefeuille === ini.portefeuille)
    const placements = new Map<string, Placement>()
    for (const s of elus) for (const p of s.placements) placements.set(p.lot, { debut: p.debut, duree: p.duree })

    const lots: LotBudget[] = ini.lots.map((l) => {
      const chargeJh = charge(l)
      const cout = coutDeLot(chargeJh, coutJh)
      const placement = placements.get(l.id) ?? null
      return { id: l.id, titre: l.titre, statut: l.statut, chargeJh, cout, placement, capexParTrimestre: placement === null || cout === null ? [] : capexParTrimestre(cout, placement) }
    })

    const chargeLots = lots.some((l) => l.chargeJh !== null) ? lots.reduce((s, l) => s + (l.chargeJh ?? 0), 0) : null
    const chargeJh = charge(ini) ?? chargeLots

    const implicite = placements.get(ini.id)
    let periode = periodeDePlacements([...(implicite === undefined ? [] : [implicite]), ...lots.flatMap((l) => (l.placement === null ? [] : [l.placement]))])
    let source: BudgetInitiative['source'] = periode === null ? null : 'scenario'
    if (periode === null && ini.dateSouhaitee !== null && DateSouhaitee.safeParse(ini.dateSouhaitee).success) {
      periode = { debut: ini.dateSouhaitee, duree: ini.dureeTrimestres ?? 1 }
      source = 'souhaite'
    }

    const cout = coutInitiative(ini.valeur.cout, chargeJh, coutJh)
    const devise = cout?.devise ?? 'EUR'
    const capex = periode === null || cout === null ? [] : capexParTrimestre(cout.build, periode)
    const opex = periode === null || cout === null ? [] : opexParTrimestre(cout.runAnnuel, periode)
    const debutMois = budget.debutExerciceMois
    const capexExercice = new Map(agregerParExercice(capex, debutMois).map((e) => [e.exercice, e.montant]))
    const opexExercice = new Map(agregerParExercice(opex, debutMois).map((e) => [e.exercice, e.montant]))
    const exercices = [...new Set([...capexExercice.keys(), ...opexExercice.keys()])].toSorted((a, b) => a - b).map((exercice): LigneExercice => {
      const enveloppeCapex = portefeuille?.enveloppes.find((e) => e.exercice === exercice)?.capex ?? null
      const c = capexExercice.get(exercice) ?? 0
      return { exercice, capex: c, opex: opexExercice.get(exercice) ?? 0, enveloppeCapex, partEnveloppe: partEnveloppe(c, enveloppeCapex) }
    })
    const exerciceDebut = periode === null ? null : exerciceDeTrimestre(periodeDe(periode).debut, debutMois)
    const ligneDebut = exercices.find((e) => e.exercice === exerciceDebut)

    return ok({
      initiative: { id: ini.id, titre: ini.titre, portefeuille: ini.portefeuille },
      devise, coutJh, estime: cout?.estime ?? false,
      capex: cout?.build ?? null, opexAnnuel: cout?.runAnnuel ?? null, chargeJh,
      coutTroisAns: cout === null ? null : coutSurTroisAns(cout.build, cout.runAnnuel),
      periode, source, exercices,
      partEnveloppe: ligneDebut === undefined ? null : { exercice: ligneDebut.exercice, part: ligneDebut.partEnveloppe, enveloppe: ligneDebut.enveloppeCapex },
      lots, ecartLots: cout === null ? null : ecartLots(cout.build, cout.estime, lots.map((l) => l.cout)),
      capexParTrimestre: capex, opexParTrimestre: opex,
    })
  }

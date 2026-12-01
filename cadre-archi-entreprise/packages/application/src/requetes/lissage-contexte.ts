import {
  cleClassement, effectifEtendu, effectifNominal, ok, parametresDuGabarit, trimestreDeDate, DateSouhaitee,
  type LotLissable, type LotChiffre, type EntreeLissage, type Placement, type PredecesseurLot, type Result, type Scenario,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { chargerDependances } from './dependances.ts'
import { contexteCapacite, type ContexteCapacite } from './capacite-contexte.ts'
import type { DepsCompositions } from './compositions.ts'

/** Ce que le lissage reçoit : l'entrée du calcul pur (sans le nombre de squads), le contexte de capacité et les titres. */
export type ContexteLissage = {
  readonly capacite: ContexteCapacite
  readonly entree: Omit<EntreeLissage, 'squads'>
  /** Squads fixes par défaut : l'enveloppe plus les engagements du scénario source. */
  readonly squadsParDefaut: number
  readonly lots: readonly LotChiffre[]
}

/**
 * Charge tout ce dont le lissage a besoin pour un scénario source : les lots du portefeuille (classement, date souhaitée, charge,
 * placement du scénario), leurs prédécesseurs (dépendances déclarées, cycles exclus : RG-DEP-01), les placements des lots d'autres
 * portefeuilles qui bornent sans bouger, et les effectifs du gabarit principal. Aucun contrôle d'accès : l'appelant l'a fait.
 */
export const contexteLissage = async (
  deps: DepsCompositions & { horloge: { aujourdhui(): string } }, scenario: Scenario, options: { tolerance?: number | undefined } = {},
): Promise<Result<ContexteLissage, ErreurCommande>> => {
  const c = await contexteCapacite(deps, scenario)
  if (!c.ok) return c
  const cap = c.valeur
  const donnees = await chargerDependances(deps)
  if (!donnees.ok) return donnees
  const parIni = new Map(donnees.valeur.initiatives.map((i) => [i.id as string, i]))
  const cles = new Set(cap.lots.map((l) => l.cle))
  const lotsDeIni = new Map<string, string[]>()
  for (const l of cap.lots) lotsDeIni.set(l.initiative, [...(lotsDeIni.get(l.initiative) ?? []), l.cle])
  const predecesseurs = new Map<string, PredecesseurLot[]>()
  const externes: Record<string, Placement> = {}
  for (const d of donnees.valeur.resultat.dependances) {
    if (d.cycle !== null || d.cibleResolue === null || d.cibleType === 'decision') continue
    const sourceSeule = cles.has(d.source) ? [d.source] : []
    const sources = d.sourceGenre === 'initiative' ? (lotsDeIni.get(d.sourceInitiative) ?? []) : sourceSeule
    const cible = d.cibleResolue
    for (const s of sources) {
      if (s === cible) continue
      predecesseurs.set(s, [...(predecesseurs.get(s) ?? []), { cle: cible, nature: d.nature }])
    }
    if (sources.length > 0 && !cles.has(cible)) {
      const p = donnees.valeur.placements[cible]
      if (p !== undefined) externes[cible] = p
    }
  }
  const lots: LotLissable[] = cap.lots.map((l) => {
    const ini = parIni.get(l.initiative)
    const souhaite = DateSouhaitee.safeParse(ini?.dateSouhaitee)
    return {
      cle: l.cle, initiative: l.initiative, classement: cleClassement(l.priorite, l.rang), souhaite: souhaite.success ? (souhaite.data) : null,
      statut: l.statut, chargeJh: l.chargeJh, placement: cap.placements[l.cle] ?? null,
      predecesseurs: (predecesseurs.get(l.cle) ?? []).toSorted((a, b) => {
        if (a.cle < b.cle) return -1
        if (a.cle > b.cle) return 1
        return 0
      }),
    }
  })
  const gabarit = cap.portefeuille?.gabarits[0] ?? null
  const pp = parametresDuGabarit(cap.parametrage.parametresCaf, gabarit)
  return ok({
    capacite: cap, lots: cap.lots,
    entree: {
      lots, debut: trimestreDeDate(deps.horloge.aujourdhui()), effectifNominal: effectifNominal(gabarit, pp), effectifEtendu: effectifEtendu(gabarit, pp),
      parametres: { joursProductifsTrimestre: pp.joursProductifsTrimestre, focalisation: pp.focalisation, toleranceRetardTrimestres: options.tolerance ?? pp.toleranceRetardTrimestres }, externes,
    },
    squadsParDefaut: Math.max(1, (cap.portefeuille?.enveloppeSquads ?? 0) + cap.squads.filter((s) => s.pretePar === null).length),
  })
}


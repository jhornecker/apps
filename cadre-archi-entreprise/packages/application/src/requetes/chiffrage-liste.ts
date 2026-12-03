import { chargeJhDe, chiffrerInitiative, coutInitiative, coutMoyenJourSquad, parametresDuGabarit, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type Initiative } from '@cadre/domaine'
import { budgetActif, capaciteActive } from '../extensions.ts'
import { tous } from './commun.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

/** Charge et budget d'une initiative tels que la liste les montre ; `null` : non chiffré (jamais 0). */
export type ChiffrageListe = {
  readonly chargeJh: number | null
  readonly build: number | null
  readonly run: number | null
  readonly devise: string | null
}

/**
 * Charge (j·h, extension Capacité) et budget build/run (extension Budget) de chaque initiative, pour la liste (UX-E03-F08). Même calcul que
 * `lireBudgetInitiative` (somme des lots chiffrés, sinon l'initiative ; build saisi, sinon estimé), en une seule lecture des scénarios élus.
 * Sans l'une ou l'autre extension, la valeur correspondante n'est pas calculée ; sans aucune, la table est vide. Rien n'est écrit.
 */
export const chiffragesListe = async (deps: DepsPortefeuilles, initiatives: readonly Initiative[]): Promise<ReadonlyMap<string, ChiffrageListe>> => {
  const avecCharge = capaciteActive(deps)
  const avecBudget = budgetActif(deps)
  const sortie = new Map<string, ChiffrageListe>()
  if (!avecCharge && !avecBudget) return sortie
  const { parametrage } = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
  const durees = new Map<string, number>()
  for (const s of await tous(deps.index, 'scenario', 'elu')) for (const p of s.placements) durees.set(`${s.portefeuille}#${p.lot}`, p.duree)
  for (const ini of initiatives) {
    const portefeuille = parametrage.portefeuilles.find((p) => p.code === ini.portefeuille) ?? null
    const caf = parametresDuGabarit(parametrage.parametresCaf, portefeuille?.gabarits[0] ?? null)
    const params = { coefficientProjet: parametrage.budget.coefficientProjet, joursProductifsTrimestre: caf.joursProductifsTrimestre, coutJourSquad: coutMoyenJourSquad(portefeuille?.coutJourSquad, parametrage.budget.coutJourSquad) }
    const duree = (cle: string, propre: number | null | undefined): number => durees.get(`${ini.portefeuille ?? ''}#${cle}`) ?? propre ?? ini.dureeTrimestres ?? 1
    const charge = (e: { taille: Parameters<typeof chargeJhDe>[0]['taille']; chargeJh: number | null }): number | null => (avecCharge ? chargeJhDe(e, parametrage.parametresCaf) : null)
    const dev = (e: { devParTrimestre: number | null }): number | null => (avecCharge ? e.devParTrimestre : null)
    const chiffrage = chiffrerInitiative({
      propre: { devParTrimestre: dev(ini), chargeJh: charge(ini), trimestres: durees.get(`${ini.portefeuille ?? ''}#${ini.id}`) ?? ini.dureeTrimestres ?? 1 },
      lots: ini.lots.map((l) => ({ devParTrimestre: dev(l), chargeJh: charge(l), trimestres: duree(l.id, l.dureeTrimestres) })),
    }, params)
    const cout = avecBudget ? coutInitiative(ini.valeur.cout, chiffrage.cout) : null
    sortie.set(ini.id, { chargeJh: avecCharge ? chiffrage.chargeJh : null, build: cout?.build ?? null, run: cout?.runAnnuel ?? null, devise: cout?.devise ?? null })
  }
  return sortie
}

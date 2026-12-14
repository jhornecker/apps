import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { placementsDeInitiative } from './lots-dates.ts'
import type { Initiative } from './objets/initiative.ts'
import { indexDe, trimestreDe, type Trimestre } from './temps.ts'

// Calendrier de l'initiative (UX-E20-F06, LLD fiche-initiative-serveur § 2.1 et 2.2) : un début, une durée, une fin **calculée** (jamais stockée).
// Fonctions pures : le début reste rangé dans `demarrage` (initiative datée) ou `dateSouhaitee` (pas encore datée), la durée dans `dureeTrimestres`.

/** Durée minimale et maximale d'une initiative, en trimestres (celles de `DureeTrimestres`). */
export const DUREE_MIN = 1
export const DUREE_MAX = 40

export type CalendrierInitiative = {
  readonly debut: Trimestre | null
  readonly duree: number
  readonly fin: Trimestre | null
  /** Vrai tant que l'initiative n'est pas datée (`demarrage` nul) : le calcul porte sur le trimestre souhaité. */
  readonly provisoire: boolean
  /** Fin du dernier lot quand elle dépasse la fin de l'initiative ; nul sinon. N'avance jamais la fin de l'initiative. */
  readonly lotsFinissentLe: Trimestre | null
}

type InitiativeCalendrier = Pick<Initiative, 'id' | 'statut' | 'demarrage' | 'dateSouhaitee' | 'dureeTrimestres' | 'lots'>

const finDe = (debut: Trimestre | null, duree: number): Trimestre | null => (debut === null ? null : trimestreDe(indexDe(debut) + duree - 1))

/** RG-BUD-07 rendue explicite : début = `demarrage ?? dateSouhaitee` ; durée nulle = un trimestre ; fin = début + durée − 1. */
export const calendrierDe = (i: InitiativeCalendrier): CalendrierInitiative => {
  const debut = i.demarrage ?? i.dateSouhaitee ?? null
  const duree = i.dureeTrimestres ?? DUREE_MIN
  const fin = finDe(debut, duree)
  return { debut, duree, fin, provisoire: i.demarrage === null, lotsFinissentLe: lotsFinissentLe(i, debut, fin) }
}

const lotsFinissentLe = (i: InitiativeCalendrier, debut: Trimestre | null, fin: Trimestre | null): Trimestre | null => {
  if (debut === null || fin === null || i.lots.length === 0) return null
  const placements = Object.values(placementsDeInitiative({ ...i, demarrage: debut }))
  const dernier = Math.max(...placements.map((p) => indexDe(p.debut) + p.duree - 1))
  return placements.length > 0 && dernier > indexDe(fin) ? trimestreDe(dernier) : null
}

/** Fin calculée de l'initiative (RG-CAL-01) : remplace l'ancienne échéance saisie. Nulle tant que l'initiative n'a ni début ni trimestre souhaité. */
export const finCalendrier = (i: Pick<Initiative, 'demarrage' | 'dateSouhaitee' | 'dureeTrimestres'>): Trimestre | null =>
  finDe(i.demarrage ?? i.dateSouhaitee ?? null, i.dureeTrimestres ?? DUREE_MIN)

export type SaisieCalendrier =
  | { readonly mode: 'debut'; readonly debut: Trimestre; readonly duree: number }
  | { readonly mode: 'fin'; readonly fin: Trimestre; readonly duree: number }
  /** Durée tirée du coût de build (RG-CAL-03). */
  | { readonly mode: 'fin'; readonly fin: Trimestre; readonly duree: null }

export type ContexteCalendrier = {
  /** Coût de build de l'initiative (coût total demandé) ; nul : pas chiffrée. */
  readonly build: number | null
  /** Coût trimestriel de l'équipe de l'initiative ; nul : pas de coût renseigné. */
  readonly coutTrimestriel: number | null
  /** Faux : l'initiative n'a pas d'équipe active, la durée ne se déduit pas du budget (Q3). Vrai par défaut. */
  readonly avecEquipe?: boolean
}

const dureeValide = (duree: number): boolean => Number.isInteger(duree) && duree >= DUREE_MIN && duree <= DUREE_MAX

const refus = (e: ErreurMetier): Result<never, ErreurMetier> => err(e)

/**
 * RG-CAL-03 : durée = ⌈ build ÷ coût trimestriel de l'équipe ⌉, ou refus qui dit ce qui manque (RG-CAL-04). Le build est pris à l'euro près, comme il s'affiche :
 * les centimes de l'accompagnement (15 % d'un externe de 1 001 €) n'ajoutent pas un trimestre.
 */
const dureeDepuisBudget = (contexte: ContexteCalendrier): Result<number, ErreurMetier> => {
  if (contexte.avecEquipe === false) return refus({ code: 'calendrier_incomplet', manque: 'duree' })
  if (contexte.build === null || contexte.build <= 0) return refus({ code: 'calendrier_incomplet', manque: 'cout_build' })
  if (contexte.coutTrimestriel === null || contexte.coutTrimestriel <= 0) return refus({ code: 'calendrier_incomplet', manque: 'cout_equipe' })
  return ok(Math.max(DUREE_MIN, Math.ceil(Math.round(contexte.build) / contexte.coutTrimestriel)))
}

/**
 * RG-CAL-01 à 05 : le début et la durée à ranger, d'après ce que l'utilisateur sait. Début + durée : tels quels (la fin en découle) ;
 * fin + durée : début = fin − durée + 1 ; fin sans durée : durée tirée du budget, puis même calcul. Durée hors de 1 à 40 : `duree_hors_bornes`.
 */
export const resoudreCalendrier = (saisie: SaisieCalendrier, contexte: ContexteCalendrier): Result<{ debut: Trimestre; duree: number }, ErreurMetier> => {
  if (saisie.mode === 'debut') {
    return dureeValide(saisie.duree) ? ok({ debut: saisie.debut, duree: saisie.duree }) : refus({ code: 'duree_hors_bornes', duree: saisie.duree })
  }
  const duree = saisie.duree === null ? dureeDepuisBudget(contexte) : ok(saisie.duree)
  if (!duree.ok) return duree
  if (!dureeValide(duree.valeur)) return refus({ code: 'duree_hors_bornes', duree: duree.valeur })
  return ok({ debut: trimestreDe(indexDe(saisie.fin) - duree.valeur + 1), duree: duree.valeur })
}

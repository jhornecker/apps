/**
 * Valeur des initiatives (UX-E08-F03) : contrats de l'aperçu (`GET objets/:id/valeur/apercu`) et de la commande `noterValeur`, brouillon de l'onglet Valeur.
 * Aucune règle : la valeur, le coût du retard, le score, le statut de la porte B et le droit d'écrire viennent du serveur ; ici on range et on sérialise.
 */

import type { Geste } from '~/utils/notation'

export const AXES_VALEUR = ['valeurMetier', 'urgence', 'reductionRisque', 'effetLevier'] as const
export type AxeValeur = (typeof AXES_VALEUR)[number]
/** Natures de la valeur (codes neutres de `valeur.nature`), dans l'ordre de la maquette. */
export const NATURES_VALEUR = ['gain_financier', 'cout_evite', 'risque_reduit', 'reglementaire', 'productivite', 'croissance', 'qualitatif'] as const

export type NotesValeurApi = Record<AxeValeur, number | null>
export type NiveauValeurApi = { valeur: number | null; notes: NotesValeurApi; comptees: number; total: number }
export type StatutAttenduApi = 'fourni' | 'partiel' | 'non_demarre'
/** `remplirAssistant` (UX-E13-F07) : « Remplir avec l'assistant », permis ou refusé avec sa raison (`assistant_inactif`, `role`, `qualification_vide`) ; libellés `notation.geste.raison.<code>`. */
export type ApercuValeurApi = { niveau: NiveauValeurApi; coutDuRetard: number | null; score: number | null; valeurDeclaree: StatutAttenduApi; modifiable: boolean; remplirAssistant: Geste }
/** Détail de la ligne « Valeur déclarée » de la porte B (`ValidationVue.valeurDeclaree`, RG-VPB-05). */
export type ValeurDeclareeApi = { valeur: number | null; comptees: number; total: number; decrite: boolean }

/** Ce que l'onglet lit de l'initiative (fiche brute) : les notes du WSJF, la nature et la valeur attendue. */
export type InitiativeValeur = {
  wsjf?: (Partial<NotesValeurApi> & { taille?: number | null }) | null
  valeur?: { nature?: readonly string[]; valeurAttendue?: string | null } | null
}

/** Brouillon local de l'onglet (RG-OVA-05) : une note ou une taille vide (`null`) est effacée. La taille est l'une de 1, 2, 3, 5, 8 (`ECHELLE_TAILLE`). */
export type BrouillonValeur = { notes: NotesValeurApi; taille: number | null; nature: string[]; valeurAttendue: string }

export const brouillonValeurDe = (i: InitiativeValeur): BrouillonValeur => ({
  notes: Object.fromEntries(AXES_VALEUR.map((a) => [a, i.wsjf?.[a] ?? null])) as NotesValeurApi,
  taille: i.wsjf?.taille ?? null,
  nature: [...(i.valeur?.nature ?? [])],
  valeurAttendue: i.valeur?.valeurAttendue ?? '',
})

/** Paramètres de l'aperçu : les quatre notes et la taille du brouillon (chaîne vide = effacée). */
export const parametresApercuValeur = (b: BrouillonValeur): string =>
  new URLSearchParams([...AXES_VALEUR.map((a) => [a, b.notes[a] === null ? '' : String(b.notes[a])]), ['taille', b.taille === null ? '' : String(b.taille)]]).toString()

/** Corps de `noterValeur` : les quatre notes, la taille (`null` : effacée), les natures et la valeur attendue (vide : effacée). */
export const corpsNoterValeur = (id: string, b: BrouillonValeur) => ({
  id,
  ...b.notes,
  taille: b.taille,
  nature: [...b.nature],
  valeurAttendue: b.valeurAttendue.trim() === '' ? null : b.valeurAttendue,
})

/** Bascule d'une nature dans la liste (puces à choix multiple), dans l'ordre de `NATURES_VALEUR`. */
export const basculerNature = (natures: readonly string[], code: string): string[] =>
  natures.includes(code) ? natures.filter((n) => n !== code) : NATURES_VALEUR.filter((n) => n === code || natures.includes(n))

/**
 * Démarrage décidé d'une initiative (UX-E03-F08) : ce module ne fait que le sens d'affichage (tri, libellé, compte rendu, annulation).
 * Le serveur décide et valide ; il rend l'issue de chaque initiative (`modifiee`, `inchangee`, `refusee` avec son motif).
 */
export const OPTIONS_DEMARRAGE = ['T1', 'T2', 'T3', 'T4', 'annee_suivante'] as const
export type OptionDemarrage = (typeof OPTIONS_DEMARRAGE)[number]

export const ANNEE_SUIVANTE = 'annee_suivante'

export type ResultatDemarrageApi = {
  id: string
  issue: 'modifiee' | 'inchangee' | 'refusee'
  code: 'role_insuffisant' | 'objet_introuvable' | 'initiative_demarree' | 'ecriture' | null
  /** Valeur d'avant : de quoi annuler. */
  avant: string | null
}

/** Clé de tri chronologique : `2026-T2` avant `2026-T3` ; « année suivante » = T1 de l'année suivante ; vide : `null` (toujours en bas). */
export const cleTriDemarrage = (valeur: string | number | null | undefined, anneeCourante: number): number | null => {
  if (valeur === null || valeur === undefined || valeur === '') return null
  if (valeur === ANNEE_SUIVANTE) return (anneeCourante + 1) * 4
  const m = /^(\d{4})-T([1-4])$/.exec(String(valeur))
  return m === null ? null : Number(m[1]) * 4 + Number(m[2]) - 1
}

/** Clé de tri de la priorité : les P1 classées par rang, puis les P1 non classées, puis P2, puis P3. */
export const cleTriPriorite = (priorite: string | number | null | undefined, rang: string | number | null | undefined): number | null => {
  if (priorite === 'p1') return typeof rang === 'number' ? rang : 100_000
  if (priorite === 'p2') return 200_000
  if (priorite === 'p3') return 300_000
  return null
}

export type CompteRendu = { modifiees: number; inchangees: number; refusees: number; motifs: readonly string[] }

/** Compte rendu d'une application en masse ; `motifs` : les motifs de refus distincts (jamais un refus muet). */
export const compteRendu = (resultats: readonly ResultatDemarrageApi[]): CompteRendu => ({
  modifiees: resultats.filter((r) => r.issue === 'modifiee').length,
  inchangees: resultats.filter((r) => r.issue === 'inchangee').length,
  refusees: resultats.filter((r) => r.issue === 'refusee').length,
  motifs: [...new Set(resultats.flatMap((r) => (r.code === null ? [] : [r.code])))],
})

/** Annulation : les initiatives écrites retrouvent leur valeur d'avant, regroupées par valeur (un appel par valeur). */
export const groupesAnnulation = (resultats: readonly ResultatDemarrageApi[]): readonly { demarrage: string | null; ids: string[] }[] => {
  const groupes = new Map<string | null, string[]>()
  for (const r of resultats) if (r.issue === 'modifiee') groupes.set(r.avant, [...(groupes.get(r.avant) ?? []), r.id])
  return [...groupes.entries()].map(([demarrage, ids]) => ({ demarrage, ids }))
}

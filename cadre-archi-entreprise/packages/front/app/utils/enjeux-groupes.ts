import type { ArbreEnjeuxApi } from '~/api/enjeux.types'

/** Enjeux d'une liste d'identifiants regroupés par enjeu stratégique ; ceux qui n'ont pas de stratégique sont dans un groupe sans titre. */
export type GroupeEnjeux = { strategique: string | null; enjeux: { id: string; titre: string }[] }
export const grouperParStrategique = (arbre: ArbreEnjeuxApi | null, ids: readonly string[]): GroupeEnjeux[] => {
  const groupes = new Map<string | null, GroupeEnjeux>()
  const ajouter = (cle: string | null, e: { id: string; titre: string }): void => {
    const g = groupes.get(cle) ?? { strategique: cle, enjeux: [] }
    g.enjeux.push(e)
    groupes.set(cle, g)
  }
  for (const id of ids) {
    const strategique = arbre?.strategiques.find((s) => s.id === id)
    if (strategique !== undefined) {
      ajouter(strategique.titre, { id, titre: strategique.titre })
      continue
    }
    const parent = arbre?.strategiques.find((s) => s.operationnels.some((o) => o.id === id))
    const operationnel = parent?.operationnels.find((o) => o.id === id) ?? arbre?.nonRattaches.find((o) => o.id === id)
    ajouter(parent?.titre ?? null, { id, titre: operationnel?.titre ?? id })
  }
  return [...groupes.values()].sort((a, b) => (a.strategique === null ? 1 : 0) - (b.strategique === null ? 1 : 0))
}

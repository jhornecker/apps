import { reactive } from 'vue'
import { useApiObjets } from '~/api/objets'

/**
 * Le titre court d'objets cités par identifiant (initiatives d'une décision, séance) : lu une fois par fiche, `titre(id)` rend l'identifiant tant que le titre n'est pas là.
 * Aucun calcul ici : le titre est celui que le serveur sert pour la fiche.
 */
export const useTitresObjets = () => {
  const api = useApiObjets()
  const titres = reactive<Record<string, string>>({})
  const date = reactive<Record<string, string>>({})
  const charger = async (ids: readonly string[]): Promise<void> => {
    await Promise.all(ids.filter((id) => titres[id] === undefined).map(async (id) => {
      try {
        const o = (await api.lireFiche({ id })).objet
        titres[id] = String(o['titre'] ?? id)
        const d = o['date'] ?? o['dateSeance']
        if (typeof d === 'string') date[id] = d
      } catch { titres[id] = id }
    }))
  }
  const titre = (id: string): string => titres[id] ?? id
  return { charger, titre, date }
}

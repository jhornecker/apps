import { ref } from 'vue'
import { useApiObjets } from '~/api/objets'
import type { TagsParc } from '~/utils/tags'

type Resume = { id: string; tags?: readonly unknown[] }
/**
 * Tags de toutes les initiatives visibles de l'utilisateur : la liste `objets?type=initiative` les porte (une seule lecture ; le serveur n'envoie que les initiatives
 * qu'il a le droit de voir). Partagé par la carte « Tags », la liste et le Paramétrage ; `recharger` après une écriture.
 */
const parc = ref<TagsParc>({})
const etat = ref<'vide' | 'chargement' | 'pret' | 'erreur'>('vide')
let enCours: Promise<void> | undefined

export const useTagsParc = () => {
  const api = useApiObjets()
  const charger = async (force = false): Promise<void> => {
    if (!force && etat.value === 'pret') return
    if (enCours !== undefined) return enCours
    etat.value = 'chargement'
    enCours = (async () => {
      try {
        const lignes = await api.listerObjets<Resume>({ type: 'initiative' })
        parc.value = Object.fromEntries(lignes.map((l) => [l.id, (l.tags ?? []).filter((x): x is string => typeof x === 'string')]))
        etat.value = 'pret'
      } catch {
        etat.value = 'erreur'
      } finally {
        enCours = undefined
      }
    })()
    return enCours
  }
  return { parc, etat, charger, recharger: () => charger(true) }
}

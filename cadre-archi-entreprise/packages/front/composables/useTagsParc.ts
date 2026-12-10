import { ref } from 'vue'
import type { FicheApi } from '~/utils/fiches/types'
import type { TagsParc } from '~/utils/tags'

type Resume = { id: string }
/**
 * Tags de toutes les initiatives visibles de l'utilisateur : la liste d'abord (le serveur n'envoie que celles qu'il a le droit de voir), puis la fiche de chacune
 * (la liste des initiatives n'expose pas encore `tags` : à remplacer par une colonne serveur, voir la conception à venir). Partagé par la carte « Tags »,
 * la liste et le Paramétrage ; `recharger` après une écriture.
 */
const parc = ref<TagsParc>({})
const etat = ref<'vide' | 'chargement' | 'pret' | 'erreur'>('vide')
let enCours: Promise<void> | undefined

export const useTagsParc = () => {
  const api = useApi()
  const charger = async (force = false): Promise<void> => {
    if (!force && etat.value === 'pret') return
    if (enCours !== undefined) return enCours
    etat.value = 'chargement'
    enCours = (async () => {
      try {
        const lignes = await api.lire<Resume[]>('objets?type=initiative')
        const fiches = await Promise.all(lignes.map((l) => api.lire<FicheApi>(`objets/${encodeURIComponent(l.id)}`).catch(() => undefined)))
        const sortie: Record<string, readonly string[]> = {}
        fiches.forEach((f, i) => {
          const id = lignes[i]?.id
          if (id === undefined || f === undefined) return
          const tags = f.objet['tags']
          sortie[id] = Array.isArray(tags) ? tags.filter((x): x is string => typeof x === 'string') : []
        })
        parc.value = sortie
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

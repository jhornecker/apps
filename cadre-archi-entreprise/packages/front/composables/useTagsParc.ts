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
/** Empreinte de chaque initiative lue : une réécriture la renvoie à `modifierObjet`, qui refuse si l'initiative a changé depuis (pas d'écrasement silencieux). */
const empreintes = ref<Readonly<Record<string, string>>>({})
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
        const versions: Record<string, string> = {}
        fiches.forEach((f, i) => {
          const id = lignes[i]?.id
          if (id === undefined || f === undefined) return
          const tags = f.objet['tags']
          sortie[id] = Array.isArray(tags) ? tags.filter((x): x is string => typeof x === 'string') : []
          if (f.empreinte !== undefined) versions[id] = f.empreinte
        })
        parc.value = sortie
        empreintes.value = versions
        etat.value = 'pret'
      } catch {
        etat.value = 'erreur'
      } finally {
        enCours = undefined
      }
    })()
    return enCours
  }
  return { parc, empreintes, etat, charger, recharger: () => charger(true) }
}

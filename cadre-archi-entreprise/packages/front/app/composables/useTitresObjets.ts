import { computed, reactive, watch } from 'vue'
import { useApiObjets } from '~/api/objets'
import { titreLisible } from '~/utils/dates'
import { decouperIds } from '~/utils/ids'

/**
 * Le titre court d'objets cités par identifiant (initiatives d'une décision, séance) : lu une fois, `titre(id)` rend l'identifiant tant que le titre n'est pas là.
 * Aucun calcul ici : le titre est celui que le serveur sert pour la fiche. Le cache est partagé : une liste de cent lignes ne relit pas cent fois la même initiative.
 */
const titres = reactive<Record<string, string>>({})
const date = reactive<Record<string, string>>({})
const enCours = new Set<string>()

export const useTitresObjets = () => {
  let api: ReturnType<typeof useApiObjets> | null = null
  const charger = async (ids: readonly string[]): Promise<void> => {
    /** Au plus 40 lectures par appel : une longue liste ne lance pas une lecture par ligne (les suivantes restent en identifiant seul). */
    const manquants = [...new Set(ids)].filter((id) => titres[id] === undefined && !enCours.has(id)).slice(0, 40)
    if (manquants.length === 0) return
    try { api ??= useApiObjets() } catch { return }
    const a = api
    await Promise.all(manquants.map(async (id) => {
      enCours.add(id)
      try {
        const o = (await a.lireFiche({ id })).objet
        titres[id] = String(o['titre'] ?? id)
        const d = o['date'] ?? o['dateSeance']
        if (typeof d === 'string') date[id] = d
      } catch { titres[id] = id } finally { enCours.delete(id) }
    }))
  }
  const titre = (id: string): string => titres[id] ?? id
  return { charger, titre, date }
}

/** Règle « on garde les codes mais avec leur libellé » : chaque code cité dans un titre (hors `propre`) est suivi du titre de l'objet cité, dates ISO lisibles. */
export const useTitreAvecLibelles = (propre: () => string, titre: () => string) => {
  const cites = useTitresObjets()
  const ids = computed(() => decouperIds(titre()).filter((m) => m.id && m.texte !== propre()).map((m) => m.texte))
  watch(ids, (liste) => { void cites.charger(liste) }, { immediate: true })
  return computed(() => decouperIds(titreLisible(titre())).map((m) => (m.id && m.texte !== propre() && cites.titre(m.texte) !== m.texte ? `${m.texte} ${cites.titre(m.texte)}` : m.texte)).join(''))
}

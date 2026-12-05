import { ref } from 'vue'
import { ongletFiche, type OngletFiche } from '~/utils/fiche-arbitrage'

/**
 * Fiche d'arbitrage commune (UX-E04-F07) : quelle initiative est ouverte et sur quel onglet. Une seule instance, montée par `pages/arbitrage.vue`,
 * que toute vue ouvre par `ouvrir(id, onglet)`. L'état se lit et s'écrit dans la requête de l'URL (`?fiche=INI-009&onglet=detail`) : lien
 * partageable, retour arrière qui la ferme. Aucune règle ici : l'onglet courant seulement.
 */
export const useFicheArbitrage = () => {
  const initiative = ref<string | null>(null)
  const onglet = ref<OngletFiche>('arbitrer')
  const ouvrir = (id: string, vers: OngletFiche = 'arbitrer'): void => {
    initiative.value = id
    onglet.value = vers
  }
  const fermer = (): void => {
    initiative.value = null
  }
  /** Les paramètres d'URL de la fiche : aucun quand elle est fermée. */
  const requete = (): Record<string, string> => (initiative.value === null ? {} : { fiche: initiative.value, onglet: onglet.value })
  const depuisRequete = (q: Record<string, unknown>): void => {
    const id = q['fiche']
    initiative.value = typeof id === 'string' && /^INI-\d{3,}$/.test(id) ? id : null
    onglet.value = ongletFiche(q['onglet'])
  }
  return { initiative, onglet, ouvrir, fermer, requete, depuisRequete }
}

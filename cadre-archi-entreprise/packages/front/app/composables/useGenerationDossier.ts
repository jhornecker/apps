import { computed, ref } from 'vue'

/**
 * Génération d'un dossier de porte en cours, partagée entre l'onglet Gouvernance (qui la lance) et l'onglet Documents (qui doit
 * l'afficher puis se rafraîchir sans rechargement de la page). L'état vit côté client : la commande du serveur est synchrone.
 */
const enCours = ref<Record<string, string>>({})
const aRelire = ref<Record<string, boolean>>({})

export const useGenerationDossier = (id: () => string) => ({
  porteEnCours: computed(() => enCours.value[id()] ?? null),
  /** Vrai quand une génération s'est terminée et que la liste des documents n'a pas encore été relue. */
  aRelire: computed(() => aRelire.value[id()] === true),
  /** La liste des documents vient d'être relue. */
  relue: (): void => { aRelire.value = { ...aRelire.value, [id()]: false } },
  /** Exécute la génération en la signalant ; la fin est signalée même en cas d'échec. */
  suivre: async <T>(porte: string, tache: () => Promise<T>): Promise<T> => {
    const cle = id()
    enCours.value = { ...enCours.value, [cle]: porte }
    try {
      return await tache()
    } finally {
      enCours.value = Object.fromEntries(Object.entries(enCours.value).filter(([k]) => k !== cle))
      aRelire.value = { ...aRelire.value, [cle]: true }
    }
  },
})

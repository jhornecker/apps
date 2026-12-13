import { computed, ref, watch } from 'vue'
import { useApiChat } from '~/api/chat'
import type { ClasseLigneMasseApi, LigneMasseApi, MasseVueApi, PageLignesMasseApi } from '~/utils/chat'

/** Filtre par classe de ligne (celles que le serveur sert) ; `toutes` n'envoie aucun filtre. */
export type FiltreLignes = 'toutes' | ClasseLigneMasseApi

type Entree = {
  conversation: () => string
  proposition: () => string
  masse: () => MasseVueApi
  /** Change quand la proposition change (état, lignes traitées, bilan) : une page lue à part se relit. */
  version: () => string
}

/**
 * Pages de lignes d'une masse (UX-E13-L4, F08). La première page, sans filtre, est celle de la proposition (déjà dans la conversation) ; toute autre page,
 * ou tout filtre, se lit par `GET chat/conversations/:id/propositions/:proposition/lignes?page=&issue=` (client `chat`). **La dernière réponse gagne** : une lecture
 * lancée avant celle-ci et revenue après est jetée. Le serveur range (refusées, modifiées, inchangées ; en échec d'abord après le « oui ») et compte : le
 * front n'ordonne ni ne compte rien.
 */
export const useLignesMasse = (entree: Entree) => {
  const { lireLignesMasse } = useApiChat()
  const page = ref(1)
  const filtre = ref<FiltreLignes>('toutes')
  const distante = ref<PageLignesMasseApi | null>(null)
  const enCours = ref(false)
  const erreur = ref(false)
  let appel = 0

  const depuisProposition = computed(() => page.value === 1 && filtre.value === 'toutes')
  const lignes = computed<readonly LigneMasseApi[]>(() => (depuisProposition.value ? entree.masse().lignes : (distante.value?.lignes ?? [])))
  const pages = computed(() => (depuisProposition.value ? entree.masse().pages : (distante.value?.pages ?? 1)))
  const total = computed(() => (depuisProposition.value ? entree.masse().effectifs.toutes : (distante.value?.total ?? 0)))

  const charger = async (): Promise<void> => {
    const numero = ++appel
    enCours.value = true
    erreur.value = false
    try {
      const rendue = await lireLignesMasse({ conversation: entree.conversation(), proposition: entree.proposition(), page: page.value, ...(filtre.value === 'toutes' ? {} : { issue: filtre.value }) })
      if (numero !== appel) return
      distante.value = rendue
      // Le filtre a rétréci depuis la dernière lecture : on revient à la dernière page qui existe.
      if (rendue.page > rendue.pages) {
        page.value = rendue.pages
        await charger()
      }
    } catch {
      if (numero === appel) erreur.value = true
    } finally {
      if (numero === appel) enCours.value = false
    }
  }

  const relire = async (): Promise<void> => {
    if (depuisProposition.value) {
      appel++
      enCours.value = false
      erreur.value = false
      return
    }
    await charger()
  }
  const aller = async (cible: number): Promise<void> => {
    const borne = Math.min(Math.max(1, cible), pages.value)
    if (borne === page.value) return
    page.value = borne
    await relire()
  }
  const filtrer = async (cible: FiltreLignes): Promise<void> => {
    if (cible === filtre.value) return
    filtre.value = cible
    page.value = 1
    distante.value = null
    await relire()
  }
  watch(entree.version, () => {
    if (!depuisProposition.value) void charger()
  })

  return { page, filtre, lignes, pages, total, enCours, erreur, aller, filtrer, relire }
}

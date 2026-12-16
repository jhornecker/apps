import { inject, provide, watch } from 'vue'
import { useApiChat } from '~/api/chat'
import { fournirContextePage } from '~/composables/useContextePage'
import { sujetDeContexte } from '~/utils/contexte-page'
import { creerSessionChat, type SessionChat } from '~/utils/chat-session'

const CLE = Symbol('chat')
/** Délai laissé à la nouvelle page pour déclarer son contexte après le départ de l'ancienne. */
const DELAI_PAGE_POSEE_MS = 150

/**
 * L'état du panneau (ouvert, dernière conversation) est mémorisé **par onglet** (`sessionStorage`) : avec `localStorage`, tous les onglets du même
 * navigateur le partageaient, et un onglet s'ouvrait seul sur la conversation d'un autre (rapport Haiku 3, M2). Le serveur, lui, ne sert jamais la
 * conversation d'un autre utilisateur. Le stockage peut manquer ou lever (navigation privée, stockage bloqué) : l'état n'est alors pas mémorisé.
 */
const stockageSur = (): Storage | undefined => {
  try {
    return globalThis.window.sessionStorage
  } catch {
    return undefined
  }
}

/**
 * Crée la session du chat et la fournit aux composants du panneau. Appelé une fois par le layout : la session vit avec lui
 * (aucun état partagé entre requêtes côté serveur, rien n'est chargé avant le montage dans le navigateur).
 */
export const fournirChat = (): SessionChat => {
  const page = fournirContextePage()
  const route = useRoute()
  const session = creerSessionChat({
    contexte: () => page.courant.value?.declaration.contexte ?? { page: 'autre' },
    chemin: () => route.path,
    signaler: (objet) => { page.enregistre.value = { objet, n: page.enregistre.value.n + 1 } },
    api: useApiChat(),
    stockage: import.meta.client ? stockageSur() : undefined,
  })
  // Entre deux pages, l'ancienne retire sa déclaration avant que la nouvelle pose la sienne : le contexte passe un instant par « autre ».
  // On attend donc que la page soit posée (court délai) avant de comparer : c'est la session qui relit le sujet au moment de décider.
  let attente: ReturnType<typeof setTimeout> | undefined
  watch(() => sujetDeContexte(page.courant.value?.declaration.contexte ?? { page: 'autre' }, route.path), () => {
    if (attente !== undefined) clearTimeout(attente)
    attente = setTimeout(() => { attente = undefined; session.surChangementDePage() }, DELAI_PAGE_POSEE_MS)
  })
  provide(CLE, session)
  return session
}

export const useChat = (): SessionChat => {
  const session = inject<SessionChat | undefined>(CLE, undefined)
  if (session === undefined) throw new Error('chat_non_fourni')
  return session
}

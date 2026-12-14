import { inject, provide, watch } from 'vue'
import { useApiChat } from '~/api/chat'
import { fournirContextePage } from '~/composables/useContextePage'
import { sujetDeContexte } from '~/utils/contexte-page'
import { creerSessionChat, type SessionChat } from '~/utils/chat-session'

const CLE = Symbol('chat')

/** `localStorage` peut manquer ou lever (navigation privée, stockage bloqué) : l'état n'est alors simplement pas mémorisé. */
const stockageSur = (): Storage | undefined => {
  try {
    return globalThis.window.localStorage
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
  const session = creerSessionChat({
    contexte: () => page.courant.value?.declaration.contexte ?? { page: 'autre' },
    signaler: (objet) => { page.enregistre.value = { objet, n: page.enregistre.value.n + 1 } },
    api: useApiChat(),
    stockage: import.meta.client ? stockageSur() : undefined,
  })
  // Entre deux pages, l'ancienne retire sa déclaration avant que la nouvelle pose la sienne : le contexte passe un instant par « autre ».
  // On ne réagit donc qu'à une page qui déclare un sujet ; une page sans déclaration est traitée à l'ouverture du panneau et à l'envoi.
  watch(() => sujetDeContexte(page.courant.value?.declaration.contexte ?? { page: 'autre' }), (sujet) => {
    if (sujet !== 'autre') session.surChangementDePage()
  })
  provide(CLE, session)
  return session
}

export const useChat = (): SessionChat => {
  const session = inject<SessionChat | undefined>(CLE, undefined)
  if (session === undefined) throw new Error('chat_non_fourni')
  return session
}

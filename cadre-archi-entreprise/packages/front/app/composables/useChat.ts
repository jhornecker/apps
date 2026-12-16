import { inject, provide, watch } from 'vue'
import { useApiChat } from '~/api/chat'
import { fournirContextePage } from '~/composables/useContextePage'
import { sujetDeContexte } from '~/utils/contexte-page'
import { creerSessionChat, type SessionChat } from '~/utils/chat-session'

const CLE = Symbol('chat')
/** Délai laissé à la nouvelle page pour déclarer son contexte après le départ de l'ancienne. */
const DELAI_PAGE_POSEE_MS = 150

/** Navigateur : `localStorage` (partagé par les onglets) et `sessionStorage` (propre à l'onglet) peuvent manquer ou lever : l'état n'est alors pas mémorisé. */
const stockage = (nom: 'localStorage' | 'sessionStorage'): Storage | undefined => {
  try {
    return globalThis.window[nom]
  } catch {
    return undefined
  }
}
const lireJson = (brut: string | null | undefined): Record<string, unknown> => {
  try {
    const v: unknown = brut === null || brut === undefined ? {} : JSON.parse(brut)
    return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
/**
 * État du panneau (rapport Haiku 3 M2, scan E1) : seule la préférence « ouvert ou fermé » est partagée entre les onglets (`localStorage`) ; la conversation en cours et son
 * sujet restent propres à l'onglet (`sessionStorage`). Avant, tout était partagé : un onglet s'ouvrait sur la conversation d'un autre. Le serveur, lui, ne sert jamais la
 * conversation d'un autre utilisateur.
 */
export const stockagePanneau = (partage: Pick<Storage, 'getItem' | 'setItem'> | undefined, onglet: Pick<Storage, 'getItem' | 'setItem'> | undefined): Pick<Storage, 'getItem' | 'setItem'> => ({
  getItem: (cle) => {
    const p = lireJson(partage?.getItem(cle))
    const o = lireJson(onglet?.getItem(cle))
    return JSON.stringify({ ouvert: p['ouvert'] === true, conversation: o['conversation'] ?? null, ...(o['sujet'] === undefined ? {} : { sujet: o['sujet'] }) })
  },
  setItem: (cle, valeur) => {
    const v = lireJson(valeur)
    partage?.setItem(cle, JSON.stringify({ ouvert: v['ouvert'] === true }))
    onglet?.setItem(cle, JSON.stringify({ conversation: v['conversation'] ?? null, ...(v['sujet'] === undefined ? {} : { sujet: v['sujet'] }) }))
  },
})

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
    stockage: import.meta.client ? (stockagePanneau(stockage('localStorage'), stockage('sessionStorage')) as Storage) : undefined,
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

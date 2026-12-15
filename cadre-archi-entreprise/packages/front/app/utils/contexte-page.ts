/**
 * Contexte de la page affichée (UX-E13-L1, F01) : ce que la page déclare à l'assistant (`ContextePageApi`, envoyé avec chaque message,
 * revalidé par le serveur) et ce que le bandeau en dit à l'utilisateur (`VueContexte`, déjà traduit par la page : libellé d'onglet, de rubrique).
 * Logique pure : aucune lecture de la page elle-même, aucun texte libre n'est envoyé.
 */
import type { ContextePageApi } from '~/utils/chat'

export type VueContexte =
  | { genre: 'fiche'; objet: string; onglet: string | null }
  | { genre: 'liste'; rubrique: string; nombre: number; filtres: number }
  | { genre: 'campagne'; campagne: string }
  | { genre: 'autre' }

export type DeclarationPage = { contexte: ContextePageApi; vue: VueContexte }

/** Page sans objet : le serveur ne prend aucun sujet par défaut, l'utilisateur nomme l'objet. */
export const PAGE_AUTRE: DeclarationPage = { contexte: { page: 'autre' }, vue: { genre: 'autre' } }

/** Fiche : l'objet et l'onglet ouvert (`onglet` : code de l'URL, `libelleOnglet` : son libellé traduit, pour le bandeau). */
export const declarationFiche = (objet: string, onglet: string, libelleOnglet: string | null): DeclarationPage => ({
  contexte: onglet === '' ? { page: 'fiche', objet } : { page: 'fiche', objet, onglet },
  vue: { genre: 'fiche', objet, onglet: libelleOnglet },
})

/** Liste : le type, le statut et les filtres renseignés (les vides sont retirés), et le nombre de lignes affichées. */
export const declarationListe = (a: { type: string; rubrique: string; statut: string; filtres: Readonly<Record<string, string>>; nombre: number }): DeclarationPage => {
  const filtres = Object.fromEntries(Object.entries(a.filtres).map(([k, v]) => [k, v.trim()] as const).filter(([, v]) => v !== ''))
  const n = Object.keys(filtres).length
  return {
    contexte: { page: 'liste', type: a.type, ...(a.statut === '' ? {} : { statut: a.statut }), ...(n === 0 ? {} : { filtres }) },
    vue: { genre: 'liste', rubrique: a.rubrique, nombre: a.nombre, filtres: n + (a.statut === '' ? 0 : 1) },
  }
}

/** Campagne budgétaire : son identifiant (`EXE-2027-T1`). */
export const declarationCampagne = (campagne: string): DeclarationPage => ({ contexte: { page: 'campagne', campagne }, vue: { genre: 'campagne', campagne } })

/** Clé de traduction du bandeau (le composant ajoute les liens d'ID et les séparateurs). */
export const cleContexte = (vue: VueContexte): string => {
  switch (vue.genre) {
    case 'fiche': return vue.onglet === null ? 'chat.contexte.fiche_seule' : 'chat.contexte.fiche'
    case 'liste': return 'chat.contexte.liste'
    case 'campagne': return 'chat.contexte.campagne'
    case 'autre': return 'chat.contexte.aucun'
  }
}

/**
 * Clé de sujet d'une page : ce qui fait qu'une conversation « parle de la même chose ». Fiche : l'objet (l'onglet ne compte pas) ;
 * liste : le type ; campagne : son identifiant ; sinon `autre`.
 */
export const sujetDeContexte = (c: ContextePageApi, chemin?: string): string => {
  switch (c.page) {
    case 'fiche': return `fiche:${c.objet}`
    case 'liste': return `liste:${c.type}`
    case 'campagne': return `campagne:${c.campagne}`
    // Une page sans objet ni liste (Roadmap, Capacités, Portefeuilles…) est un sujet à elle seule : son chemin, sans la requête.
    default: return chemin === undefined ? 'autre' : `autre:${chemin}`
  }
}

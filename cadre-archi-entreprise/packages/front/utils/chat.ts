/**
 * Chat assistant (L3-E01) : types du contrat d'API (le front n'importe pas le domaine), analyse du flux SSE, mémorisation de
 * l'état du panneau. Logique pure : testée sans navigateur.
 */

export type BlocQuestion = { type: 'question'; question: string; choix: readonly string[] }
export type BlocProposition = { type: 'proposition'; proposition: string }
export type BlocChat = BlocQuestion | BlocProposition

export type MessageVueApi =
  | { role: 'utilisateur'; date: string; texte: string; fichiers: readonly string[] }
  | { role: 'assistant'; date: string; texte: string; outils: readonly string[]; blocs: readonly BlocChat[]; coupee: boolean }

export type FichierVueApi = { id: string; nom: string; format: string; taille: number; caracteres: number; deposeLe: string }

export type ChampSynthese = { nom: string; valeur: string; genre: 'texte' | 'texte_long' | 'choix' | 'nombre' | 'liste'; choix?: readonly string[]; obligatoire: boolean }
export type ObjetSynthese = {
  cle: string
  type: string
  titre: string
  champs: readonly ChampSynthese[]
  liens: readonly { type: string; cible: string; titre: string | null }[]
  defauts: readonly { nom: string; valeur: string }[]
  avertissements: readonly { code: string; detail?: string }[]
}
export type PropositionVueApi = {
  id: string
  creeLe: string
  expireLe: string
  statut: 'en_attente' | 'en_cours' | 'executee' | 'echec' | 'annulee' | 'remplacee' | 'expiree'
  fondeeSurDonnees: boolean
  synthese: readonly ObjetSynthese[]
  resultat: readonly { cle: string; id: string }[]
  erreur: { code: string; chemin?: string; detail?: string; cle?: string } | null
  jeton: string | null
  /** Faux pour une collecte (UX-E11) : le classeur fait foi. */
  modifiable: boolean
  /** Collecte en masse (UX-E11) : classeur déposé et lignes par issue ; nulle pour une création proposée. */
  collecte: { fichier: string; comptes: { cree: number; mis_a_jour: number; inchange: number; erreur: number } } | null
}

export type ConversationVueApi = {
  id: string
  titre: string
  creeLe: string
  modifieLe: string
  enCours: boolean
  messages: readonly MessageVueApi[]
  fichiers: readonly FichierVueApi[]
  propositions: readonly PropositionVueApi[]
}
export type ResumeConversationApi = { id: string; titre: string; modifieLe: string; messages: number }
export type EtatChatApi = { actif: boolean; limites: { messageCaracteres: number; messagesUtilisateur: number; fichiers: number; conversations: number } }

/** Événements du flux (miroir de `EvenementChat` côté serveur). */
export type EvenementFlux =
  | { type: 'debut'; conversation: string }
  | { type: 'outil'; nom: string; statut: 'en_cours' | 'ok' | 'erreur' | 'refuse' }
  | { type: 'texte'; fragment: string }
  | { type: 'question'; question: string; choix: readonly string[] }
  | { type: 'proposition'; proposition: string }
  | { type: 'fin'; degrade: boolean }
  | { type: 'erreur'; code: string }

const estChaine = (v: unknown): v is string => typeof v === 'string'

/** Valide un événement lu dans le flux : une forme inattendue est ignorée, jamais interprétée. */
export const lireEvenement = (brut: unknown): EvenementFlux | undefined => {
  if (typeof brut !== 'object' || brut === null) return undefined
  const e = brut as Record<string, unknown>
  switch (e['type']) {
    case 'debut':
      return estChaine(e['conversation']) ? { type: 'debut', conversation: e['conversation'] } : undefined
    case 'outil':
      return estChaine(e['nom']) && ['en_cours', 'ok', 'erreur', 'refuse'].includes(String(e['statut'])) ? { type: 'outil', nom: e['nom'], statut: e['statut'] as 'ok' } : undefined
    case 'texte':
      return estChaine(e['fragment']) ? { type: 'texte', fragment: e['fragment'] } : undefined
    case 'question':
      return estChaine(e['question']) && Array.isArray(e['choix']) ? { type: 'question', question: e['question'], choix: e['choix'].filter(estChaine) } : undefined
    case 'proposition':
      return estChaine(e['proposition']) ? { type: 'proposition', proposition: e['proposition'] } : undefined
    case 'fin':
      return { type: 'fin', degrade: e['degrade'] === true }
    case 'erreur':
      return estChaine(e['code']) ? { type: 'erreur', code: e['code'] } : undefined
    default:
      return undefined
  }
}

/**
 * Analyseur incrémental de Server-Sent Events : on lui donne les morceaux décodés au fil de l'eau, il rend les événements complets.
 * Les commentaires (`: ping`) et les blocs mal formés sont ignorés.
 */
export const creerAnalyseurSse = (): ((morceau: string) => EvenementFlux[]) => {
  let tampon = ''
  return (morceau) => {
    tampon += morceau.replaceAll('\r\n', '\n')
    const evenements: EvenementFlux[] = []
    for (let i = tampon.indexOf('\n\n'); i >= 0; i = tampon.indexOf('\n\n')) {
      const bloc = tampon.slice(0, i)
      tampon = tampon.slice(i + 2)
      const donnees = bloc.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).replace(/^ /, '')).join('\n')
      if (donnees === '') continue
      try {
        const e = lireEvenement(JSON.parse(donnees))
        if (e !== undefined) evenements.push(e)
      } catch {
        // Bloc illisible : ignoré.
      }
    }
    return evenements
  }
}

// --- État du panneau mémorisé -------------------------------------------------------------------------------------

export const CLE_STOCKAGE_CHAT = 'cadre_chat'
export type EtatPanneau = { ouvert: boolean; conversation: string | null }

/** Lecture tolérante : le stockage peut manquer ou lever (navigation privée, stockage bloqué) ; valeur par défaut alors. */
export const lireEtatPanneau = (stockage: Pick<Storage, 'getItem'> | undefined): EtatPanneau => {
  try {
    const brut = stockage?.getItem(CLE_STOCKAGE_CHAT)
    if (brut === null || brut === undefined) return { ouvert: false, conversation: null }
    const v = JSON.parse(brut) as { ouvert?: unknown; conversation?: unknown }
    return { ouvert: v.ouvert === true, conversation: typeof v.conversation === 'string' && /^CNV-[0-9a-f]{12}$/.test(v.conversation) ? v.conversation : null }
  } catch {
    return { ouvert: false, conversation: null }
  }
}

export const ecrireEtatPanneau = (stockage: Pick<Storage, 'setItem'> | undefined, etat: EtatPanneau): void => {
  try {
    stockage?.setItem(CLE_STOCKAGE_CHAT, JSON.stringify(etat))
  } catch {
    // Stockage indisponible : l'état n'est simplement pas mémorisé.
  }
}

/** Entrée de saisie : Entrée envoie, Maj+Entrée saute une ligne (et pendant une composition IME, Entrée valide la composition). */
export const touchePourEnvoyer = (e: { key: string; shiftKey: boolean; isComposing?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }): boolean =>
  e.key === 'Enter' && !e.shiftKey && e.isComposing !== true && e.altKey !== true

export const estRaccourciOuverture = (e: { key: string; ctrlKey: boolean; metaKey: boolean }): boolean => (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j'

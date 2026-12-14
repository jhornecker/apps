import { limitesAffichees } from '@cadre/application'

/**
 * Assistant SIMULÉ de la maquette (écran Assistant, retrait d'un fichier, LLD UX-E13-L6 § 22).
 *
 * Exception signalée : le vrai serveur de conversations (dépôt de conversations, fichiers, assistant) n'a pas d'adaptateur dans le navigateur.
 * Cette simulation ne porte que ce qu'il faut pour revoir l'écran : une conversation par personne avec quelques fichiers, le dépôt d'un fichier
 * (octets non lus : taille et nombre de caractères fictifs) et son retrait. Aucun message n'est traité. Rien n'est écrit dans le référentiel.
 * La vraie règle (octets effacés, propositions annulées, lecture arrêtée, journal) est celle du serveur : `retirerFichierChat`, encore un bouchon.
 */
type Fichier = { id: string; nom: string; format: string; taille: number; caracteres: number; deposeLe: string; retireLe: string | null }
type Conversation = { id: string; titre: string; creeLe: string; modifieLe: string; enCours: false; messages: unknown[]; fichiers: Fichier[]; propositions: []; correspondances: []; questions: [] }

export type ReponseSimulee = { statut: number; corps: unknown }
const RETIRE = new Set(['architecte', 'decideur', 'porteur'])
const MAX_ACTIFS = 3
const MAX_RANGS = 9

const graine = (id: string): Conversation => ({
  id, titre: 'Import des applications de la DSI', creeLe: '2026-11-28T09:12:00.000Z', modifieLe: '2026-11-28T09:20:00.000Z', enCours: false,
  messages: [
    { role: 'utilisateur', date: '2026-11-28T09:14:00.000Z', texte: 'Voici le parc applicatif de la DSI Distrinova : peux-tu me proposer les applications à créer ?', fichiers: ['F1', 'F2'], tableauMasque: false },
    { role: 'assistant', date: '2026-11-28T09:15:00.000Z', texte: 'J\'ai lu les deux fichiers : 42 lignes dans le classeur, et le compte rendu du comité y ajoute 3 précisions sur les propriétaires. Dites-moi par quelle application je commence.', outils: [], blocs: [], coupee: false },
  ],
  fichiers: [
    { id: 'F1', nom: 'parc-applicatif-2026.xlsx', format: 'xlsx', taille: 48_210, caracteres: 9_840, deposeLe: '2026-11-28T09:13:00.000Z', retireLe: null },
    { id: 'F2', nom: 'compte-rendu-comite-nov.docx', format: 'docx', taille: 31_004, caracteres: 4_120, deposeLe: '2026-11-28T09:13:30.000Z', retireLe: null },
    { id: 'F3', nom: 'brouillon-organigramme.pdf', format: 'pdf', taille: 120_443, caracteres: 0, deposeLe: '2026-11-27T16:40:00.000Z', retireLe: '2026-11-27T16:44:00.000Z' },
  ],
  propositions: [], correspondances: [], questions: [],
})

/** Une conversation par personne, créée à la première lecture ; remise à zéro avec le faux serveur. */
export const creerChatSimule = (maintenant: () => string) => {
  const magasin = new Map<string, Conversation[]>()
  const de = (personne: string): Conversation[] => {
    let l = magasin.get(personne)
    if (l === undefined) { l = [graine('CNV-1')]; magasin.set(personne, l) }
    return l
  }
  const erreur = (statut: number, code: string): ReponseSimulee => ({ statut, corps: { erreur: { code } } })
  const resume = (c: Conversation) => ({ id: c.id, titre: c.titre, modifieLe: c.modifieLe, messages: c.messages.filter((m) => (m as { role: string }).role === 'utilisateur').length })
  const vue = (f: Fichier): Fichier => ({ ...f })

  /** `undefined` : la route n'est pas du chat simulé. */
  const appeler = (methode: string, chemin: string, corps: unknown, personne: string, role: string | null): ReponseSimulee | undefined => {
    const convs = de(personne)
    if (methode === 'GET' && chemin === '/api/chat/state') return { statut: 200, corps: { actif: true, limites: limitesAffichees() } }
    if (methode === 'GET' && chemin === '/api/chat/conversations') return { statut: 200, corps: convs.map(resume) }
    const m = /^\/api\/chat\/conversations\/([^/]+)$/.exec(chemin)
    if (methode === 'GET' && m !== null) {
      const c = convs.find((x) => x.id === decodeURIComponent(m[1] ?? ''))
      return c === undefined ? erreur(404, 'objet_introuvable') : { statut: 200, corps: { ...c, fichiers: c.fichiers.map(vue) } }
    }
    // Chemins par ressource (UX-E18-F11) : les trois commandes simulées ici arrivent aussi sur leur chemin du catalogue.
    const mFichier = /^\/api\/chat\/conversations\/([^/]+)\/fichiers\/([^/]+)$/.exec(chemin)
    const mConv = /^\/api\/chat\/conversations\/([^/]+)$/.exec(chemin)
    let nom = ''
    let e = (corps ?? {}) as { conversation?: string; fichier?: string; nom?: string; id?: string; contenuBase64?: string }
    if (methode === 'POST' && chemin === '/api/chat/conversations') nom = 'creerConversation'
    else if (methode === 'DELETE' && mFichier !== null) { nom = 'retirerFichierChat'; e = { conversation: decodeURIComponent(mFichier[1] ?? ''), fichier: decodeURIComponent(mFichier[2] ?? '') } }
    else if (methode === 'DELETE' && mConv !== null) { nom = 'supprimerConversation'; e = { id: decodeURIComponent(mConv[1] ?? '') } }
    else if (methode === 'POST' && chemin.startsWith('/api/commandes/')) nom = chemin.slice('/api/commandes/'.length)
    else return undefined
    if (nom === 'creerConversation') {
      const id = `CNV-${convs.length + 1}`
      convs.push({ ...graine(id), titre: 'Nouvelle conversation', messages: [], fichiers: [], creeLe: maintenant(), modifieLe: maintenant() })
      return { statut: 200, corps: { id } }
    }
    if (nom === 'supprimerConversation') {
      const i = convs.findIndex((x) => x.id === e.id)
      if (i < 0) return erreur(404, 'objet_introuvable')
      convs.splice(i, 1)
      return { statut: 200, corps: undefined }
    }
    if (nom !== 'deposerFichierChat' && nom !== 'retirerFichierChat') return undefined
    // Même droit que le vrai serveur (matrice SAUF_LECTEUR) : un lecteur n'écrit pas ; la conversation d'un autre est introuvable.
    if (role === null || !RETIRE.has(role)) return erreur(403, 'interdit')
    const c = convs.find((x) => x.id === e.conversation)
    if (c === undefined) return erreur(404, 'objet_introuvable')
    if (nom === 'deposerFichierChat') {
      const fichier = String(e.nom ?? '')
      const format = (fichier.split('.').pop() ?? '').toLowerCase()
      if (c.fichiers.filter((f) => f.retireLe === null).length >= MAX_ACTIFS || c.fichiers.length >= MAX_RANGS) return erreur(400, 'trop_de_documents')
      const octets = Math.floor((e.contenuBase64?.length ?? 0) * 0.75)
      const ajoute: Fichier = { id: `F${c.fichiers.length + 1}`, nom: fichier, format, taille: octets, caracteres: Math.floor(octets / 2), deposeLe: maintenant(), retireLe: null }
      c.fichiers.push(ajoute)
      return { statut: 200, corps: vue(ajoute) }
    }
    const f = c.fichiers.find((x) => x.id === e.fichier)
    if (f === undefined) return erreur(404, 'objet_introuvable')
    // Idempotent pour un fichier déjà retiré. Le rang reste : il n'est jamais réutilisé.
    if (f.retireLe === null) { f.retireLe = maintenant(); f.caracteres = 0; c.modifieLe = f.retireLe }
    return { statut: 200, corps: vue(f) }
  }
  return { appeler }
}

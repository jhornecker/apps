import type { Role } from '@cadre/domaine'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, type TourScripte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E13-L3 : banc commun des tests de `remplir_depuis_source` (le test de l'outil et le générateur des données du front).
// Adaptateurs en mémoire, assistant factice scripté, données fictives : jamais un modèle réel.

export const outil = (entree: unknown): TourScripte => ({ appels: [{ nom: 'remplir_depuis_source', entree }] })
export const analyse = (propositions: unknown[], contradictions: unknown[] = []): string => JSON.stringify({ propositions, contradictions })

export const demarrer = (roles: readonly Role[], analyses: readonly (string | { code: 'assistant_indisponible' })[], tours: readonly TourScripte[], id = 'a.durand', analyseActive = true, extensions?: readonly string[], plus: object = {}) => {
  const m = monde(roles, id)
  const assistant = new AssistantFactice(analyses as never, analyseActive, tours)
  // La conversation tourne toujours ; seul le modèle d'analyse peut être inactif.
  const conversationnel = analyseActive ? assistant : new AssistantFactice([], true, tours)
  const conversations = new DepotConversationsMemoire()
  return { m, assistant, conversations, cas: composerUseCases({ ...m.deps, ...(extensions === undefined ? {} : { extensions }), ...plus, assistant, conversationnel, conversations, aleatoire: new AleatoireFixe() } as never) }
}
export type Env = ReturnType<typeof demarrer>
export const initiative = (surcharge: object = {}) => objets.initiative({ statut: 'en_instruction', priorite: 'p2', portefeuille: 'distribution', ...surcharge })

export type Retour = { ok: boolean; erreur?: Record<string, unknown>; donnee?: Record<string, unknown> }

/** Un message de l'utilisateur, le tour de la conversation, puis ce qui est rangé : la conversation, le résultat du dernier outil, les événements. */
export const jouer = async (e: Env, texte: string, conv?: string, reponse?: unknown) => {
  const creee = conv === undefined ? await e.cas.creerConversation() : undefined
  const id = conv ?? (creee?.ok === true ? creee.valeur.id : '')
  const pret = await e.cas.envoyerMessage({ conversation: id, texte, ...(reponse === undefined ? {} : { reponse: reponse as never }) })
  const evenements: { type: string }[] = []
  if (pret.ok) await pret.valeur.executer((ev) => evenements.push(ev))
  const stocke = await e.conversations.lire(e.m.identite.utilisateur()?.id ?? 'a.durand', id)
  const outils = stocke?.messages.filter((x) => x.role === 'outils').at(-1)
  const retour: Retour = outils?.role === 'outils' ? JSON.parse(outils.resultats[0]?.contenu ?? '{}') as Retour : { ok: false }
  return { id, stocke, retour, evenements }
}

/** Dépose un document de la conversation `id` (passages repérés), comme le ferait le dépôt de fichier. */
export const deposer = async (e: Env, id: string, nom: string, passages: readonly { repere: string; texte: string }[], format: 'txt' | 'docx' | 'pptx' = 'txt') => {
  const conv = await e.conversations.lire('a.durand', id)
  if (conv === undefined) throw new Error('conversation absente')
  const caracteres = passages.reduce((n, p) => n + p.texte.length, 0)
  await e.conversations.ecrire({ ...conv, fichiers: [...conv.fichiers, { id: 'F1', nom, format, taille: caracteres, caracteres, deposeLe: conv.creeLe, retireLe: null, passages: [...passages] }] })
}

export const nouvelleConversation = async (e: Env): Promise<string> => {
  const creee = await e.cas.creerConversation()
  return creee.ok ? creee.valeur.id : ''
}

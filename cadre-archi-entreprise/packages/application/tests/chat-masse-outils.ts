import type { ObjetId, Role } from '@cadre/domaine'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, ParametragePortefeuillesMemoire, type TourScripte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E13-L4 : environnement commun des tests de la masse par segment (adaptateurs en mémoire, assistant factice scripté, données fictives).

export const proposerMasse = (entree: unknown): TourScripte => ({ appels: [{ nom: 'proposer_masse', entree }] })

export const PARAMETRAGE = {
  portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }, { code: 'depots', libelle: 'Dépôts' }],
  origines: ['metier', 'architecture'],
}

type Options = { readonly extensions?: readonly string[]; readonly diagnostics?: Record<string, unknown>[] }

export const demarrer = (roles: readonly Role[], tours: readonly TourScripte[], id = 'a.durand', options: Options = {}) => {
  const m = monde(roles, id)
  const assistant = new AssistantFactice([], true, tours)
  const conversations = new DepotConversationsMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire(PARAMETRAGE)
  const diagnostics = options.diagnostics ?? []
  const deps = {
    ...m.deps, ...(options.extensions === undefined ? {} : { extensions: options.extensions }), portefeuilles, ecrivainPortefeuilles: portefeuilles,
    assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe(), diagnostic: (e: Record<string, unknown>) => { diagnostics.push(e) },
  }
  return { m, assistant, conversations, portefeuilles, diagnostics, cas: composerUseCases(deps as never), utilisateur: id }
}
export type Env = ReturnType<typeof demarrer>

export type Retour = { ok: boolean; erreur?: Record<string, unknown>; donnee?: Record<string, unknown> }
export const LISTE_DIGITAL = { page: 'liste', type: 'initiative', filtres: { portefeuille: 'digital' } } as const

/** Joue un message (avec contexte de page et réponse cliquée facultatifs) : la conversation stockée, le dernier retour d'outil, les événements. */
export const jouer = async (e: Env, texte: string, options: { conv?: string; contexte?: unknown; reponse?: unknown } = {}) => {
  const creee = options.conv === undefined ? await e.cas.creerConversation() : undefined
  const id = options.conv ?? (creee?.ok === true ? creee.valeur.id : '')
  const pret = await e.cas.envoyerMessage({ conversation: id, texte, ...(options.contexte === undefined ? {} : { contexte: options.contexte as never }), ...(options.reponse === undefined ? {} : { reponse: options.reponse as never }) })
  const evenements: string[] = []
  const bruts: Record<string, unknown>[] = []
  if (pret.ok) await pret.valeur.executer((ev) => { evenements.push(ev.type); bruts.push(ev as unknown as Record<string, unknown>) })
  const stocke = await e.conversations.lire(e.utilisateur, id)
  const outils = stocke?.messages.filter((x) => x.role === 'outils').at(-1)
  const retour: Retour = outils?.role === 'outils' ? JSON.parse(outils.resultats[0]?.contenu ?? '{}') : { ok: false }
  return { id, stocke, retour, evenements, bruts, pret }
}

export const ini = (n: number): string => `INI-${String(n).padStart(3, '0')}`

/** Initiative fictive du portefeuille Digital. */
export const initiative = (n: number, surcharge: object = {}) =>
  objets.initiative({ id: ini(n), titre: `Initiative fictive ${String(n)}`, statut: 'en_instruction', priorite: 'p3', portefeuille: 'digital', origine: 'metier', porteur: 'a.durand', ...surcharge })

/** `nombre` initiatives de la série 101… ; `surcharge(i)` personnalise la i-ème (à partir de 0). */
export const serie = async (e: Env, nombre: number, surcharge: (i: number) => object = () => ({})): Promise<void> => {
  for (let i = 0; i < nombre; i++) await e.m.poser(initiative(101 + i, surcharge(i)))
}

export const lire = async (e: Env, id: string): Promise<Record<string, unknown>> => {
  const l = await e.m.depot.lire(id as ObjetId)
  return l.ok ? (l.valeur as unknown as Record<string, unknown>) : {}
}

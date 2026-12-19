import type { Conversation, Proposition } from '@cadre/domaine'

/**
 * Le « oui » tapé (UX-E13-L1, RG-CNF-02) : **le code** le reconnaît, jamais le modèle. Liste fermée de réponses courtes, comparées sans casse,
 * sans accents ni ponctuation. Tout ce qui s'écarte de la liste (« oui mais en P2 », « oui, et ajoute… ») n'est pas un acquiescement : le
 * message va au modèle comme n'importe quel autre.
 */
const ACQUIESCEMENTS: ReadonlySet<string> = new Set([
  'oui', 'ok', 'd accord', 'je confirme', 'confirme', 'c est bon', 'vas y', 'va y', 'oui quand meme', 'oui vas y', 'oui va y', 'oui merci', 'valide', 'yes', 'enregistre', 'oui enregistre', 'oui valide',
])

const normaliser = (texte: string): string =>
  texte.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase().replaceAll(/[^a-z0-9]+/g, ' ').trim()

export const estAcquiescement = (texte: string): boolean => ACQUIESCEMENTS.has(normaliser(texte))

/**
 * Proposition que le « oui » confirmerait : celle de la carte du **dernier message de l'assistant**, seulement si rien d'autre ne s'est dit depuis
 * (le message tapé exclu), si elle attend encore (`en_attente`) et si ce n'est pas une collecte (le classeur se confirme par le bouton).
 */
export const propositionAConfirmer = (conversation: Conversation): Proposition | undefined => {
  const avant = conversation.messages.slice(0, -1)
  for (let i = avant.length - 1; i >= 0; i--) {
    const m = avant[i]
    if (m === undefined || m.role === 'outils') continue
    if (m.role !== 'assistant') return undefined
    const bloc = m.blocs.find((b) => b.type === 'proposition')
    const p = bloc === undefined ? undefined : conversation.propositions.find((x) => x.id === bloc.proposition)
    return p !== undefined && p.statut === 'en_attente' && p.collecte === null ? p : undefined
  }
  return undefined
}

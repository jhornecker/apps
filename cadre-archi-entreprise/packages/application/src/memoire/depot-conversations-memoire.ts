import { Conversation, type FichierId, type Instant } from '@cadre/domaine'
import type { Aleatoire, DepotConversations } from '../ports/depot-conversations.ts'

/** Dépôt de test : conversations par propriétaire, copiées à l'écriture (jamais de partage d'objet entre l'appelant et le dépôt). */
export class DepotConversationsMemoire implements DepotConversations {
  readonly #parProprietaire = new Map<string, Map<string, string>>()
  readonly #fichiers = new Map<string, Uint8Array>()
  #n = 0

  async creer(proprietaire: string, maintenant: Instant): Promise<Conversation> {
    this.#n += 1
    const c = Conversation.parse({
      id: `CNV-${this.#n.toString(16).padStart(12, '0')}`, proprietaire, titre: '', creeLe: maintenant, modifieLe: maintenant, enCours: null, messages: [], fichiers: [],
    })
    await this.ecrire(c)
    return c
  }

  async lire(proprietaire: string, id: string): Promise<Conversation | undefined> {
    const brut = this.#parProprietaire.get(proprietaire)?.get(id)
    if (brut === undefined) return undefined
    const lu = Conversation.safeParse(JSON.parse(brut))
    return lu.success && lu.data.proprietaire === proprietaire ? lu.data : undefined
  }

  async ecrire(conversation: Conversation): Promise<void> {
    const mine = this.#parProprietaire.get(conversation.proprietaire) ?? new Map<string, string>()
    mine.set(conversation.id, JSON.stringify(Conversation.parse(conversation)))
    this.#parProprietaire.set(conversation.proprietaire, mine)
  }

  async lister(proprietaire: string): Promise<readonly Conversation[]> {
    const sortie: Conversation[] = []
    for (const id of this.#parProprietaire.get(proprietaire)?.keys() ?? []) {
      const c = await this.lire(proprietaire, id)
      if (c !== undefined) sortie.push(c)
    }
    return sortie
  }

  async supprimer(proprietaire: string, id: string): Promise<boolean> {
    const existait = this.#parProprietaire.get(proprietaire)?.delete(id) === true
    for (const cle of this.#fichiers.keys()) if (cle.startsWith(`${proprietaire}/${id}/`)) this.#fichiers.delete(cle)
    return existait
  }

  async purger(avant: Instant): Promise<number> {
    let n = 0
    for (const [proprietaire, mine] of this.#parProprietaire) {
      for (const id of mine.keys()) {
        const c = await this.lire(proprietaire, id)
        if (c !== undefined && c.modifieLe < avant) {
          await this.supprimer(proprietaire, id)
          n += 1
        }
      }
    }
    return n
  }

  async ecrireFichier(proprietaire: string, id: string, fichier: FichierId, octets: Uint8Array): Promise<void> {
    this.#fichiers.set(`${proprietaire}/${id}/${fichier}`, new Uint8Array(octets))
  }

  async lireFichier(proprietaire: string, id: string, fichier: FichierId): Promise<Uint8Array | undefined> {
    return this.#fichiers.get(`${proprietaire}/${id}/${fichier}`)
  }

  async supprimerFichier(proprietaire: string, id: string, fichier: FichierId): Promise<void> {
    this.#fichiers.delete(`${proprietaire}/${id}/${fichier}`)
  }

  /** Test seulement : combien de fichiers sont stockés. */
  get nombreFichiers(): number {
    return this.#fichiers.size
  }
}

/** Aléa de test : jetons prévisibles (`000…01`, `000…02`…). */
export class AleatoireFixe implements Aleatoire {
  #n = 0
  jeton(octets: number): string {
    this.#n += 1
    return this.#n.toString(16).padStart(octets * 2, '0')
  }
}

import type { Registre, ResultatOutil as ResultatRegistre, Utilisateur } from '@cadre/application'
import type { FastifyInstance } from 'fastify'
import { appelerOutil, outilsOfferts, type ContexteOutils } from './outils-catalogue.ts'
import { emettreJetonAssistant, ENTETE_INTERNE, type ReglageProvenanceAutre, type SecretsInternes } from './provenance.ts'

// UX-E18-F07 : l'assistant de Cadre lit par les tools du MCP, avec la provenance `assistant`. À chaque appel, l'API émet un jeton interne (5 minutes) pour
// l'utilisateur du tour et appelle la route par `inject()` : plus aucun cas d'usage composé par l'assistant pour la lecture. Le jeton n'est jamais
// remis au navigateur ni au modèle (il n'existe que le temps de l'appel, dans cette fonction).

/**
 * `CADRE_ASSISTANT_MCP` : l'assistant lit par les tools du MCP, **actif par défaut** ; seule la valeur `inactif` le coupe. Coupé, l'assistant n'a plus
 * d'outil de lecture des données (il garde ses outils propres et la recherche de références) et ses consignes le lui disent.
 */
export const assistantMcpActif = (env: Readonly<Record<string, string | undefined>>): boolean => env['CADRE_ASSISTANT_MCP'] !== 'inactif'

export type PasserelleAssistant = {
  readonly secrets: SecretsInternes
  readonly reglageAutre: ReglageProvenanceAutre
  readonly maintenant: () => Date
}

const passerelles = new WeakMap<object, PasserelleAssistant>()
export const activerAssistantMcp = (serveur: FastifyInstance, p: PasserelleAssistant): void => { passerelles.set(serveur, p) }
export const passerelleAssistantDe = (serveur: FastifyInstance): PasserelleAssistant | undefined => passerelles.get(serveur)

/** Registre d'outils de l'assistant pour un utilisateur et une conversation : mêmes tools que le MCP, appelés par route. */
export const registreViaMcp = (serveur: FastifyInstance, p: PasserelleAssistant, utilisateur: Utilisateur, conversation: string): Registre => {
  const contexte = (): ContexteOutils => {
    const jeton = emettreJetonAssistant(p.secrets, utilisateur, conversation, Math.floor(p.maintenant().getTime() / 1000))
    return { roles: utilisateur.roles, provenance: 'assistant', reglageAutre: p.reglageAutre, entetes: { authorization: `Bearer ${jeton}`, [ENTETE_INTERNE]: p.secrets.entete } }
  }
  return {
    outils: [],
    definitions: (roles) => {
      const ctx = { roles, provenance: 'assistant' as const, reglageAutre: p.reglageAutre }
      return outilsOfferts(serveur, ctx).map((o) => ({ nom: o.name, description: o.description, schemaEntree: o.inputSchema }))
    },
    executer: async (nom, entree): Promise<ResultatRegistre> => {
      let r: Awaited<ReturnType<typeof appelerOutil>>
      try { r = await appelerOutil(serveur, nom, entree, contexte()) } catch { return { ok: false, contenu: 'erreur_interne', code: 'erreur_interne' } }
      return { ok: !r.erreur, contenu: r.texte, code: r.statut === 'refuse' ? 'non_autorise' : r.erreur ? r.texte : null }
    },
  }
}

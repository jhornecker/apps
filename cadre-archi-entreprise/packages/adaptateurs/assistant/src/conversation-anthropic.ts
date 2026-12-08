import { err, ok, type Result } from '@cadre/domaine'
import type { AppelOutilModele, AssistantConversationnel, DemandeTour, ErreurAssistant, MessageModele, TourModele } from '@cadre/application'
import { z } from 'zod'
import { posterJson, DELAI_DEFAUT_MS, type Fetch } from './http.ts'
import { MAX_JETONS_DEFAUT } from './anthropic.ts'
import { delimiter, type Prompt } from './prompts.ts'
import { Reflexion } from './reflexion.ts'

const Reponse = z.object({
  model: z.string().optional(),
  content: z.array(z.object({ type: z.string(), text: z.string().optional(), id: z.string().optional(), name: z.string().optional(), input: z.unknown().optional() })),
  stop_reason: z.string().nullish(),
  usage: z.object({ input_tokens: z.number(), output_tokens: z.number() }).optional(),
})

export type OptionsConversationAnthropic = {
  readonly url: string
  readonly modele: string
  readonly cle: string
  readonly delaiMs?: number | undefined
  readonly maxJetons?: number | undefined
  readonly sansReflexion?: boolean | undefined
  readonly fetch: Fetch
  readonly prompt: Prompt
}

const objet = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

/** Historique du modèle vers les messages Anthropic : appels d'outil en blocs `tool_use`, résultats en blocs `tool_result`. Les blocs de données sont préfixés au premier message utilisateur. */
export const messagesAnthropic = (demande: DemandeTour): { role: 'user' | 'assistant'; content: unknown }[] =>
  demande.messages.map((m: MessageModele, i) => {
    if (m.role === 'utilisateur') return { role: 'user', content: i === 0 && demande.donnees.length > 0 ? `${delimiter(demande.donnees)}\n\n${m.contenu}` : m.contenu }
    if (m.role === 'assistant') {
      const blocs: unknown[] = [
        ...(m.contenu.trim() === '' ? [] : [{ type: 'text', text: m.contenu }]),
        ...m.appels.map((a) => ({ type: 'tool_use', id: a.id, name: a.nom, input: objet(a.entree) })),
      ]
      return { role: 'assistant', content: blocs.length === 0 ? [{ type: 'text', text: '…' }] : blocs }
    }
    return { role: 'user', content: m.resultats.map((r) => ({ type: 'tool_result', tool_use_id: r.appel, content: r.contenu, is_error: r.erreur })) }
  })

/** Conversation avec Anthropic : `POST <url>/v1/messages` avec `tools`. Un tour = un appel ; l'enchaînement est celui de l'orchestrateur. */
export class ConversationAnthropic implements AssistantConversationnel {
  readonly actif = true
  private readonly reflexion: Reflexion
  constructor(private readonly o: OptionsConversationAnthropic) {
    this.reflexion = new Reflexion(o.sansReflexion === true)
  }

  async tourner(demande: DemandeTour): Promise<Result<TourModele, ErreurAssistant>> {
    const r = await this.reflexion.appeler(this.o.modele, (thinking) => posterJson(
      this.o.fetch,
      `${this.o.url.replace(/\/+$/, '')}/v1/messages`,
      { 'x-api-key': this.o.cle, 'anthropic-version': '2023-06-01' },
      {
        model: this.o.modele,
        max_tokens: this.o.maxJetons ?? MAX_JETONS_DEFAUT,
        ...thinking,
        system: this.o.prompt.texte,
        ...(demande.outils.length === 0 ? {} : { tools: demande.outils.map((t) => ({ name: t.nom, description: t.description, input_schema: t.schemaEntree })) }),
        messages: messagesAnthropic(demande),
      },
      this.o.delaiMs ?? DELAI_DEFAUT_MS,
    ))
    if (!r.ok) return r
    const lu = Reponse.safeParse(r.valeur)
    if (!lu.success) return err({ code: 'assistant_erreur', raison: 'reponse_illisible' })
    const texte = lu.data.content.filter((c) => c.type === 'text').map((c) => c.text ?? '').join('')
    const appels: AppelOutilModele[] = lu.data.content
      .filter((c) => c.type === 'tool_use' && c.id !== undefined && c.name !== undefined)
      .map((c) => ({ id: c.id ?? '', nom: c.name ?? '', entree: c.input ?? {} }))
    const arret = lu.data.stop_reason
    if (texte === '' && appels.length === 0) return err({ code: 'assistant_erreur', raison: arret === 'max_tokens' ? 'tronquee_sans_texte' : `sans_texte_${arret ?? 'inconnu'}` })
    const arretSansOutil = arret === 'max_tokens' ? 'longueur' : 'fin'
    return ok({
      texte, appels, arret: appels.length > 0 ? 'outils' : arretSansOutil,
      modele: lu.data.model ?? this.o.modele, versionPrompt: this.o.prompt.version,
      jetonsEntree: lu.data.usage?.input_tokens ?? 0, jetonsSortie: lu.data.usage?.output_tokens ?? 0,
    })
  }
}

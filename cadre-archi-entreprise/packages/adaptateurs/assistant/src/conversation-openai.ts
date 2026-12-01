import { err, ok, type Result } from '@cadre/domaine'
import type { AppelOutilModele, AssistantConversationnel, DemandeTour, ErreurAssistant, TourModele } from '@cadre/application'
import { z } from 'zod'
import { posterJson, DELAI_DEFAUT_MS, type Fetch } from './http.ts'
import { delimiter, type Prompt } from './prompts.ts'

const Reponse = z.object({
  model: z.string().optional(),
  choices: z.array(z.object({
    message: z.object({
      content: z.string().nullable().optional(),
      tool_calls: z.array(z.object({ id: z.string(), type: z.string().optional(), function: z.object({ name: z.string(), arguments: z.string().optional() }) })).nullish(),
    }),
    finish_reason: z.string().nullish(),
  })).min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }).optional(),
})

export type OptionsConversationOpenAi = {
  readonly url: string
  readonly modele: string
  readonly cle?: string | undefined
  readonly delaiMs?: number | undefined
  readonly fetch: Fetch
  readonly prompt: Prompt
}

/** Historique du modèle vers les messages « chat completions » : `tool_calls` de l'assistant, un message `tool` par résultat. */
export const messagesOpenAi = (demande: DemandeTour, systeme: string): unknown[] => [
  { role: 'system', content: systeme },
  ...demande.messages.flatMap((m, i): unknown[] => {
    if (m.role === 'utilisateur') return [{ role: 'user', content: i === 0 && demande.donnees.length > 0 ? `${delimiter(demande.donnees)}\n\n${m.contenu}` : m.contenu }]
    if (m.role === 'assistant') {
      return [{
        role: 'assistant', content: m.contenu === '' ? null : m.contenu,
        ...(m.appels.length === 0 ? {} : { tool_calls: m.appels.map((a) => ({ id: a.id, type: 'function', function: { name: a.nom, arguments: JSON.stringify(a.entree ?? {}) } })) }),
      }]
    }
    return m.resultats.map((r) => ({ role: 'tool', tool_call_id: r.appel, content: r.contenu }))
  }),
]

/** Clé : `Authorization: Bearer` (OpenAI et passerelles), `api-key` pour Azure OpenAI. */
const enteteCle = (url: string, cle: string | undefined): Record<string, string> => {
  if (cle === undefined) return {}
  let azure = false
  try {
    azure = new URL(url).hostname.endsWith('.openai.azure.com')
  } catch {
    azure = false
  }
  return azure ? { 'api-key': cle } : { authorization: `Bearer ${cle}` }
}

/** Conversation compatible OpenAI (OpenAI, Azure OpenAI, Ollama, vLLM, LiteLLM) : `POST <url>/chat/completions` avec `tools`. */
export class ConversationCompatibleOpenAi implements AssistantConversationnel {
  readonly actif = true
  constructor(private readonly o: OptionsConversationOpenAi) {}

  async tourner(demande: DemandeTour): Promise<Result<TourModele, ErreurAssistant>> {
    const r = await posterJson(
      this.o.fetch,
      `${this.o.url.replace(/\/+$/, '')}/chat/completions`,
      enteteCle(this.o.url, this.o.cle),
      {
        model: this.o.modele,
        messages: messagesOpenAi(demande, this.o.prompt.texte),
        ...(demande.outils.length === 0 ? {} : { tools: demande.outils.map((t) => ({ type: 'function', function: { name: t.nom, description: t.description, parameters: t.schemaEntree } })) }),
      },
      this.o.delaiMs ?? DELAI_DEFAUT_MS,
    )
    if (!r.ok) return r
    const lu = Reponse.safeParse(r.valeur)
    const choix = lu.success ? lu.data.choices[0] : undefined
    if (!lu.success || choix === undefined) return err({ code: 'assistant_erreur', raison: 'reponse_illisible' })
    const texte = choix.message.content ?? ''
    const appels: AppelOutilModele[] = (choix.message.tool_calls ?? []).map((c) => {
      let entree: unknown
      let illisible = false
      try {
        entree = c.function.arguments === undefined || c.function.arguments === '' ? {} : JSON.parse(c.function.arguments)
      } catch {
        illisible = true
      }
      return { id: c.id, nom: c.function.name, entree, ...(illisible ? { illisible: true } : {}) }
    })
    if (texte === '' && appels.length === 0) return err({ code: 'assistant_erreur', raison: 'sans_contenu' })
    const arretSansOutil = choix.finish_reason === 'length' ? 'longueur' : 'fin'
    return ok({
      texte, appels, arret: appels.length > 0 ? 'outils' : arretSansOutil,
      modele: lu.data.model ?? this.o.modele, versionPrompt: this.o.prompt.version,
      jetonsEntree: lu.data.usage?.prompt_tokens ?? 0, jetonsSortie: lu.data.usage?.completion_tokens ?? 0,
    })
  }
}

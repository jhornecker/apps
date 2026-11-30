import { err, ok, type Result } from '@cadre/domaine'
import type { Assistant, DemandeAssistant, ErreurAssistant, ReponseAssistant } from '@cadre/application'
import { z } from 'zod'
import { posterJson, DELAI_DEFAUT_MS, type Fetch } from './http.ts'
import { delimiter, type Prompt } from './prompts.ts'

const Reponse = z.object({
  model: z.string().optional(),
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }).optional(),
})

export type OptionsOpenAi = {
  readonly url: string
  readonly modele: string
  readonly cle?: string | undefined
  readonly delaiMs?: number | undefined
  readonly fetch: Fetch
  readonly prompts: Readonly<Record<DemandeAssistant['usage'], Prompt>>
}

/** Compatible OpenAI : OpenAI, Azure OpenAI, Ollama, vLLM, LiteLLM (`POST <url>/chat/completions`). */
export class AssistantCompatibleOpenAi implements Assistant {
  readonly actif = true
  constructor(private readonly o: OptionsOpenAi) {}

  async completer(demande: DemandeAssistant): Promise<Result<ReponseAssistant, ErreurAssistant>> {
    const prompt = this.o.prompts[demande.usage]
    const r = await posterJson(
      this.o.fetch,
      `${this.o.url.replace(/\/+$/, '')}/chat/completions`,
      enteteCle(this.o.url, this.o.cle),
      {
        model: this.o.modele,
        messages: [
          { role: 'system', content: prompt.texte },
          { role: 'user', content: delimiter(demande.donnees) },
        ],
        response_format: { type: 'json_schema', json_schema: { name: demande.usage, schema: demande.schemaSortie } },
      },
      this.o.delaiMs ?? DELAI_DEFAUT_MS,
    )
    if (!r.ok) return r
    const lu = Reponse.safeParse(r.valeur)
    const contenu = lu.success ? lu.data.choices[0]?.message.content : null
    if (!lu.success || contenu === null || contenu === undefined) return err({ code: 'assistant_erreur', raison: lu.success ? 'sans_contenu' : 'reponse_illisible' })
    return ok({
      contenu, modele: lu.data.model ?? this.o.modele, versionPrompt: prompt.version,
      jetonsEntree: lu.data.usage?.prompt_tokens ?? 0, jetonsSortie: lu.data.usage?.completion_tokens ?? 0,
    })
  }
}

/** `Authorization: Bearer` pour OpenAI et les passerelles compatibles ; `api-key` seulement pour Azure OpenAI. */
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

import type { Assistant, Configuration, UsageAssistant } from '@cadre/application'
import { AssistantAnthropic } from './anthropic.ts'
import { AssistantAucun } from './aucun.ts'
import { DELAI_DEFAUT_MS, type Fetch } from './http.ts'
import { AssistantCompatibleOpenAi } from './openai.ts'
import { chargerPrompt } from './prompts.ts'

const URL_OPENAI = 'https://api.openai.com/v1'
const URL_ANTHROPIC = 'https://api.anthropic.com'

const urlSure = (v: string): boolean => {
  try {
    const u = new URL(v)
    // Jamais d'identifiants dans l'URL : ils partiraient dans les journaux de tout intermédiaire.
    if (u.username !== '' || u.password !== '') return false
    return u.protocol === 'https:' || (['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol === 'http:')
  } catch {
    return false
  }
}

/**
 * Choisit l'adaptateur d'après la configuration (`CADRE_ASSISTANT_*`). Fournisseur absent, inconnu ou mal configuré
 * (clé, modèle ou URL manquants ou invalides) : `AssistantAucun`, donc mode dégradé : jamais un démarrage refusé.
 */
export const creerAssistant = async (configuration: Configuration, options: { fetch?: Fetch; langue?: string } = {}): Promise<Assistant> => {
  const fournisseur = (await configuration.lire('CADRE_ASSISTANT_FOURNISSEUR'))?.toLowerCase() ?? 'aucun'
  if (fournisseur !== 'openai' && fournisseur !== 'anthropic') return new AssistantAucun()
  const [cle, urlConfiguree, modele, delai] = await Promise.all(
    ['CADRE_ASSISTANT_CLE', 'CADRE_ASSISTANT_URL', 'CADRE_ASSISTANT_MODELE', 'CADRE_ASSISTANT_DELAI_MS'].map((k) => configuration.lire(k)),
  )
  const url = urlConfiguree ?? (fournisseur === 'openai' ? URL_OPENAI : URL_ANTHROPIC)
  if (modele === undefined || !urlSure(url)) return new AssistantAucun()
  const delaiMs = delai !== undefined && Number.isInteger(Number(delai)) && Number(delai) > 0 ? Number(delai) : DELAI_DEFAUT_MS
  const langue = options.langue ?? 'fr'
  const usages: UsageAssistant[] = ['qualification', 'brouillon_adr']
  const prompts = Object.fromEntries(usages.map((u) => [u, chargerPrompt(langue, u)])) as Record<UsageAssistant, ReturnType<typeof chargerPrompt>>
  const fetcher = options.fetch ?? (fetch as unknown as Fetch)
  if (fournisseur === 'anthropic') {
    return cle === undefined ? new AssistantAucun() : new AssistantAnthropic({ url, modele, cle, delaiMs, fetch: fetcher, prompts })
  }
  // OpenAI exige une clé ; un serveur local (Ollama, vLLM) peut s'en passer.
  const local = urlConfiguree !== undefined
  return cle === undefined && !local ? new AssistantAucun() : new AssistantCompatibleOpenAi({ url, modele, cle, delaiMs, fetch: fetcher, prompts })
}

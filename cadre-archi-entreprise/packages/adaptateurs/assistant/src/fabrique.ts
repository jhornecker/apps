import { USAGES_ASSISTANT, type Assistant, type Configuration, type UsageAssistant } from '@cadre/application'
import { AssistantAnthropic } from './anthropic.ts'
import { AssistantAucun } from './aucun.ts'
import { AssistantJournalise, type Journaliser } from './journalise.ts'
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
export const creerAssistant = async (configuration: Configuration, options: { fetch?: Fetch; langue?: string; journaliser?: Journaliser } = {}): Promise<Assistant> => {
  const dire = options.journaliser
  const inactif = (raison: string): Assistant => {
    dire?.(JSON.stringify({ evenement: 'assistant_inactif', raison }))
    return new AssistantAucun()
  }
  const actif = (assistant: Assistant, fournisseur: string, modele: string): Assistant => {
    dire?.(JSON.stringify({ evenement: 'assistant_actif', fournisseur, modele }))
    return dire === undefined ? assistant : new AssistantJournalise(assistant, dire)
  }
  const fournisseur = (await configuration.lire('CADRE_ASSISTANT_FOURNISSEUR'))?.toLowerCase() ?? 'aucun'
  if (fournisseur !== 'openai' && fournisseur !== 'anthropic') return inactif(fournisseur === 'aucun' ? 'fournisseur_aucun' : 'fournisseur_inconnu')
  const [cle, urlConfiguree, modele, delai, jetons, reflexion] = await Promise.all(
    ['CADRE_ASSISTANT_CLE', 'CADRE_ASSISTANT_URL', 'CADRE_ASSISTANT_MODELE', 'CADRE_ASSISTANT_DELAI_MS', 'CADRE_ASSISTANT_MAX_JETONS', 'CADRE_ASSISTANT_REFLEXION'].map((k) => configuration.lire(k)),
  )
  const url = urlConfiguree ?? (fournisseur === 'openai' ? URL_OPENAI : URL_ANTHROPIC)
  if (modele === undefined) return inactif('modele_absent')
  if (!urlSure(url)) return inactif('url_invalide')
  const delaiMs = delai !== undefined && Number.isInteger(Number(delai)) && Number(delai) > 0 ? Number(delai) : DELAI_DEFAUT_MS
  const maxJetons = jetons !== undefined && Number.isInteger(Number(jetons)) && Number(jetons) >= 256 && Number(jetons) <= 64_000 ? Number(jetons) : undefined
  const langue = options.langue ?? 'fr'
  const prompts = Object.fromEntries(USAGES_ASSISTANT.map((u) => [u, chargerPrompt(langue, u)])) as Record<UsageAssistant, ReturnType<typeof chargerPrompt>>
  const fetcher = options.fetch ?? (fetch as unknown as Fetch)
  if (fournisseur === 'anthropic') {
    return cle === undefined ? inactif('cle_absente') : actif(new AssistantAnthropic({ url, modele, cle, delaiMs, maxJetons, sansReflexion: reflexion?.toLowerCase() === 'desactivee', fetch: fetcher, prompts }), fournisseur, modele)
  }
  // OpenAI exige une clé ; un serveur local (Ollama, vLLM) peut s'en passer.
  const local = urlConfiguree !== undefined
  return cle === undefined && !local ? inactif('cle_absente') : actif(new AssistantCompatibleOpenAi({ url, modele, cle, delaiMs, fetch: fetcher, prompts }), fournisseur, modele)
}

import { NIVEAU_USAGE, NIVEAUX_MODELE, USAGES_ASSISTANT, type Assistant, type AssistantConversationnel, type Configuration, type NiveauModele, type UsageAssistant } from '@cadre/application'
import { AssistantAnthropic } from './anthropic.ts'
import { AssistantAucun } from './aucun.ts'
import { AssistantJournalise, type Journaliser } from './journalise.ts'
import { ConversationAnthropic } from './conversation-anthropic.ts'
import { ConversationAucune } from './conversation-aucune.ts'
import { ConversationJournalisee } from './conversation-journalisee.ts'
import { ConversationCompatibleOpenAi } from './conversation-openai.ts'
import { DELAI_DEFAUT_MS, type Fetch } from './http.ts'
import { AssistantCompatibleOpenAi } from './openai.ts'
import { avecInstructionsClient, chargerPrompt } from './prompts.ts'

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

type ModelesParNiveau = Readonly<Record<NiveauModele, string>>

/** Modèle de chaque niveau : la valeur lue si elle est définie (le port rend `undefined` pour une valeur vide ; `ConfigurationEnv` aussi pour une valeur blanche), sinon le modèle commun. */
export const modelesParNiveau = (defaut: string, lus: Partial<Record<NiveauModele, string | undefined>>): ModelesParNiveau => ({
  simple: lus.simple ?? defaut,
  orchestration: lus.orchestration ?? defaut,
  analyse: lus.analyse ?? defaut,
})

type Reglages = {
  readonly fournisseur: 'openai' | 'anthropic'
  readonly cle: string | undefined
  readonly url: string
  readonly urlConfiguree: boolean
  readonly modeles: ModelesParNiveau
  readonly delaiMs: number
  readonly maxJetons: number | undefined
  readonly sansReflexion: boolean
}

/** Lit les réglages `CADRE_ASSISTANT_*` ; `inactif` (raison) si le fournisseur est absent, inconnu ou mal configuré. Partagé par les deux ports. */
const lireReglages = async (configuration: Configuration): Promise<Reglages | { inactif: string }> => {
  const fournisseur = (await configuration.lire('CADRE_ASSISTANT_FOURNISSEUR'))?.toLowerCase() ?? 'aucun'
  if (fournisseur !== 'openai' && fournisseur !== 'anthropic') return { inactif: fournisseur === 'aucun' ? 'fournisseur_aucun' : 'fournisseur_inconnu' }
  const [cle, urlConfiguree, modele, delai, jetons, reflexion, simple, orchestration, analyse] = await Promise.all(
    ['CADRE_ASSISTANT_CLE', 'CADRE_ASSISTANT_URL', 'CADRE_ASSISTANT_MODELE', 'CADRE_ASSISTANT_DELAI_MS', 'CADRE_ASSISTANT_MAX_JETONS', 'CADRE_ASSISTANT_REFLEXION',
      'CADRE_ASSISTANT_MODELE_SIMPLE', 'CADRE_ASSISTANT_MODELE_ORCHESTRATION', 'CADRE_ASSISTANT_MODELE_ANALYSE'].map((k) => configuration.lire(k)),
  )
  const url = urlConfiguree ?? (fournisseur === 'openai' ? URL_OPENAI : URL_ANTHROPIC)
  if (modele === undefined) return { inactif: 'modele_absent' }
  if (!urlSure(url)) return { inactif: 'url_invalide' }
  // Anthropic exige une clé ; OpenAI aussi, sauf serveur local (Ollama, vLLM : URL configurée).
  if (cle === undefined && (fournisseur === 'anthropic' || urlConfiguree === undefined)) return { inactif: 'cle_absente' }
  return {
    fournisseur, cle, url, urlConfiguree: urlConfiguree !== undefined, modeles: modelesParNiveau(modele, { simple, orchestration, analyse }),
    delaiMs: delai !== undefined && Number.isInteger(Number(delai)) && Number(delai) > 0 ? Number(delai) : DELAI_DEFAUT_MS,
    maxJetons: jetons !== undefined && Number.isInteger(Number(jetons)) && Number(jetons) >= 256 && Number(jetons) <= 64_000 ? Number(jetons) : undefined,
    sansReflexion: reflexion?.toLowerCase() === 'desactivee',
  }
}

/**
 * Choisit l'adaptateur d'après la configuration (`CADRE_ASSISTANT_*`). Fournisseur absent, inconnu ou mal configuré
 * (clé, modèle ou URL manquants ou invalides) : `AssistantAucun`, donc mode dégradé : jamais un démarrage refusé.
 */
export const creerAssistant = async (configuration: Configuration, options: { fetch?: Fetch; langue?: string; journaliser?: Journaliser } = {}): Promise<Assistant> => {
  const dire = options.journaliser
  const r = await lireReglages(configuration)
  if ('inactif' in r) {
    dire?.(JSON.stringify({ evenement: 'assistant_inactif', raison: r.inactif }))
    return new AssistantAucun()
  }
  const { fournisseur, cle, url, modeles, delaiMs, maxJetons, sansReflexion } = r
  const prompts = Object.fromEntries(USAGES_ASSISTANT.map((u) => [u, chargerPrompt(options.langue ?? 'fr', u)])) as Record<UsageAssistant, ReturnType<typeof chargerPrompt>>
  const fetcher = options.fetch ?? fetch
  dire?.(JSON.stringify({ evenement: 'assistant_actif', fournisseur, modeles: Object.fromEntries(NIVEAUX_MODELE.map((n) => [n, modeles[n]])) }))
  const assistant: Assistant = fournisseur === 'anthropic'
    ? new AssistantAnthropic({ url, modeles, cle: cle as string, delaiMs, maxJetons, sansReflexion, fetch: fetcher, prompts })
    : new AssistantCompatibleOpenAi({ url, modeles, cle, delaiMs, fetch: fetcher, prompts })
  return dire === undefined ? assistant : new AssistantJournalise(assistant, dire)
}

/**
 * Même choix pour le port conversationnel (L3-E01) : mêmes réglages `CADRE_ASSISTANT_*`, même mode dégradé. L'événement
 * `assistant_actif` est écrit une seule fois, par `creerAssistant`.
 */
export const creerConversationnel = async (configuration: Configuration, options: { fetch?: Fetch; langue?: string; journaliser?: Journaliser; instructionsClient?: string | undefined } = {}): Promise<AssistantConversationnel> => {
  const r = await lireReglages(configuration)
  if ('inactif' in r) return new ConversationAucune()
  const { fournisseur, cle, url, modeles, delaiMs, maxJetons, sansReflexion } = r
  const prompt = avecInstructionsClient(chargerPrompt(options.langue ?? 'fr', 'conversation'), options.instructionsClient)
  const fetcher = options.fetch ?? fetch
  const conversation: AssistantConversationnel = fournisseur === 'anthropic'
    ? new ConversationAnthropic({ url, modele: modeles[NIVEAU_USAGE.conversation], cle: cle as string, delaiMs, maxJetons, sansReflexion, fetch: fetcher, prompt })
    : new ConversationCompatibleOpenAi({ url, modele: modeles[NIVEAU_USAGE.conversation], cle, delaiMs, fetch: fetcher, prompt })
  return options.journaliser === undefined ? conversation : new ConversationJournalisee(conversation, options.journaliser)
}

import type { UsageAssistant } from '@cadre/application'
import conversationFr from '../prompts/fr/conversation.md'
import brouillonAdrFr from '../prompts/fr/brouillon_adr.md'
import dossierFr from '../prompts/fr/dossier.md'
import redigerArbitrageFr from '../prompts/fr/rediger_arbitrage.md'
import complexiteFr from '../prompts/fr/complexite.md'
import dossierPorteFr from '../prompts/fr/dossier_porte.md'
import extractionFr from '../prompts/fr/extraction.md'
import jurisprudenceFr from '../prompts/fr/jurisprudence.md'
import transcriptionFr from '../prompts/fr/transcription.md'
import schemaFr from '../prompts/fr/schema.md'
import qualificationFr from '../prompts/fr/qualification.md'
import qualifierAdherenceFr from '../prompts/fr/qualifier_adherence.md'
import proposerClassementFr from '../prompts/fr/proposer_classement.md'
import redigerPriorisationFr from '../prompts/fr/rediger_priorisation.md'
import redigerLissageFr from '../prompts/fr/rediger_lissage.md'
import lissageCampagneFr from '../prompts/fr/lissage_campagne.md'
import noterApplicationFr from '../prompts/fr/noter_application.md'
import evaluerReglesFr from '../prompts/fr/evaluer_regles.md'

/** Les fichiers de prompts sont embarqués à la compilation (importés comme texte) : l'image de l'API n'en lit aucun sur disque. */
const PROMPTS: Readonly<Record<string, Readonly<Record<UsageAssistant, string>>>> = {
  fr: { qualification: qualificationFr, brouillon_adr: brouillonAdrFr, rediger_arbitrage: redigerArbitrageFr, complexite: complexiteFr, dossier_porte: dossierPorteFr, extraction: extractionFr, schema: schemaFr, dossier: dossierFr, transcription: transcriptionFr, jurisprudence: jurisprudenceFr, conversation: conversationFr, qualifier_adherence: qualifierAdherenceFr, proposer_classement: proposerClassementFr, rediger_priorisation: redigerPriorisationFr, rediger_lissage: redigerLissageFr, lissage_campagne: lissageCampagneFr, noter_application: noterApplicationFr, evaluer_regles: evaluerReglesFr },
}

export type Prompt = { readonly version: string; readonly texte: string }

/** Charge un prompt versionné : `prompts/<langue>/<usage>.md`, version dans l'en-tête. La langue est validée (pas de chemin libre). */
export const chargerPrompt = (langue: string, usage: UsageAssistant): Prompt => {
  const brut = Object.hasOwn(PROMPTS, langue) ? PROMPTS[langue]?.[usage] : undefined
  if (brut === undefined) throw new Error('langue_non_prise_en_charge')
  const m = /^---\nversion: (\d+)\n(?:.*\n)*?---\n([\s\S]*)$/.exec(brut)
  if (m === null) throw new Error('prompt_sans_version')
  return { version: m[1] as string, texte: (m[2] as string).trim() }
}

/** Données délimitées : définition unique dans l'application (le chat y wrappe aussi ses résultats d'outils). */
export { delimiter } from '@cadre/application'

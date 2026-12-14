import { delimiter, type DemandeAssistant, type UsageAssistant } from '@cadre/application'
import conversationFr from '../prompts/fr/conversation.md'
import brouillonAdrFr from '../prompts/fr/brouillon_adr.md'
import dossierFr from '../prompts/fr/dossier.md'
import redigerArbitrageFr from '../prompts/fr/rediger_arbitrage.md'
import complexiteFr from '../prompts/fr/complexite.md'
import lectureOrdreFr from '../prompts/fr/lecture_ordre.md'
import dossierPorteFr from '../prompts/fr/dossier_porte.md'
import deckPorteBFr from '../prompts/fr/deck_porte_b.md'
import extractionFr from '../prompts/fr/extraction.md'
import jurisprudenceFr from '../prompts/fr/jurisprudence.md'
import transcriptionFr from '../prompts/fr/transcription.md'
import schemaFr from '../prompts/fr/schema.md'
import qualificationFr from '../prompts/fr/qualification.md'
import qualifierAdherenceFr from '../prompts/fr/qualifier_adherence.md'
import lissageCampagneFr from '../prompts/fr/lissage_campagne.md'
import noterApplicationFr from '../prompts/fr/noter_application.md'
import evaluerReglesFr from '../prompts/fr/evaluer_regles.md'
import remplirSourceFr from '../prompts/fr/remplir_source.md'
import valeurQualificationFr from '../prompts/fr/valeur_qualification.md'
import colonnesSourceFr from '../prompts/fr/colonnes_source.md'
import tableauPlanFr from '../prompts/fr/tableau_plan.md'
import tableauLignesFr from '../prompts/fr/tableau_lignes.md'
import schemaMiseEnPageFr from '../prompts/fr/schema_mise_en_page.md'
import schemaDepuisImageFr from '../prompts/fr/schema_depuis_image.md'

/** Les fichiers de prompts sont embarqués à la compilation (importés comme texte) : l'image de l'API n'en lit aucun sur disque. */
const PROMPTS: Readonly<Record<string, Readonly<Record<UsageAssistant, string>>>> = {
  fr: { qualification: qualificationFr, brouillon_adr: brouillonAdrFr, rediger_arbitrage: redigerArbitrageFr, complexite: complexiteFr, dossier_porte: dossierPorteFr, deck_porte_b: deckPorteBFr, extraction: extractionFr, schema: schemaFr, dossier: dossierFr, transcription: transcriptionFr, jurisprudence: jurisprudenceFr, conversation: conversationFr, qualifier_adherence: qualifierAdherenceFr, lecture_ordre: lectureOrdreFr, lissage_campagne: lissageCampagneFr, noter_application: noterApplicationFr, evaluer_regles: evaluerReglesFr, remplir_source: remplirSourceFr, valeur_qualification: valeurQualificationFr, colonnes_source: colonnesSourceFr, tableau_plan: tableauPlanFr, tableau_lignes: tableauLignesFr, schema_mise_en_page: schemaMiseEnPageFr, schema_depuis_image: schemaDepuisImageFr },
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

/** Le texte délimité d'une demande : les données texte, puis le nom de chaque image (qui part en bloc image, jamais dans le texte). */
export const texteDeDemande = (demande: DemandeAssistant): string =>
  delimiter([...demande.donnees, ...(demande.images ?? []).map((d) => ({ nom: d.nom, contenu: `(image jointe : ${d.image.type})` }))])

export const imagesDeDemande = (demande: DemandeAssistant) => (demande.images ?? []).map((d) => d.image)

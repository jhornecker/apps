import type { UsageAssistant } from '@cadre/application'
import brouillonAdrFr from '../prompts/fr/brouillon_adr.md'
import dossierFr from '../prompts/fr/dossier.md'
import extractionFr from '../prompts/fr/extraction.md'
import jurisprudenceFr from '../prompts/fr/jurisprudence.md'
import transcriptionFr from '../prompts/fr/transcription.md'
import schemaFr from '../prompts/fr/schema.md'
import qualificationFr from '../prompts/fr/qualification.md'

/** Les fichiers de prompts sont embarqués à la compilation (importés comme texte) : l'image de l'API n'en lit aucun sur disque. */
const PROMPTS: Readonly<Record<string, Readonly<Record<UsageAssistant, string>>>> = {
  fr: { qualification: qualificationFr, brouillon_adr: brouillonAdrFr, extraction: extractionFr, schema: schemaFr, dossier: dossierFr, transcription: transcriptionFr, jurisprudence: jurisprudenceFr },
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

/** Neutralise toute fermeture de bloc contenue dans une donnée : elle ne peut pas sortir de son bloc. */
const neutraliser = (s: string): string => s.replace(/<\s*\/\s*donnee/gi, '<\\/donnee').replace(/<\s*donnee/gi, '<\\donnee')

/** Données délimitées : `<donnee nom="…">…</donnee>`, le nom étant restreint à `[a-z0-9_]`. */
export const delimiter = (donnees: readonly { nom: string; contenu: string }[]): string =>
  donnees.map((d) => `<donnee nom="${d.nom.replace(/[^a-zA-Z0-9_]/g, '_')}">\n${neutraliser(d.contenu)}\n</donnee>`).join('\n\n')

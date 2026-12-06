import { err, grapheDepuisMarkdown, TAILLE_MAX_GRAPHE_MARKDOWN, type Evaluation, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { modifierEvaluation } from './evaluation-commun.ts'
import { grapheRemplacable } from './modifier-graphe.ts'

export type EntreeImporterGrapheMarkdown = { id: string; markdown: string }

/**
 * Recharge le graphe d'un `.md` préparé ailleurs (UX-E10-F07, LLD N7-5) : premier bloc `json`, même schéma que la saisie. Le fichier est
 * une donnée non fiable : borné, validé par zod, rejeté entier s'il est invalide (`source_invalide`). L'extraction d'un pptx ou d'une
 * transcription est UX-E09.
 */
export const importerGrapheMarkdown =
  (deps: DepsEcriture) =>
  async (entree: EntreeImporterGrapheMarkdown): Promise<Result<Evaluation, ErreurCommande>> => {
    const acces = autoriser(deps, 'importerGrapheMarkdown', entree.id)
    if (!acces.ok) return acces
    if (typeof entree.markdown !== 'string' || entree.markdown.length > TAILLE_MAX_GRAPHE_MARKDOWN) return err(validation('markdown', 'trop_long'))
    const graphe = grapheDepuisMarkdown(entree.markdown)
    if (graphe === null) return err(validation('markdown', 'source_invalide'))
    return modifierEvaluation(deps, 'importerGrapheMarkdown', entree.id, (e) => grapheRemplacable(deps, e, graphe))
  }

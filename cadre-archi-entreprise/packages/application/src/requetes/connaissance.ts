import { err, ok, type Result } from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { BaseConnaissance, ExtraitConnaissance } from '../ports/connaissance.ts'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'

export const EXTRAITS_MAX = 4
export const EXTRAIT_CARACTERES = 1500

/**
 * Recherche dans la documentation de l'application (spécification, métamodèle) : extraits cités (source, section). Une
 * liste vide veut dire que la documentation ne répond pas : l'assistant doit alors dire qu'il ne sait pas.
 */
export const consulterConnaissance =
  (deps: DepsSecurite & { connaissance?: BaseConnaissance | undefined }) =>
  async (entree: { question: string }): Promise<Result<{ extraits: readonly ExtraitConnaissance[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'consulterConnaissance')
    if (!acces.ok) return acces
    const question = entree.question.trim()
    if (question.length < 3 || question.length > 300) return err(validation('question', 'longueur_invalide'))
    const extraits = (deps.connaissance?.rechercher(question, EXTRAITS_MAX) ?? []).map((e) => ({ ...e, texte: e.texte.slice(0, EXTRAIT_CARACTERES) }))
    return ok({ extraits })
  }

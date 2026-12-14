import { err, ok, type Initiative, type Result } from '@cadre/domaine'
import { assemblerFaitsPorteB } from '../dossier/assembler-faits-porte-b.ts'
import { indexerFaitsPorteB, type FaitsPorteB } from '../dossier/faits-porte-b.ts'
import { PLAFOND_SLIDES_LIBRES, resoudreDeckPorteB, SortieDeckPorteB } from '../dossier/sortie-deck-porte-b.ts'
import type { DonneesDeckPorteB } from '../ports/rendu-documents.ts'
import type { ValidationVue } from '../requetes/validation.ts'
import type { CarteRevue } from '../dossier/carte-revue.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import type { ErreurCommande } from './commun.ts'
import type { DepsPortefeuilles } from '../requetes/portefeuilles.ts'

export type MotifDegradeDeck = 'assistant_absent' | 'assistant_indisponible' | 'sortie_invalide'

export type ResultatDeckPorteB = {
  readonly donnees: DonneesDeckPorteB
  readonly degrade: boolean
  /** Pourquoi le récit manque, pour que l'écran le dise (`null` : récit rédigé). */
  readonly motif: MotifDegradeDeck | null
  /** Textes de l'assistant retirés (nombre absent des faits) ou slides libres vides, par chemin : le reste du récit est gardé. */
  readonly textesRetires: readonly string[]
}

const CONSIGNE = `Rédige le récit du deck de la porte B : un court texte de lecture pour chacune des 7 slides fixes (garde, enjeux, okr, budget, porteurs, trajectoire avec dépendances et alertes, décision avec une issue proposée, un titre et des conditions), puis, seulement si un fait le justifie, jusqu'à ${String(PLAFOND_SLIDES_LIBRES)} slides libres. Reprends tout nombre tel qu'il figure dans les faits ; cite les données de tes slides libres par leurs références.`

const lignesReferences = (faits: FaitsPorteB): string =>
  [...indexerFaitsPorteB(faits).values()].map((f) => `${f.ref} | ${f.libelle} | ${f.valeur === null ? '—' : String(f.valeur)} | ${f.origine}`).join('\n')

const sortieInvalide = (e: { code: string } & Record<string, unknown>): boolean => e.code === 'validation' && e.detail === 'sortie_assistant_invalide'

/**
 * Deck de la porte B (LLD docs/lld/deck-porte-b.md) : le code assemble tous les faits (droits du demandeur), l'assistant (un seul appel, sans exploration)
 * rédige le récit et décrit au plus {@link PLAFOND_SLIDES_LIBRES} slides libres par références, le code vérifie la sortie (schéma strict, références, nombres)
 * puis rend. Sans assistant, indisponible, quota ou sortie invalide : mode dégradé, le deck des faits existe quand même. Un autre échec du fournisseur est remonté.
 */
export const redigerDeckPorteB = async (
  deps: DepsAssistant & DepsPortefeuilles,
  utilisateur: string,
  initiative: Initiative,
  vue: ValidationVue,
  carte: CarteRevue,
  photographie: { date: string; version: number },
): Promise<Result<ResultatDeckPorteB, ErreurCommande>> => {
  const faits = await assemblerFaitsPorteB(deps, initiative, vue, carte, photographie)
  const degrade = (motif: MotifDegradeDeck): Result<ResultatDeckPorteB, ErreurCommande> =>
    ok({ donnees: { faits, narrationParIa: false, recit: null, libres: [] }, degrade: true, motif, textesRetires: [] })
  if (!actif(deps)) return degrade('assistant_absent')
  const r = await appeler(
    deps, utilisateur,
    { usage: 'deck_porte_b', objet: initiative.id, donnees: [{ nom: 'consigne', contenu: CONSIGNE }, { nom: 'faits', contenu: JSON.stringify(faits) }, { nom: 'references', contenu: lignesReferences(faits) }] },
    SortieDeckPorteB,
  )
  if (!r.ok) {
    if (ouvreDegrade(r.erreur)) return degrade('assistant_indisponible')
    if (sortieInvalide(r.erreur as { code: string } & Record<string, unknown>)) return degrade('sortie_invalide')
    return err(enErreurCommande(r.erreur))
  }
  const resolu = resoudreDeckPorteB(r.valeur.sortie, faits)
  if (!resolu.ok) {
    // Trace du refus sans contenu (LLD § 8) : le code et la référence fautive, jamais le texte rédigé.
    try {
      deps.diagnostic?.({ evenement: 'assistant_sortie_refusee', usage: 'deck_porte_b', objet: initiative.id, raison: resolu.erreur.code, ref: resolu.erreur.ref.slice(0, 80) })
    } catch {
      // Le diagnostic ne coupe jamais le deck.
    }
    return degrade('sortie_invalide')
  }
  return ok({ donnees: { faits, narrationParIa: true, recit: resolu.valeur.recit, libres: resolu.valeur.libres }, degrade: false, motif: null, textesRetires: resolu.valeur.textesRetires })
}

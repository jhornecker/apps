import type { CodeTime } from '~/utils/capacites'
import type { CouleurNiveau, CouleurStatut } from '~/utils/statuts'
import type { Criticite, Priorite, CritereSaisi, OngletNotationApi, CritereProposable, PropositionNotationApi } from '~/api/notation.types'

export type { Criticite, Provenance, ModeNote, Priorite, NiveauFin, CritereSaisi, Axe, OptionRetenue, Trace, SignalRevue, SignalEcran, Marques, TimeLigne, Proposition, AxeNotation, NotationApplication, AxeApercu, ApercuNotation, TechnologieUtilisee, OngletNotationApi, CritereProposable, SourcePropositionApi, CitationNotationApi, PropositionNotationApi, PropositionsNotationApi, ResultatDemandeNotationApi, ValeurImport, LigneImportNotationApi, ApercuImportNotationApi, ResultatImportNotationApi, SyntheseNotationApi, AxeParc, LigneParc, NotationParcApi, Tranche, PointCarte, CarteTimeApi } from '~/api/notation.types'
export type { RaisonGeste, Geste } from '~/api/communs.types'


// Écrans de la notation (UX-E10-L4, LLD docs/lld/UX-E10-F09.md) : forme des réponses de l'API, recopiée des sorties zod de l'application
// (le front n'importe pas le domaine). Aucune règle ici : notes, écarts, quadrants, priorités, positions et droits viennent du serveur.









/** La proposition de l'assistant sur un critère, s'il y en a une (recherche dans la liste rendue par le serveur). */
export const propositionDe = (lu: OngletNotationApi, critere: CritereProposable): PropositionNotationApi | null =>
  lu.propositions?.liste.find((p) => p.critere === critere) ?? null





/** Niveaux de chaque critère saisi, du meilleur au plus mauvais (codes neutres du domaine, ordre d'affichage de la maquette 06). */
export const NIVEAUX_CRITERE: Readonly<Record<CritereSaisi, readonly string[]>> = {
  dette: ['faible', 'moyenne', 'forte'],
  stabilite: ['bonne', 'moyenne', 'mauvaise'],
  completude: ['complete', 'partielle', 'insuffisante'],
  satisfaction: ['bonne', 'moyenne', 'mauvaise'],
  contournements: ['aucun', 'quelques_uns', 'nombreux'],
}
export const CRITERES_SANTE = ['dette', 'stabilite'] as const satisfies readonly CritereSaisi[]
export const CRITERES_ADEQUATION = ['completude', 'satisfaction', 'contournements'] as const satisfies readonly CritereSaisi[]
export const CRITICITES: readonly Criticite[] = ['basse', 'moyenne', 'haute']
export const AVIS_FAMILLE = ['conforme', 'ecarts_mineurs', 'ecart_majeur'] as const

/** Couleur de statut d'un classement TIME (pastilles, quadrants) : même code couleur que la maquette 02. */
/** Charte des visualisations : le classement TIME est une étiquette, pas un état ; rouge, orange et vert restent réservés aux états. */
export const COULEUR_TIME: Readonly<Record<CodeTime, CouleurStatut>> = { invest: 'brouillon', migrate: 'brouillon', eliminate: 'brouillon', tolerate: 'brouillon' }
export const COULEUR_PRIORITE: Readonly<Record<Priorite, CouleurNiveau>> = { haute: 'niveau-3', moyenne: 'niveau-2', basse: 'niveau-1' }
export const COULEUR_CRITICITE: Readonly<Record<Criticite, CouleurNiveau>> = { haute: 'niveau-3', moyenne: 'niveau-2', basse: 'niveau-1' }

/** Lien vers l'onglet Notation d'une application. */
export const lienNotation = (id: string): string => `/fiches/${encodeURIComponent(id)}?onglet=notation`

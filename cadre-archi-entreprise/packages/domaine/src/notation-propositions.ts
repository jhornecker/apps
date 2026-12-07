import type { Application } from './objets/application.ts'
import { CRITERES_PAR_AXE } from './notation.ts'
import type { AxeNotation, CritereProposable, PropositionCritere, PropositionsNotation } from './notation-champs.ts'

// Propositions de l'assistant pour la notation (UX-E10-F12, LLD docs/lld/UX-E10-F12.md) : fonctions pures. Les propositions ne comptent
// qu'une fois retenues ; leur effet sur la note proposée se calcule sur une application modifiée en mémoire, jamais écrite.

/** Axe d'un critère proposable. */
export const axeDuCritere = (critere: CritereProposable): AxeNotation =>
  (CRITERES_PAR_AXE.sante as readonly string[]).includes(critere) ? 'sante' : 'adequation'

/** Propositions encore à retenir ou à rejeter. */
export const propositionsEnAttente = (p: PropositionsNotation | null): PropositionCritere[] => (p === null ? [] : p.propositions.filter((x) => x.statut === 'propose'))

/** La proposition reprend-elle la valeur déjà en place (« déjà retenue », LLD N12-6) ? */
export const propositionDejaEnPlace = (app: Application, p: Pick<PropositionCritere, 'critere' | 'valeur'>): boolean =>
  p.critere === 'architecture' ? app.architecture.noteArchitecte?.note === p.valeur : app.criteres[p.critere]?.valeur === p.valeur

/**
 * Application avec des propositions appliquées, en mémoire (aperçu de l'effet, ou écriture d'un geste « retenir ») : chaque critère prend la
 * valeur proposée avec la provenance donnée ; `architecture` pose la note de l'architecte (niveau 1), le motif en commentaire.
 */
export const avecPropositions = (
  app: Application, propositions: readonly Pick<PropositionCritere, 'critere' | 'valeur' | 'motif'>[], trace: { par: string; le: string }, provenance: 'assistant' | 'importe' = 'assistant',
): Application => {
  let criteres = app.criteres
  let architecture = app.architecture
  for (const p of propositions) {
    if (p.critere === 'architecture') {
      if (typeof p.valeur === 'number' && architecture.noteArchitecte?.note !== p.valeur) {
        architecture = { ...architecture, noteArchitecte: { note: p.valeur, commentaire: p.motif.slice(0, 1000), provenance, par: trace.par, le: trace.le } }
      }
      continue
    }
    if (criteres[p.critere]?.valeur === p.valeur) continue
    criteres = { ...criteres, [p.critere]: { valeur: p.valeur, provenance, par: trace.par, le: trace.le } }
  }
  return criteres === app.criteres && architecture === app.architecture ? app : ({ ...app, criteres, architecture } as Application)
}

/** Comparaison d'un extrait cité à sa source : sans casse, apostrophes et guillemets unifiés, espaces normalisés (LLD N12-5). */
export const normaliserExtrait = (s: string): string =>
  s.replaceAll(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').replaceAll(/\s+/g, ' ').trim().toLowerCase().replaceAll(/[‘’ʼ]/g, "'").replaceAll(/[“”«»]/g, '"')

export const extraitPresent = (extrait: string, source: string): boolean => {
  const e = normaliserExtrait(extrait)
  return e !== '' && normaliserExtrait(source).includes(e)
}

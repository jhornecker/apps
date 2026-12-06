import { TRANSITIONS } from './cycles-de-vie.ts'
import type { TypeObjet } from './id.ts'

/**
 * Statuts qu'on peut **choisir directement** (un clic sur le statut de la fiche), par type : les transitions du cycle de vie,
 * moins celles qui appartiennent à un flux avec décideur, ordre du jour ou effet de bord :
 * - décision : `acceptee` et `rejetee` se décident en séance (décideur), `remplacee` passe par le remplacement d'une décision ;
 * - NC : `acceptee` est une dérogation (ADR accepté) ;
 * - instance (séance) : tout passe par la séance (ordre du jour, tenue, clôture).
 */
const INTERDITS_DIRECTS: Readonly<Record<TypeObjet, readonly string[] | 'tous'>> = {
  initiative: [],
  regle: [],
  enjeu: [],
  capacite: [],
  gap: [],
  application: [],
  decision: ['acceptee', 'rejetee', 'remplacee'],
  nc: ['acceptee'],
  instance: 'tous',
  // `elu` ne se pose que par l'acceptation d'une décision de planification.
  scenario: ['elu'],
  // `clos` ne se pose que par la clôture de l'exercice (UX-E04-F10).
  exercice: 'tous',
  technologie: [],
  // `validee` ne se pose que par `validerEvaluation` (UX-E10-F07).
  evaluation: 'tous',
}

/** Statuts atteignables directement depuis `statut` (le domaine valide ensuite la transition et la cohérence). */
export const statutsDirects = (type: TypeObjet, statut: string): readonly string[] => {
  const interdits = INTERDITS_DIRECTS[type]
  if (interdits === 'tous') return []
  // Le scénario élu ne quitte son état que par l'élection d'un autre (jamais par un clic).
  if (type === 'scenario' && statut === 'elu') return []
  const table = TRANSITIONS[type] as Readonly<Record<string, readonly string[]>>
  return (table[statut] ?? []).filter((s) => !interdits.includes(s))
}

import { TRANSITIONS } from './cycles-de-vie.ts'
import type { TypeObjet } from './id.ts'

/**
 * Statuts qu'on peut **choisir directement** (un clic sur le statut de la fiche), par type : les transitions du cycle de vie,
 * moins celles qui appartiennent à un flux avec décideur, ordre du jour ou effet de bord :
 * - décision : `acceptee` et `rejetee` se décident en séance (décideur), `remplacee` passe par le remplacement d'une décision ;
 * - NC : `acceptee` passe par un ADR accepté ;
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
  // `clos` ne se pose que par la clôture de l'exercice (UX-E04-F10).
  exercice: 'tous',
  technologie: [],
  // Une idée change de statut par ses commandes (incorporer, écarter, remettre à l'étude).
  idee: 'tous',
  // Une donnée maître se retire et se restaure par ses commandes.
  donnee_maitre: 'tous',
}

/** Statuts atteignables directement depuis `statut` (le domaine valide ensuite la transition et la cohérence). */
export const statutsDirects = (type: TypeObjet, statut: string): readonly string[] => {
  const interdits = INTERDITS_DIRECTS[type]
  if (interdits === 'tous') return []
  const table = TRANSITIONS[type] as Readonly<Record<string, readonly string[]>>
  return (table[statut] ?? []).filter((s) => !interdits.includes(s))
}

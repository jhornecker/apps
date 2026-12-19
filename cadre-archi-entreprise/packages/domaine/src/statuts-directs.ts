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

/**
 * UX-E42-F06 : statuts qui ne se posent et ne se quittent **que par une commande dédiée** (motif, cascade, aperçu) : ni la pastille de statut ni
 * `changerStatut` ne les proposent, dans un sens comme dans l'autre. Valeur : la commande qui les pose ; on les quitte par `retablir…`.
 */
export const STATUTS_PAR_COMMANDE: Readonly<Partial<Record<TypeObjet, Readonly<Record<string, { readonly poser: string; readonly quitter: string }>>>>> = {
  enjeu: { deprecie: { poser: 'deprecierEnjeu', quitter: 'retablirEnjeu' } },
}

/** Commande dédiée à la transition `de → vers` d'un objet de ce type (`null` : la transition n'en relève pas). */
export const commandeDediee = (type: TypeObjet, de: string, vers: string): string | null => {
  const dedies = STATUTS_PAR_COMMANDE[type]
  if (dedies === undefined) return null
  return dedies[vers]?.poser ?? dedies[de]?.quitter ?? null
}

/** Statuts atteignables directement depuis `statut` (le domaine valide ensuite la transition et la cohérence). */
export const statutsDirects = (type: TypeObjet, statut: string): readonly string[] => {
  const interdits = INTERDITS_DIRECTS[type]
  if (interdits === 'tous') return []
  if (STATUTS_PAR_COMMANDE[type]?.[statut] !== undefined) return []
  const dedies = STATUTS_PAR_COMMANDE[type] ?? {}
  const table = TRANSITIONS[type] as Readonly<Record<string, readonly string[]>>
  return (table[statut] ?? []).filter((s) => !interdits.includes(s) && dedies[s] === undefined)
}

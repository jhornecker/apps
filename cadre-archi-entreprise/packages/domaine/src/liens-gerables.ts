import type { TypeObjet } from './id.ts'
import type { Lien } from './liens.ts'

/**
 * Liens qu'on peut **ajouter et retirer à la main** depuis la fiche de l'objet source, par type source : type de lien et types
 * de cibles admis (toujours un sous-ensemble de `COUPLES`). C'est l'unique description de ce qui se gère ; la commande
 * `GererLien`, la fiche et l'écran en dérivent.
 *
 * Restent hors de cette liste, car ils portent un effet de bord et ont leur commande dédiée : `remplace` (remplacement d'un ADR) et `remediee_par` (rattachement d'une NC à un gap).
 */
export const LIENS_GERABLES = {
  initiative: [
    { lien: 'vise', cibles: ['gap'] },
    { lien: 'sert', cibles: ['enjeu'] },
    { lien: 'touche', cibles: ['application'] },
    { lien: 'evaluee_sur', cibles: ['regle'] },
  ],
  decision: [
    { lien: 'decide_pour', cibles: ['initiative'] },
    { lien: 'inscrit_a', cibles: ['instance'] },
    { lien: 'agit_sur', cibles: ['regle'] },
    { lien: 'modifie', cibles: ['application'] },
    // Les non-conformités dont il accepte l'écart (avec la date de revue) : on les prépare tant que l'ADR n'est pas décidé.
    { lien: 'accepte', cibles: ['nc'] },
  ],
  gap: [
    { lien: 'sert', cibles: ['enjeu'] },
    { lien: 'porte_sur', cibles: ['application', 'capacite'] },
  ],
  nc: [
    { lien: 'viole', cibles: ['regle'] },
    { lien: 'concerne', cibles: ['initiative', 'application'] },
  ],
  enjeu: [{ lien: 'vise', cibles: ['capacite'] }, { lien: 'repond_a', cibles: ['enjeu'] }],
  capacite: [],
  regle: [],
  // UX-E10-F04 : versions de technologies utilisées (attribut `versions`).
  application: [{ lien: 'sert', cibles: ['capacite'] }, { lien: 'utilise', cibles: ['technologie'] }],
  // La revue gère sa liste d'initiatives traitées ; les décisions inscrites se gèrent depuis la séance par `inscrireAdrARevue` et `desinscrireAdr`.
  instance: [{ lien: 'traite', cibles: ['initiative'] }],
  exercice: [],
  technologie: [],
  // UX-E10-F07 : `porte_sur` est posé à la création, `cite` (décision) par `redigerAdrEvaluation`.
  evaluation: [],
  // UX-E17 : les enjeux visés se posent au dépôt et à la modification de l'idée (`deposerIdee`, `modifierIdee`).
  idee: [],
} as const satisfies Record<TypeObjet, ReadonlyArray<{ lien: Lien['type']; cibles: readonly TypeObjet[] }>>

export type LienGerable = { readonly lien: Lien['type']; readonly cibles: readonly TypeObjet[] }

/** Une décision n'a de liens à gérer que tant qu'il n'est pas décidé : ensuite, ses liens sont la trace de la décision. */
const STATUTS_DECISION_LIENS: ReadonlySet<string> = new Set(['brouillon', 'soumise'])

export const liensGerablesDuType = (type: TypeObjet): readonly LienGerable[] => LIENS_GERABLES[type]

/** Le lien est-il gérable à la main pour ce type source et ce type de cible ? */
export const lienGerable = (source: TypeObjet, lien: Lien['type'], cible: TypeObjet): boolean =>
  LIENS_GERABLES[source].some((l) => l.lien === lien && (l.cibles as readonly TypeObjet[]).includes(cible))

/** Les liens d'un objet se gèrent-ils dans cet état ? (L'état modifiable lui-même est contrôlé à part, par `estModifiable`.) */
export const liensGerablesDansEtat = (type: TypeObjet, statut: string): boolean => type !== 'decision' || STATUTS_DECISION_LIENS.has(statut)

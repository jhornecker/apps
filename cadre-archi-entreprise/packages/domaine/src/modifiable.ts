import type { TypeObjet } from './id.ts'

/**
 * Ce qu'on peut modifier à la main, par type : la **seule** description de l'éditable (le formulaire de modification
 * et le contrôle du serveur en dérivent). Ne sont jamais modifiables, pour aucun type : `id`, `type`, auteur et dates
 * (posés par le serveur), `liens`, `commentaires` et `piecesJointes` (leurs commandes), l'historique.
 * Le statut ne se change que par les transitions du cycle de vie, jamais par un champ libre.
 */
/** Champs de l'extension Capacité (L5-E01) : modifiables seulement avec l'extension active (contrôlé par `modifierObjet`). */
export const CHAMPS_CAPACITE = ['taille', 'chargeJh', 'confiance', 'accompagnementPct'] as const

/**
 * UX-E20-F07 : seule la confiance de l'extension Capacité reste modifiable sur l'initiative. Taille, charge et accompagnement sont calculés
 * (`calcules` de la fiche) ; les lots gardent les leurs.
 */
export const CHAMPS_CAPACITE_INITIATIVE = ['confiance'] as const

/**
 * Champs retirés de la modification d'une initiative (UX-E20-F06, F07) et opération qui les remplace (`null` : calculé, rien à saisir).
 * `modifierObjet` les refuse (`champ_non_modifiable`) en nommant l'opération dans le détail. `valeur.cout` : le coût passe par le budget.
 */
export const CHAMPS_INITIATIVE_REMPLACES: Readonly<Record<string, string | null>> = {
  echeance: 'definirCalendrier',
  dateSouhaitee: 'definirCalendrier',
  dureeTrimestres: 'definirCalendrier',
  taille: null,
  chargeJh: null,
  accompagnementPct: null,
  'valeur.cout': 'definirSousEnveloppes',
}

export const CHAMPS_MODIFIABLES = {
  initiative: ['titre', 'tags', 'categorie', 'sponsor', 'porteur', 'portefeuille', 'origine', 'valeur', 'corps', ...CHAMPS_CAPACITE_INITIATIVE],
  decision: ['titre', 'decideur', 'typeInstance', 'portefeuille', 'tags', 'corps'],
  gap: ['titre', 'priorite', 'etatActuel', 'etatCible', 'echeance', 'tags', 'corps'],
  enjeu: ['titre', 'origine', 'porteur', 'horizon', 'tags', 'corps'],
  capacite: ['titre', 'responsableMetier', 'maturiteActuelle', 'maturiteCible', 'criticite', 'tags', 'corps'],
  nc: ['titre', 'gravite', 'source', 'responsable', 'echeance', 'tags', 'corps'],
  exercice: ['titre', 'tags', 'corps'],
  // UX-E10-F04 : les versions passent par leurs commandes (`enregistrerVersion`, `positionnerVersion`, `retirerVersion`).
  technologie: ['titre', 'tags', 'categorie', 'produitEndoflife', 'corps'],
  // UX-E10-F07 : graphe et verdicts passent par leurs commandes ; une évaluation validée n'est plus modifiable.
  // UX-E17 : une idée se modifie par `modifierIdee` seulement (le demandeur ou l'architecte, tant qu'elle est à l'étude).
  idee: [],
  // UX-E23 : le graphe de circulation passe par `enregistrerCirculation`, jamais par la modification de la fiche.
  donnee_maitre: ['titre', 'domaine', 'description', 'resume'],
  instance: ['titre', 'typeInstance', 'organe', 'portefeuille', 'date', 'dureeMin', 'membres', 'tags', 'corps'],
  // Commandes dédiées (`modifierRegle`, `mettreAJourApplication`) ; listés ici pour que le formulaire ait une seule source.
  regle: ['titre', 'niveau', 'force', 'verification', 'critere', 'applicabilite', 'source', 'corps'],
  application: [
    'titre', 'domaine', 'responsableMetier', 'responsableIt', 'nature', 'editeur', 'version', 'stack', 'hebergement', 'finSupport',
    // UX-E10-F02 (RG-NRE-12) : les notes `adequationFonctionnelle` et `santeTechnique` passent par `retenirNotes`.
    'time', 'timeJustification', 'criticite', 'corps',
  ],
} as const satisfies Record<TypeObjet, readonly string[]>

/** États dans lesquels un objet reste modifiable ; hors de cette liste (statut final ou décidé), il est en lecture seule. */
export const STATUTS_MODIFIABLES = {
  initiative: ['brouillon', 'en_qualification', 'en_instruction', 'en_arbitrage', 'decidee', 'en_realisation'],
  // Une décision décidée reste modifiable pour son texte seulement (voir `CHAMPS_APRES_DECISION` ; RG-DEC-01, hypothèse de l'ADR projet) : la trace est l'historique.
  decision: ['brouillon', 'soumise', 'acceptee', 'rejetee', 'remplacee', 'depreciee'],
  gap: ['ouvert', 'couvert'],
  // UX-E42-F06 : un enjeu déprécié reste modifiable, comme avant (RG-DEP-09 : on rattache un opérationnel déprécié avant de le rétablir).
  enjeu: ['propose', 'valide', 'deprecie'],
  capacite: ['active'],
  nc: ['ouverte', 'en_remediation'],
  instance: ['planifiee', 'ordre_du_jour_valide'],
  exercice: ['ouvert'],
  technologie: ['active'],
  idee: [],
  donnee_maitre: ['active'],
  regle: ['brouillon', 'active'],
  application: ['actuelle', 'cible', 'a_decommissionner', 'decommissionnee'],
} as const satisfies Record<TypeObjet, readonly string[]>

/**
 * Champs qui restent modifiables une fois l'objet **décidé** : le texte (correction, précision), jamais ce qui engage la décision
 * (le décideur). Les types absents n'ont pas de restriction par état.
 */
export const CHAMPS_APRES_DECISION = {
  decision: ['titre', 'tags', 'corps'],
} as const satisfies Partial<Record<TypeObjet, readonly string[]>>

/** Décision tant qu'elle n'est pas décidée : tous les champs ; décidé : le texte seulement. */
const ETATS_NON_DECIDES: Partial<Record<TypeObjet, readonly string[]>> = { decision: ['brouillon', 'soumise'] }

export const champsModifiables = (type: TypeObjet): readonly string[] => CHAMPS_MODIFIABLES[type]

/** Champs modifiables d'un objet **dans son état actuel** (vide si l'état ne permet aucune modification). */
export const champsModifiablesDansEtat = (type: TypeObjet, statut: string): readonly string[] => {
  if (!estModifiable(type, statut)) return []
  const restreints = (CHAMPS_APRES_DECISION as Partial<Record<TypeObjet, readonly string[]>>)[type]
  const nonDecides = ETATS_NON_DECIDES[type]
  return restreints === undefined || nonDecides === undefined || nonDecides.includes(statut) ? CHAMPS_MODIFIABLES[type] : restreints
}

export const estModifiable = (type: TypeObjet, statut: string): boolean => (STATUTS_MODIFIABLES[type] as readonly string[]).includes(statut)

/** Types dont la modification passe par une commande dédiée plutôt que par `ModifierObjet`. */
export const TYPES_A_COMMANDE_DEDIEE: readonly TypeObjet[] = ['regle', 'application', 'idee']

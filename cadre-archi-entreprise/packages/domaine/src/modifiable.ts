import type { TypeObjet } from './id.ts'

/**
 * Ce qu'on peut modifier à la main, par type : la **seule** description de l'éditable (le formulaire de modification
 * et le contrôle du serveur en dérivent). Ne sont jamais modifiables, pour aucun type : `id`, `type`, auteur et dates
 * (posés par le serveur), `liens`, `commentaires` et `piecesJointes` (leurs commandes), l'historique.
 * Le statut ne se change que par les transitions du cycle de vie, jamais par un champ libre.
 */
export const CHAMPS_MODIFIABLES = {
  initiative: ['titre', 'tags', 'categorie', 'sponsor', 'porteur', 'echeance', 'portefeuille', 'origine', 'dateSouhaitee', 'valeur', 'corps'],
  adr: ['titre', 'decideur', 'tags', 'corps'],
  gap: ['titre', 'priorite', 'etatActuel', 'etatCible', 'tags', 'corps'],
  enjeu: ['titre', 'origine', 'porteur', 'indicateur', 'horizon', 'tags', 'corps'],
  capacite: ['titre', 'responsableMetier', 'maturiteActuelle', 'maturiteCible', 'criticite', 'tags', 'corps'],
  nc: ['titre', 'gravite', 'source', 'responsable', 'echeance', 'tags', 'corps'],
  revue: ['titre', 'instance', 'date', 'dureeMin', 'membres', 'tags', 'corps'],
  // Commandes dédiées (`modifierRegle`, `mettreAJourApplication`) ; listés ici pour que le formulaire ait une seule source.
  regle: ['titre', 'niveau', 'force', 'verification', 'critere', 'applicabilite', 'source', 'corps'],
  application: [
    'titre', 'domaine', 'responsableMetier', 'responsableIt', 'nature', 'editeur', 'version', 'stack', 'hebergement', 'finSupport',
    'time', 'timeJustification', 'criticite', 'adequationFonctionnelle', 'santeTechnique', 'corps',
  ],
} as const satisfies Record<TypeObjet, readonly string[]>

/** États dans lesquels un objet reste modifiable ; hors de cette liste (statut final ou décidé), il est en lecture seule. */
export const STATUTS_MODIFIABLES = {
  initiative: ['brouillon', 'en_qualification', 'en_instruction', 'en_arbitrage', 'decidee', 'en_realisation'],
  // Un ADR décidé reste modifiable pour son texte seulement (voir `CHAMPS_APRES_DECISION`) : la trace est l'historique.
  adr: ['brouillon', 'propose', 'accepte', 'refuse', 'remplace', 'deprecie'],
  gap: ['ouvert', 'couvert'],
  enjeu: ['propose', 'valide'],
  capacite: ['active'],
  nc: ['ouverte', 'en_remediation'],
  revue: ['planifiee', 'ordre_du_jour_valide'],
  regle: ['brouillon', 'active'],
  application: ['actuelle', 'cible', 'a_decommissionner', 'decommissionnee'],
} as const satisfies Record<TypeObjet, readonly string[]>

/**
 * Champs qui restent modifiables une fois l'objet **décidé** : le texte (correction, précision), jamais ce qui engage la décision
 * (le décideur). Les types absents n'ont pas de restriction par état.
 */
export const CHAMPS_APRES_DECISION = {
  adr: ['titre', 'tags', 'corps'],
} as const satisfies Partial<Record<TypeObjet, readonly string[]>>

/** ADR tant qu'il n'est pas décidé : tous les champs ; décidé : le texte seulement. */
const ETATS_NON_DECIDES: Partial<Record<TypeObjet, readonly string[]>> = { adr: ['brouillon', 'propose'] }

export const champsModifiables = (type: TypeObjet): readonly string[] => CHAMPS_MODIFIABLES[type]

/** Champs modifiables d'un objet **dans son état actuel** (vide si l'état ne permet aucune modification). */
export const champsModifiablesDansEtat = (type: TypeObjet, statut: string): readonly string[] => {
  if (!estModifiable(type, statut)) return []
  const restreints = (CHAMPS_APRES_DECISION as Partial<Record<TypeObjet, readonly string[]>>)[type]
  const nonDecides = ETATS_NON_DECIDES[type]
  return restreints !== undefined && nonDecides !== undefined && !nonDecides.includes(statut) ? restreints : CHAMPS_MODIFIABLES[type]
}

export const estModifiable = (type: TypeObjet, statut: string): boolean => (STATUTS_MODIFIABLES[type] as readonly string[]).includes(statut)

/** Types dont la modification passe par une commande dédiée plutôt que par `ModifierObjet`. */
export const TYPES_A_COMMANDE_DEDIEE: readonly TypeObjet[] = ['regle', 'application']

import type { TypeObjet } from './id.ts'

/**
 * Ce qu'on peut modifier à la main, par type : la **seule** description de l'éditable (le formulaire de modification
 * et le contrôle du serveur en dérivent). Ne sont jamais modifiables, pour aucun type : `id`, `type`, auteur et dates
 * (posés par le serveur), `liens`, `commentaires` et `piecesJointes` (leurs commandes), l'historique.
 * Le statut ne se change que par les transitions du cycle de vie, jamais par un champ libre.
 */
export const CHAMPS_MODIFIABLES = {
  initiative: ['titre', 'tags', 'categorie', 'sponsor', 'porteur', 'echeance', 'valeur', 'corps'],
  adr: ['titre', 'decideur', 'tags', 'corps'],
  gap: ['titre', 'priorite', 'etatActuel', 'etatCible', 'tags', 'corps'],
  enjeu: ['titre', 'origine', 'porteur', 'indicateur', 'horizon', 'tags', 'corps'],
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
  adr: ['brouillon', 'propose'],
  gap: ['ouvert', 'couvert'],
  enjeu: ['propose', 'valide'],
  nc: ['ouverte', 'en_remediation'],
  revue: ['planifiee', 'ordre_du_jour_valide'],
  regle: ['brouillon', 'active'],
  application: ['actuelle', 'cible', 'a_decommissionner', 'decommissionnee'],
} as const satisfies Record<TypeObjet, readonly string[]>

export const champsModifiables = (type: TypeObjet): readonly string[] => CHAMPS_MODIFIABLES[type]

export const estModifiable = (type: TypeObjet, statut: string): boolean => (STATUTS_MODIFIABLES[type] as readonly string[]).includes(statut)

/** Types dont la modification passe par une commande dédiée plutôt que par `ModifierObjet`. */
export const TYPES_A_COMMANDE_DEDIEE: readonly TypeObjet[] = ['regle', 'application']

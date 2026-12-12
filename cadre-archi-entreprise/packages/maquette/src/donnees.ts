import type { Role } from '@cadre/domaine'
import type { PersonneAffichee } from '@cadre/application'

/** Utilisateur fictif de chaque rôle (identifiants des personnes fictives des seeds de Distrinova). */
export const UTILISATEURS_MAQUETTE: Readonly<Record<Role, string>> = { architecte: 'a.durand', decideur: 'c.bernard', porteur: 'm.martin', lecteur: 'k.leroy', responsable_production: 'p.lambert' }

/** Personnes fictives proposées par le bandeau : chacune avec son rôle. La lectrice (`e.moreau`) n'a aucun périmètre : lecteur transverse du Flash. */
export const PERSONNES_MAQUETTE: readonly { id: string; role: Role | null; nom?: string }[] = [
  { id: 'a.durand', role: 'architecte' },
  { id: 'c.bernard', role: 'decideur' },
  { id: 'm.martin', role: 'porteur' },
  { id: 'k.leroy', role: 'lecteur' },
  { id: 'e.moreau', role: 'lecteur' },
  { id: 'p.lambert', role: 'responsable_production' },
  // Personne connectée sans aucun rôle (idéation, UX-E17) : elle ne voit que le menu « Idées » (droits `AUTHENTIFIES`, `roles: []`).
  { id: 'c.lefevre', role: null, nom: 'Chloé Lefèvre (maquette)' },
]

/**
 * Annuaire fictif des noms (UX-E17) : ce que le serveur sert pour les personnes citées par une idée, même à une personne sans rôle. Les collègues qui ne font que
 * soutenir (`collegue-NN`) n'y figurent pas : leurs noms ne sont jamais affichés. Les directions viennent de l'annuaire de l'entreprise, jamais d'une saisie dans Cadre.
 */
export const ANNUAIRE_IDEATION: Readonly<Record<string, PersonneAffichee>> = {
  'c.lefevre': { nom: 'Chloé Lefèvre', direction: 'Direction commerciale' },
  'm.pinel': { nom: 'Marc Pinel', direction: 'Magasins' },
  's.benali': { nom: 'Sonia Benali', direction: 'Logistique' },
  'a.durand': { nom: 'A. Durand', direction: null },
  'c.bernard': { nom: 'C. Bernard', direction: null },
  'm.martin': { nom: 'M. Martin', direction: null },
  'systeme': { nom: 'Cadre', direction: null },
}

/** Nom affiché en haut à droite pour chaque rôle. */
export const NOMS_PAR_ROLE: Readonly<Record<Role, string>> = {
  architecte: 'Architecte (maquette)',
  decideur: 'Décideur (maquette)',
  porteur: 'Porteur (maquette)',
  lecteur: 'Lecteur (maquette)',
  responsable_production: 'Responsable de la production (maquette)',
}

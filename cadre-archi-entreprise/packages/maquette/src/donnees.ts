import type { Role } from '@cadre/domaine'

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

/** Personnes fictives de l'idéation qui ne se connectent pas : elles déposent, soutiennent et commentent dans le jeu rejoué (sans rôle, comme tout collègue). */
export const COLLEGUES_IDEATION: Readonly<Record<string, string>> = { 'm.pinel': 'Marc Pinel, Magasins', 's.benali': 'Sonia Benali, Logistique' }

/** Nom affiché en haut à droite pour chaque rôle. */
export const NOMS_PAR_ROLE: Readonly<Record<Role, string>> = {
  architecte: 'Architecte (maquette)',
  decideur: 'Décideur (maquette)',
  porteur: 'Porteur (maquette)',
  lecteur: 'Lecteur (maquette)',
  responsable_production: 'Responsable de la production (maquette)',
}

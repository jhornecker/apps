import type { Role } from '@cadre/domaine'

/** Utilisateur fictif de chaque rôle (identifiants des personnes fictives des seeds de Distrinova). */
export const UTILISATEURS_MAQUETTE: Readonly<Record<Role, string>> = { architecte: 'a.durand', decideur: 'c.bernard', porteur: 'm.martin', lecteur: 'k.leroy' }

/** Nom affiché en haut à droite pour chaque rôle. */
export const NOMS_PAR_ROLE: Readonly<Record<Role, string>> = {
  architecte: 'Architecte (maquette)',
  decideur: 'Décideur (maquette)',
  porteur: 'Porteur (maquette)',
  lecteur: 'Lecteur (maquette)',
}

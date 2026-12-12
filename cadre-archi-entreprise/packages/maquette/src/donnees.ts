import type { Role } from '@cadre/domaine'
import { personnesMaquette } from './donnees-utilisateurs.ts'

/** Utilisateur fictif de chaque rôle (identifiants du registre `personnesMaquette()`). */
export const UTILISATEURS_MAQUETTE: Readonly<Record<Role, string>> = { architecte: 'a.durand', decideur: 'c.bernard', porteur: 'm.martin', lecteur: 'k.leroy', responsable_production: 'p.lambert' }

/** Personnes du bandeau, dans l'ordre d'affichage. Leur rôle et leur identité viennent du registre unique `personnesMaquette()` (annuaire de Paramétrage > Utilisateurs). */
const IDS_BANDEAU = ['a.durand', 'c.bernard', 'm.martin', 'k.leroy', 'e.moreau', 'p.lambert', 'c.lefevre'] as const

/**
 * Personnes fictives proposées par le bandeau : chacune avec son rôle d'annuaire. La lectrice (`e.moreau`) n'a aucun périmètre : lecteur transverse du Flash.
 * `c.lefevre` est connectée sans aucun rôle (idéation, UX-E17) : elle ne voit que le menu « Idées » (droits `AUTHENTIFIES`, `roles: []`).
 */
export const PERSONNES_MAQUETTE: readonly { id: string; role: Role | null; nom?: string }[] = IDS_BANDEAU.map((id) => {
  const personne = personnesMaquette().find((x) => x.id === id)
  if (personne === undefined) throw new Error(`personne_maquette_absente: ${id}`)
  return id === 'c.lefevre' ? { id, role: personne.role, nom: `${personne.nom} (maquette)` } : { id, role: personne.role }
})

/** Nom affiché en haut à droite pour chaque rôle. */
export const NOMS_PAR_ROLE: Readonly<Record<Role, string>> = {
  architecte: 'Architecte (maquette)',
  decideur: 'Décideur (maquette)',
  porteur: 'Porteur (maquette)',
  lecteur: 'Lecteur (maquette)',
  responsable_production: 'Responsable de la production (maquette)',
}

import { estPersonneDesignee, type Initiative } from '@cadre/domaine'
import type { Utilisateur } from '../ports/identite.ts'

/** Architecte, ou porteur (chef de projet ou créateur) de l'initiative, quel que soit son statut non final : la règle commune du consommé et de la rallonge. */
export const roleArchitecteOuPorteurDeLaSienne = (i: Initiative, utilisateur: Utilisateur): boolean =>
  utilisateur.roles.includes('architecte') || (utilisateur.roles.includes('porteur') && (estPersonneDesignee(i.porteur, utilisateur.id, utilisateur.idAnnuaire) || i.creePar === utilisateur.id))

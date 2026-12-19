import type { Idee } from '@cadre/domaine'
import type { Utilisateur } from '../ports/identite.ts'

/** Une idée archivée n'est vue que de l'architecte et du demandeur (LLD § 5 bis.1) ; ailleurs, elle n'existe pas. */
export const voitArchivee = (u: Utilisateur, idee: Pick<Idee, 'creePar'>): boolean => u.roles.includes('architecte') || idee.creePar === u.id

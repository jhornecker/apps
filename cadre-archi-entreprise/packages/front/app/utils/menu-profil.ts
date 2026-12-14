import type { Rubrique } from '~/utils/menu'

/**
 * Vues par rôle (UX-E27-F05, provisoire) : ce que le menu montre à chaque profil. Le serveur applique les droits ; le menu ne fait que les refléter :
 * une entrée masquée n'est pas dans le menu, une entrée « en lecture » porte une pastille, un groupe replié se rouvre d'un clic.
 * Le directeur hors DSI n'a pas encore de rôle propre : il voit le menu du lecteur transverse tant que le rôle n'existe pas.
 */
export type ProfilMenu = 'architecte' | 'gouvernance' | 'manager' | 'lecteur'
export type AccesMenu = 'complet' | 'lecture' | 'masque'

const ROLES_PAR_PROFIL: readonly (readonly [string, ProfilMenu])[] = [['architecte', 'architecte'], ['decideur', 'gouvernance'], ['porteur', 'manager'], ['lecteur', 'lecteur']]

/** Profil le plus élevé parmi les rôles de la personne ; sans rôle connu, le menu reste celui de l'architecte (le filtrage des rôles de `menu.ts` s'applique seul). */
export const profilDeRoles = (roles: readonly string[]): ProfilMenu => ROLES_PAR_PROFIL.find(([role]) => roles.includes(role))?.[1] ?? 'architecte'

const LECTURE_ARCHITECTURE = { capacites: 'lecture', donnees_maitres: 'lecture', nc: 'lecture', regles: 'lecture', technologies: 'lecture' } as const

const ACCES: Readonly<Record<ProfilMenu, Readonly<Record<string, AccesMenu>>>> = {
  architecte: {},
  gouvernance: { applications: 'lecture', ...LECTURE_ARCHITECTURE, import: 'masque', sante: 'masque', lots_ecriture: 'masque' },
  manager: { ...LECTURE_ARCHITECTURE, import: 'masque', parametrage: 'masque', sante: 'masque' },
  lecteur: {
    initiatives: 'lecture', roadmap: 'lecture', budget: 'masque', applications: 'lecture', decisions: 'lecture', instances: 'lecture', enjeux: 'lecture',
    matrice_gaps: 'lecture', adherences: 'lecture', ...LECTURE_ARCHITECTURE, portefeuilles: 'masque', import: 'masque', parametrage: 'masque', sante: 'masque', lots_ecriture: 'masque',
  },
}

export const accesRubrique = (profil: ProfilMenu, cle: string): AccesMenu => ACCES[profil][cle] ?? 'complet'

/** Groupes fermés par défaut : Architecture pour la gouvernance, le manager et le lecteur. */
export const groupeReplieParDefaut = (profil: ProfilMenu, groupe: Rubrique['groupe']): boolean => groupe === 'architecture' && profil !== 'architecte'

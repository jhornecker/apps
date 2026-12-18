import type { Rubrique } from '~/utils/menu'

/**
 * Vues par profil (carte des accès du porteur, 18 décembre 2026 ; front seulement, les droits du serveur viendront plus tard).
 * Personne n'intervient sur tout : l'admin voit tout ; l'architecte est restreint ; la gouvernance, le porteur et le lecteur ont chacun leur menu.
 * Une entrée masquée n'est pas dans le menu (et sa page renvoie au Flash), une entrée « en lecture » porte une pastille, un groupe replié se rouvre d'un clic.
 * Le serveur applique toujours les droits : le front ne fait que masquer.
 */
export const PROFILS = ['admin', 'architecte', 'decideur', 'gouvernance', 'manager', 'lecteur'] as const
export type ProfilMenu = (typeof PROFILS)[number]
export type AccesMenu = 'complet' | 'lecture' | 'masque'

/**
 * Rôle de l'IdP → profil, du plus élevé au plus bas. Le rôle Entra `architecte` donne l'accès complet (il devient `admin` côté serveur plus tard) ;
 * l'architecte restreint n'a pas encore de rôle propre : on ne l'atteint que par « Voir en tant que ».
 * Gouvernance = rôle à part (`gouvernance`, à créer côté serveur) ; le décideur est au-dessus : il voit tout ce que voit la gouvernance, plus le détail d'architecture des initiatives, et rend les décisions (porteur, 18 déc. 8h26).
 */
const ROLES_PAR_PROFIL: readonly (readonly [string, ProfilMenu])[] = [
  ['admin', 'admin'], ['architecte', 'admin'], ['decideur', 'decideur'], ['gouvernance', 'gouvernance'], ['porteur', 'manager'], ['lecteur', 'lecteur'], ['responsable_production', 'lecteur'],
]

/** Profil le plus élevé parmi les rôles de la personne ; sans rôle connu, le menu reste complet (le filtrage des rôles de `menu.ts` s'applique seul). */
export const profilDeRoles = (roles: readonly string[]): ProfilMenu => ROLES_PAR_PROFIL.find(([role]) => roles.includes(role))?.[1] ?? 'admin'

/** Rôles que le front prête à un profil vu « en tant que » (boutons encore décidés par `aRole`) ; l'architecte restreint n'en a aucun. */
export const ROLES_DU_PROFIL: Readonly<Record<ProfilMenu, readonly string[]>> = {
  admin: ['architecte'], architecte: [], decideur: ['decideur'], gouvernance: ['gouvernance'], manager: ['porteur'], lecteur: ['lecteur'],
}

const ADMINISTRATION_MASQUEE = { portefeuilles: 'masque', import: 'masque', parametrage: 'masque', sante: 'masque', lots_ecriture: 'masque' } as const

const GOUVERNANCE = {
  initiatives: 'lecture', applications: 'lecture', matrice_gaps: 'masque', adherences: 'masque',
  capacites: 'masque', donnees_maitres: 'masque', nc: 'masque', regles: 'masque', technologies: 'masque', ...ADMINISTRATION_MASQUEE,
} as const

const ACCES: Readonly<Record<ProfilMenu, Readonly<Record<string, AccesMenu>>>> = {
  admin: {},
  // Architecte (restreint) : applications, capacités, technologies, règles, Design Authority ; voit les initiatives par ce qu'elles touchent ; ni budget, ni arbitrage, ni paramétrage.
  architecte: { initiatives: 'lecture', roadmap: 'lecture', budget: 'masque', arbitrage: 'masque', enjeux: 'lecture', ...ADMINISTRATION_MASQUEE },
  // Gouvernance : budget, arbitrage, instances, roadmap, enjeux ; lit initiatives et applications ; le détail d'architecture et les objets secondaires lui sont masqués.
  gouvernance: GOUVERNANCE,
  // Décideur : la vue de la gouvernance (il est au-dessus) ; il garde en plus l'onglet Architecture des initiatives et rend les décisions (rôle `decideur`).
  decideur: GOUVERNANCE,
  // Porteur : ses projets, les idées et le Flash ; tout le reste lui est masqué.
  manager: {
    roadmap: 'masque', budget: 'masque', arbitrage: 'masque', applications: 'masque', decisions: 'masque', instances: 'masque', enjeux: 'masque', matrice_gaps: 'masque',
    adherences: 'masque', capacites: 'masque', donnees_maitres: 'masque', nc: 'masque', regles: 'masque', technologies: 'masque', ...ADMINISTRATION_MASQUEE,
  },
  lecteur: {
    initiatives: 'lecture', roadmap: 'lecture', budget: 'masque', arbitrage: 'masque', applications: 'lecture', decisions: 'lecture', instances: 'lecture', enjeux: 'lecture',
    matrice_gaps: 'lecture', adherences: 'lecture', capacites: 'lecture', donnees_maitres: 'lecture', nc: 'lecture', regles: 'lecture', technologies: 'lecture', ...ADMINISTRATION_MASQUEE,
  },
}

export const accesRubrique = (profil: ProfilMenu, cle: string): AccesMenu => ACCES[profil][cle] ?? 'complet'

/** Groupes fermés par défaut : Architecture, sauf pour l'admin et l'architecte. */
export const groupeReplieParDefaut = (profil: ProfilMenu, groupe: Rubrique['groupe']): boolean => groupe === 'architecture' && profil !== 'admin' && profil !== 'architecte'

/** Onglets de fiche masqués par profil et par type d'objet (le détail d'architecture pour la gouvernance, le budget pour l'architecte). */
const ONGLETS_MASQUES: Readonly<Record<ProfilMenu, Readonly<Record<string, readonly string[]>>>> = {
  admin: {},
  architecte: { initiative: ['planning-budget'] },
  decideur: { application: ['adequation-technique'] },
  gouvernance: { initiative: ['architecture'], application: ['adequation-technique'] },
  manager: {},
  lecteur: {},
}

export const ongletMasque = (profil: ProfilMenu, type: string, cle: string): boolean => ONGLETS_MASQUES[profil][type]?.includes(cle) === true

/**
 * Écran Paramétrage > Utilisateurs (UX-E15-F07) : types de l'API (`GET /parametrage/personnes`) et quelques aides d'affichage. Le serveur
 * calcule tout ce qui compte (rôles permis, gestes, compteurs, personnes « à traiter ») ; le front ne déduit aucun droit.
 */
export type RoleUtilisateur = 'architecte' | 'decideur' | 'responsable_production' | 'porteur' | 'lecteur'
export type GesteUtilisateurApi = { permis: boolean; raison?: 'dernier_architecte' | 'propre_role' | 'sans_role' }
export type LignePersonneApi = {
  id: string
  nom: string
  adresse: string
  role: RoleUtilisateur | null
  origine: 'sso' | 'invite'
  derniereConnexion: string | null
  invitationEnvoyeeLe: string | null
  moi: boolean
  gestes: { changerRole: GesteUtilisateurApi; retirer: GesteUtilisateurApi }
}
export type LecturePersonnesApi = {
  client: string | null
  /** Instant du serveur : il fixe le « hier » et le « il y a 3 jours » (le navigateur ne lit pas sa propre horloge). */
  maintenant: string
  moi: string
  domaines: string[]
  aTraiter: LignePersonneApi[]
  personnes: LignePersonneApi[]
  total: number
  filtres: { role: RoleUtilisateur; nombre: number }[]
  roles: RoleUtilisateur[]
  roleParDefaut: RoleUtilisateur
}
export type AccesUtilisateursApi = { ouvert: boolean }

/** Quand une connexion a eu lieu, par rapport au « maintenant » du serveur : le même jour, la veille, ou n jours plus tôt (jours civils locaux). */
export type Quand = { type: 'aujourdhui' | 'hier' | 'jours' | 'date'; jours: number; date: Date }

const jourLocal = (d: Date): number => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)

export const quand = (iso: string, maintenant: string): Quand => {
  const date = new Date(iso)
  const jours = Math.max(0, jourLocal(new Date(maintenant)) - jourLocal(date))
  return { type: jours === 0 ? 'aujourdhui' : jours === 1 ? 'hier' : jours <= 7 ? 'jours' : 'date', jours, date }
}

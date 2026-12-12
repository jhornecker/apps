/**
 * Écran Paramétrage > Utilisateurs (UX-E15-F07) : types de l'API (`GET /parametrage/personnes`) et quelques aides d'affichage. Le serveur
 * calcule tout ce qui compte (rôles permis, gestes, compteurs, personnes « à traiter ») ; le front ne déduit aucun droit.
 */
export type RoleUtilisateur = 'architecte' | 'decideur' | 'responsable_production' | 'porteur' | 'lecteur'
export type { GesteUtilisateurApi, LignePersonneApi, LecturePersonnesApi, AccesUtilisateursApi } from '../api/parametrage.types'

/** Quand une connexion a eu lieu, par rapport au « maintenant » du serveur : le même jour, la veille, ou n jours plus tôt (jours civils locaux). */
export type Quand = { type: 'aujourdhui' | 'hier' | 'jours' | 'date'; jours: number; date: Date }

const jourLocal = (d: Date): number => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)

export const quand = (iso: string, maintenant: string): Quand => {
  const date = new Date(iso)
  const jours = Math.max(0, jourLocal(new Date(maintenant)) - jourLocal(date))
  return { type: jours === 0 ? 'aujourdhui' : jours === 1 ? 'hier' : jours <= 7 ? 'jours' : 'date', jours, date }
}

import { type Application } from '@cadre/domaine'

export type EntreeNoterArchitecture = {
  id: string
  /** Note de l'architecte (niveau 1), de 1 à 5 ; `null` l'efface. */
  note: number | null
  commentaire?: string | null | undefined
}


/** Note de l'architecte appliquée en mémoire (partagée avec `noterApplication`) ; sans changement, rend l'application elle-même. */
export const appliquerNoteArchitecte = (app: Application, note: number | null, commentaire: string | null, par: string, le: string): Application => {
  const actuelle = app.architecture.noteArchitecte
  if (note === null ? actuelle === null : actuelle?.note === note && actuelle.commentaire === commentaire) return app
  const noteArchitecte = note === null ? null : { note, commentaire, provenance: 'saisi' as const, par, le }
  return { ...app, architecture: { ...app.architecture, noteArchitecte } }
}

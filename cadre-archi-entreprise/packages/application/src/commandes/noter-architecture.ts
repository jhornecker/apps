import { AppId, err, NoteSurCinq, ok, type Application, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeNoterArchitecture = {
  id: string
  /** Note de l'architecte (niveau 1), de 1 à 5 ; `null` l'efface. */
  note: number | null
  commentaire?: string | null | undefined
}

const COMMENTAIRE_MAX = 1000

/** Note de l'architecte appliquée en mémoire (partagée avec `noterApplication`) ; sans changement, rend l'application elle-même. */
export const appliquerNoteArchitecte = (app: Application, note: number | null, commentaire: string | null, par: string, le: string): Application => {
  const actuelle = app.architecture.noteArchitecte
  if (note === null ? actuelle === null : actuelle?.note === note && actuelle.commentaire === commentaire) return app
  const noteArchitecte = note === null ? null : { note, commentaire, provenance: 'saisi' as const, par, le }
  return { ...app, architecture: { ...app.architecture, noteArchitecte } }
}

/**
 * Note d'architecture de niveau 1 (UX-E10-F06, RG-NAR-01) : saisie par l'architecte, provenance `saisi` (LLD N6-7), auteur et date posés
 * ici. Sans changement, rien n'est écrit. Les avis par famille (niveau 2) ne sont jamais touchés.
 */
export const noterArchitecture =
  (deps: DepsEcriture) =>
  async (entree: EntreeNoterArchitecture): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'noterArchitecture', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
    if (entree.note !== null && !NoteSurCinq.safeParse(entree.note).success) return err(validation('note', 'valeur_invalide'))
    const commentaire = typeof entree.commentaire === 'string' && entree.commentaire.trim() !== '' ? entree.commentaire.trim() : null
    if (commentaire !== null && commentaire.length > COMMENTAIRE_MAX) return err(validation('commentaire', 'trop_long'))
    if (entree.note === null && commentaire !== null) return err(validation('commentaire', 'valeur_invalide'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      const app = lu.valeur
      const applique = appliquerNoteArchitecte(app, entree.note, commentaire, par, deps.horloge.aujourdhui())
      if (applique === app) return ok(app)
      const ecrit = await enregistrer(deps, applique, par, noteAction('noterArchitecture'))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }

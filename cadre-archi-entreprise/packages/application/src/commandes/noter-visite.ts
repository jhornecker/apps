import { err, ok, EntreeNoterVisite, type Result, type SortieNoterVisite } from '@cadre/domaine'
import type { DepsFlashProfil } from '../requetes/flash-profil.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'

/**
 * Note la visite du jour de la personne connectée (LLD flash-profil 2.5, RG-FLP-06), une fois son Flash affiché. Tout rôle reconnu. Le jour vient de l'horloge,
 * la personne de la session : l'entrée est vide. Plusieurs visites le même jour ne changent rien (règle `noterVisite` du domaine, appliquée par le journal). C'est le code qui écrit.
 */
export const noterVisite =
  (deps: DepsFlashProfil) =>
  async (entree: unknown = {}): Promise<Result<SortieNoterVisite, ErreurCommande>> => {
    const acces = autoriser(deps, 'noterVisite')
    if (!acces.ok) return acces
    const lu = EntreeNoterVisite.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'invalide'))
    if (deps.visites === undefined) return err(validation('visites', 'journal_indisponible'))
    const jour = deps.horloge.aujourdhui()
    const note = await deps.visites.noter(acces.valeur.id, jour)
    return note.ok ? ok({ jour: note.valeur.courante }) : err(note.erreur)
  }

import { err, IdUtilisateurPerimetre, noterVisite, ok, type DateIso, type ErreurMetier, type Result, type VisiteUtilisateur } from '@cadre/domaine'
import type { JournalVisites } from '../ports/journal-visites.ts'

/** Journal des visites en mémoire, pour les tests et la maquette. `invalide` simule un fichier invalide (lecture et écriture en erreur). */
export class JournalVisitesMemoire implements JournalVisites {
  readonly #visites = new Map<string, VisiteUtilisateur>()
  readonly #invalide: boolean

  constructor(invalide = false) {
    this.#invalide = invalide
  }

  async lire(utilisateur: string): Promise<Result<VisiteUtilisateur | null, ErreurMetier>> {
    if (this.#invalide) return err({ code: 'validation', chemin: '', detail: 'visites_invalide' })
    return ok(this.#visites.get(utilisateur) ?? null)
  }

  async noter(utilisateur: string, jour: DateIso): Promise<Result<VisiteUtilisateur, ErreurMetier>> {
    if (this.#invalide) return err({ code: 'validation', chemin: '', detail: 'visites_invalide' })
    if (!IdUtilisateurPerimetre.safeParse(utilisateur).success) return err({ code: 'validation', chemin: 'utilisateur', detail: 'invalide' })
    const suivant = noterVisite(this.#visites.get(utilisateur) ?? null, jour)
    this.#visites.set(utilisateur, suivant)
    return ok(suivant)
  }
}

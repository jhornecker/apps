import { err, ok, PairesRapprochement, type ClePaire, type ErreurMetier, type PaireDecidee, type Result } from '@cadre/domaine'
import type { DepotPairesRapprochement } from '@cadre/application'
import { FichierJson } from './reactions-idees.ts'

/**
 * `rapprochement/paires.json` (UX-E24, LLD rapprochement-doublons § 2.1) : les paires décidées, exportées avec le référentiel. Le chemin dérive de la racine, jamais d'une
 * saisie. Fichier absent : aucune paire ; invalide : erreur, jamais écrasé. Lecture-modification sérialisée dans le processus, écriture atomique (temporaire puis `rename`).
 */
export class DepotPairesRapprochementFichiers implements DepotPairesRapprochement {
  readonly #fichier: FichierJson<PairesRapprochement>
  #file: Promise<unknown> = Promise.resolve()

  constructor(racine: string) {
    this.#fichier = new FichierJson(racine, 'rapprochement', 'paires.json', PairesRapprochement, {}, { code: 'validation', chemin: '', detail: 'paires_invalide' })
  }

  #serie<R>(tache: () => Promise<R>): Promise<R> {
    const suite = this.#file.then(tache)
    this.#file = suite.catch(() => undefined)
    return suite
  }

  lire(): Promise<Result<PairesRapprochement, ErreurMetier>> {
    return this.#fichier.lire()
  }

  decider(cle: ClePaire, paire: PaireDecidee): Promise<Result<void, ErreurMetier>> {
    return this.#serie(async () => {
      const courant = await this.#fichier.lire()
      if (!courant.ok) return courant
      if (Object.hasOwn(courant.valeur, cle)) return err({ code: 'paire_deja_decidee', cle })
      return this.#fichier.ecrire({ ...courant.valeur, [cle]: paire })
    })
  }

  retirer(cle: ClePaire): Promise<Result<void, ErreurMetier>> {
    return this.#serie(async () => {
      const courant = await this.#fichier.lire()
      if (!courant.ok) return courant
      if (!Object.hasOwn(courant.valeur, cle)) return ok(undefined)
      return this.#fichier.ecrire(Object.fromEntries(Object.entries(courant.valeur).filter(([k]) => k !== cle)))
    })
  }
}

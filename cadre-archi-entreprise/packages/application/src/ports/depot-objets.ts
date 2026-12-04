import type { NoteModification, Objet, ObjetId, Result, TypeObjet } from '@cadre/domaine'

/** Erreurs de stockage : codes neutres sans libellé, retournées (jamais levées). Les pannes techniques restent des exceptions. */
export type ErreurStockage =
  | { readonly code: 'objet_introuvable'; readonly id: string }
  | { readonly code: 'version_introuvable'; readonly id: string; readonly ref: string }
  | { readonly code: 'fichier_invalide'; readonly id: string; readonly detail: string }
  | { readonly code: 'chemin_hors_racine'; readonly id: string }

/** Une version historisée d'un objet. `ref` est unique pour l'objet et sert à la relire. */
export type Version = {
  readonly id: ObjetId
  readonly ref: string
  /** Instant ISO de l'écriture qui a remplacé cette version. */
  readonly date: string
  /** Auteur de cette écriture. */
  readonly auteur: string
  /** Version issue d'une modification faite directement dans les fichiers. */
  readonly horsApplication: boolean
  /** Note de cette écriture (use case, motif, snapshot) ; nulle si l'écriture n'en portait pas ou vient de hors application. */
  readonly note: NoteModification | null
}

/** Lire, écrire et historiser les objets du référentiel. */
export interface DepotObjets {
  lire(id: ObjetId): Promise<Result<Objet, ErreurStockage>>
  /** Objets valides d'un type ; les fichiers invalides sont ignorés (l'observateur les signale). */
  lister(type: TypeObjet): Promise<readonly Objet[]>
  /**
   * Crée ou remplace (dernière écriture gagnante) ; la version courante part dans l'historique avant écriture, **avec la note de
   * cette écriture**. Sans version courante (création), la note est ignorée.
   */
  ecrire(objet: Objet, auteur: string, note?: NoteModification): Promise<Result<Objet, ErreurStockage>>
  /** Suppression logique : l'objet n'est plus lisible ni listé, son historique reste. */
  supprimer(id: ObjetId, auteur: string): Promise<Result<void, ErreurStockage>>
  /**
   * Prend en compte une modification faite directement dans les fichiers : l'historique la marque
   * « hors application ». `true` si une modification a été enregistrée.
   */
  enregistrerModificationExterne(id: ObjetId): Promise<boolean>
  versions(id: ObjetId): Promise<readonly Version[]>
  lireVersion(id: ObjetId, ref: string): Promise<Result<Objet, ErreurStockage>>
}

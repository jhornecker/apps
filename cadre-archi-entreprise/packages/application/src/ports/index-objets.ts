import type { Lien, LienEntrant, Objet, ObjetId, TypeObjet } from '@cadre/domaine'

export type ResumeObjet = {
  readonly id: ObjetId
  readonly type: TypeObjet
  readonly titre: string
  readonly statut: string
}

export type FiltreListe = { readonly statut?: string }

/** Index dérivé et jetable : jamais la source de vérité. */
export interface Index {
  indexer(objet: Objet): Promise<void>
  retirer(id: ObjetId): Promise<void>
  /** Remplace tout le contenu (démarrage, commande `Reindexer`). */
  reconstruire(objets: Iterable<Objet>): Promise<void>
  /** L'objet complet tel qu'indexé (en-tête, liens, corps), ou `undefined`. Les requêtes lisent ici, jamais dans les fichiers. */
  lire(id: ObjetId): Promise<Objet | undefined>
  liensSortants(id: ObjetId): Promise<readonly Lien[]>
  liensEntrants(id: ObjetId): Promise<readonly LienEntrant[]>
  lister(type: TypeObjet, filtre?: FiltreListe): Promise<readonly ResumeObjet[]>
  rechercher(texte: string): Promise<readonly ResumeObjet[]>
}

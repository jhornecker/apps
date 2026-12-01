import type { CibleDependance, DependanceDeclaree, IniId, Lien, LienEntrant, LienLot, LotIniId, LotInitiative, Objet, ObjetId, StatutLot, TypeObjet } from '@cadre/domaine'

export type ResumeObjet = {
  readonly id: ObjetId
  readonly type: TypeObjet
  readonly titre: string
  readonly statut: string
}

export type FiltreListe = { readonly statut?: string }

/** Lot d'initiative tel que l'index le liste (type `lot`, parent = initiative). */
export type ResumeLotInitiative = { readonly id: LotIniId; readonly parent: IniId; readonly titre: string; readonly statut: StatutLot }
export type FiltreLots = { readonly initiative?: IniId; readonly statut?: StatutLot }

/** Dépendance qui vise une cible : la source (lot, ou initiative / lot implicite), son initiative et le lien déclaré (L4-E02). */
export type DependanceEntrante = { readonly source: string; readonly initiative: IniId; readonly lien: DependanceDeclaree }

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
  /**
   * Lots d'initiative, indexés comme des objets de type `lot` dérivés de leur initiative : indexer, retirer ou reconstruire une
   * initiative remplace ses lots. `liensEntrants` et `rechercher` n'en exposent jamais (aucun consommateur existant n'en voit).
   */
  lots(filtre?: FiltreLots): Promise<readonly ResumeLotInitiative[]>
  lireLot(id: LotIniId): Promise<LotInitiative | undefined>
  liensSortantsLot(id: LotIniId): Promise<readonly LienLot[]>
  /**
   * Liens `depend_de` **entrants** d'une cible (lot, initiative ou décision), déclarés par un lot ou par une initiative (« requis par »,
   * L4-E02). Directs : une dépendance sur une initiative n'est pas reprise pour ses lots. Triés par source.
   */
  dependancesEntrantes(cible: CibleDependance): Promise<readonly DependanceEntrante[]>
}

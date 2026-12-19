// Types de réponse du domaine « données maîtres » (UX-E23, LLD docs/lld/donnees-maitres.md § 3.3). Aucune règle ici : le serveur calcule maîtres, état, comptes et rôles.
import type { ContenuSchemaApi } from '~/api/schemas'
import type { DispositionApi, ElementApi, EcartApi, RelationApi } from '~/utils/schemas'

export type EtatMaitreApi = 'aucun' | 'unique' | 'plusieurs'
export type RoleFluxApi = 'cree' | 'modifie' | 'lit'
export type StatutDonneeMaitreApi = 'active' | 'retiree'
export type FiltreStatutDonneesMaitres = StatutDonneeMaitreApi | 'toutes'

/** Geste de l'écran : permis, ou refusé avec sa raison. */
export type GesteDonneeMaitreApi = { permis: boolean; raison: 'role' | 'plafond' | 'extension_inactive' | 'retiree' | 'active' | null }
/** Maître d'une donnée : application de la boîte cochée et son titre (`null` : application illisible ou supprimée). */
export type MaitreDonneeApi = { application: string | null; titre: string | null }

export type LigneDonneeMaitreApi = {
  id: string; titre: string; resume: string; domaine: string; statut: StatutDonneeMaitreApi; etat: EtatMaitreApi; maitres: MaitreDonneeApi[]; applications: number; valueObjects: number
}
export type ListeDonneesMaitresApi = {
  lignes: LigneDonneeMaitreApi[]; total: number; max: number; domaines: string[]; gestes: { creer: GesteDonneeMaitreApi }
}

export type VueCirculationApi = {
  elements: ElementApi[]; relations: RelationApi[]; revision: number; genese: { le: string; par: string } | null
  /** Clés des boîtes cochées « maître ». */
  maitres: string[]
  disposition: DispositionApi
  /** Un rôle par flux, dans l'ordre des relations ; `null` : flux libre. */
  roles: (RoleFluxApi | null)[]
}
export type FicheDonneeMaitreApi = {
  id: string; titre: string; description: string; resume: string; domaine: string; statut: StatutDonneeMaitreApi
  etat: EtatMaitreApi; maitres: MaitreDonneeApi[]; comptes: Record<RoleFluxApi, number>; applications: number
  circulation: VueCirculationApi
  structure: StructureApi
  cible: VueCirculationApi | null
  ecart: EcartApi | null
  derniereVersion: { le: string; par: string }
  gestes: { modifier: GesteDonneeMaitreApi; enregistrer: GesteDonneeMaitreApi; enregistrerStructure: GesteDonneeMaitreApi; proposerMiseEnPage: GesteDonneeMaitreApi; retirer: GesteDonneeMaitreApi; restaurer: GesteDonneeMaitreApi }
}

export type CardinaliteApi = 'un' | 'un_n' | 'zero_n'
/** Donnée citée par une structure : titre et statut `null` si la donnée a disparu. */
export type RefDonneeApi = { id: string; titre: string | null; statut: StatutDonneeMaitreApi | null }
/** Structure servie (UX-E38) : références résolues, `referenceePar` calculé par le serveur (lecture seule). */
export type StructureApi = {
  revision: number; attributs: string[]
  valueObjects: { cle: string; nom: string; cardinalite: CardinaliteApi; attributs: string[] }[]
  references: RefDonneeApi[]
  referenceePar: { id: string; titre: string; statut: StatutDonneeMaitreApi }[]
}
export type EntreeEnregistrerStructureApi = {
  id: string; revision: number; attributs: string[]
  valueObjects: { cle: string; nom: string; cardinalite: CardinaliteApi; attributs: string[] }[]
  references: string[]
}

export type EntreeCreerDonneeMaitreApi = { titre: string; domaine: string; description?: string; resume?: string }
export type EntreeModifierDonneeMaitreApi = { id: string; titre?: string; domaine?: string; description?: string; resume?: string }
/** `revision` : celle de la face lue (0 si la cible n'existe pas encore) ; `maitres` : clés des boîtes cochées. */
export type EntreeEnregistrerCirculationApi = { id: string; face: 'actuel' | 'cible'; revision: number; contenu: ContenuSchemaApi; maitres: string[] }

// Types de réponse du domaine « technologies » : déplacés de `utils/technologies.ts` (LLD clients d'API § 2.2). Aucune règle ici.
import type { NiveauFin } from '~/api/notation.types'
import type { Geste } from '~/api/communs.types'
import type { CategorieTechnologie, FiltreFin, PositionTechnologie } from '~/utils/technologies'

export type SourceVersion = 'endoflife' | 'manuelle'
export type CleTriCatalogue = 'technologie' | 'version' | 'position' | 'fin' | 'source' | 'applications'
export type LigneCatalogue = {
  technologie: string
  titre: string
  categorie: CategorieTechnologie
  statut: 'active' | 'retiree'
  produitEndoflife: string | null
  rattachement: EtatRattachementApi
  cycle: string | null
  position: PositionTechnologie | null
  finRetenue: string | null
  finAtteinte: boolean
  niveau: NiveauFin | null
  source: SourceVersion | null
  sansCalendrier: boolean
  applications: number
}
export type JournalSynchronisationApi = { le: string; par: string; produits: { produit: string; statut: 'lu' | 'erreur'; code: string | null }[] }
export type EtatSynchronisationApi = {
  etat: 'actif' | 'inactif'
  verrouille: boolean
  reglage: boolean
  frequenceJours: number
  derniere: (JournalSynchronisationApi & Record<string, unknown>) | null
  erreur: 'journal_invalide' | null
}
export type ChangementEcran = {
  technologie: string
  titre: string
  cycle: string
  champs: { champ: string; avant: string | boolean | null; apres: string | boolean | null; surValeurSource: boolean }[]
  aRevoir: { id: string; titre: string }[]
}
export type LigneManuelle = {
  technologie: string
  titre: string
  cycle: string | null
  etat: 'saisie' | 'sans_calendrier' | 'a_saisir'
  finRetenue: string | null
  motif: string | null
  produitEndoflife: string | null
  produitPropose: string | null
}
/** Rattachement à endoflife.date (UX-E10-F15) : types rendus par le serveur (contrat de l'API). */
export type EtatRattachementApi = 'rattachee' | 'manuel' | 'non_rattachee'
/** `non_lue` : aucune technologie à proposer, la liste n'a pas été lue ; `lueLe` et `nombre` ne sont rendus que pour `verifiee`. */
export type ListeProduitsApi = { etat: 'verifiee' | 'libre' | 'non_lue'; raison: 'desactivee' | 'indisponible' | null; ancienne: boolean; lueLe: string | null; nombre: number | null }
export type PropositionProduitApi = { produit: string; verifie: boolean }
export type LigneRattachementApi = {
  technologie: string
  titre: string
  categorie: CategorieTechnologie
  etat: EtatRattachementApi
  produitEndoflife: string | null
  suiviEndoflife: 'manuel' | null
  proposition: PropositionProduitApi | null
  fin: { le: string | null; atteinte: boolean; enAttente: boolean }
}
export type BlocRattachementApi = {
  liste: ListeProduitsApi
  compteurs: { nonRattachees: number; manuelles: number; rattachees: number }
  lignes: LigneRattachementApi[]
}
export type RechercheProduitsApi = {
  liste: Pick<ListeProduitsApi, 'etat' | 'raison' | 'ancienne'>
  proposition: PropositionProduitApi | null
  resultats: string[]
  connu: boolean
  /** La saisie normalisée par le serveur quand elle est un produit retenable : la valeur à envoyer. */
  retenu: string | null
  vouliezVousDire: string[]
}
/** Choix fait dans la recherche de produit : un produit de la liste, ou « pas suivi par endoflife.date » (exclusifs, RG-RAT-04). */
export type ChoixProduit = { produit: string | null; manuel: boolean }
export type EcranTechnologiesApi = {
  filtres: { categorie: CategorieTechnologie | null; position: PositionTechnologie | 'aucune' | 'classee' | null; fin: FiltreFin | null; q: string; rattachement: 'rattachee' | 'non_rattachee' | null }
  tri: { cle: CleTriCatalogue; sens: 'asc' | 'desc' } | null
  groupes: { categorie: CategorieTechnologie; lignes: LigneCatalogue[] }[]
  lignesFiltrees: number
  compteurs: {
    technologies: number
    versions: number
    parPosition: Record<PositionTechnologie, number>
    nonPositionnees: number
    classees: number
    dates: { endoflife: number; manuelle: number }
  }
  alerte: { avant: string; versions: number; applications: number; criticiteHaute: number }
  synchronisation: EtatSynchronisationApi
  changements: ChangementEcran[]
  nouvellesVersions: { technologie: string; titre: string; cycle: string }[]
  manuelles: LigneManuelle[]
  rattachement: BlocRattachementApi
  gestes: { creer: Geste; modifier: Geste; synchroniser: Geste; rattacher: Geste }
}
export type DatesVersionApi = {
  sortie: string | null
  finSupportActif: string | null
  finSecurite: string | null
  supportEtendu: string | null
  lts: boolean
  derniereVersion: string | null
  sansCalendrier: boolean
  finAtteinte: boolean
  supportActifTermine: boolean
  supportEtenduTermine: boolean
}
export type VersionApi = DatesVersionApi & {
  cycle: string
  source: SourceVersion
  motif: string | null
  position: PositionTechnologie | null
  valeurSource: DatesVersionApi | null
  synchroniseeLe: string | null
  finModifieeLe: string | null
}
export type ApplicationImpacteeApi = { id: string; titre: string; criticite: 'basse' | 'moyenne' | 'haute'; versions: string[]; raison: 'hors_support' | 'moins_de_2_ans' | 'a_decommissionner'; finRetenue: string | null }
export type LectureTechnologieApi = {
  technologie: { id: string; titre: string; statut: 'active' | 'retiree'; categorie: CategorieTechnologie; produitEndoflife: string | null; versions: VersionApi[] } & Record<string, unknown>
  produitPropose: string | null
  synchroniseeLe: string | null
  /** Calculé par le serveur : gravité puis criticité. */
  applicationsImpactees: ApplicationImpacteeApi[]
  versions: { cycle: string; finRetenue: string | null; finAtteinte: boolean; niveau: NiveauFin | null; niveauLibelle?: string | null; applications: { id: string; titre: string }[] }[]
}
/** Ligne du tableau du catalogue : un en-tête de catégorie (`groupe`), puis ses lignes dans l'ordre du serveur (aucun tri ici). */
export type LigneTableauCatalogue = Record<string, unknown> & { cle: string; groupe: CategorieTechnologie | null; ligne: LigneCatalogue | null }

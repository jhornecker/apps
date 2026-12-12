import type { CouleurStatut } from '~/utils/statuts'
import type { Geste, NiveauFin } from '~/utils/notation'

/** Contrats de l'écran du référentiel des technologies (UX-E10-F10) tels que le front les lit ; le contrat complet est côté API. */
export const CATEGORIES_TECHNOLOGIE = ['socle_execution', 'base_de_donnees', 'systeme', 'integration_plateforme', 'framework', 'progiciel', 'autre'] as const
export type CategorieTechnologie = (typeof CATEGORIES_TECHNOLOGIE)[number]
export const POSITIONS_TECHNOLOGIE = ['invest', 'strategic', 'tolerate', 'decommission'] as const
export type PositionTechnologie = (typeof POSITIONS_TECHNOLOGIE)[number]
export const FILTRES_FIN = ['hors_support', 'moins_de_2_ans', 'supportee', 'sans_date'] as const
export type FiltreFin = (typeof FILTRES_FIN)[number]
export type SourceVersion = 'endoflife' | 'manuelle'
export type CleTriCatalogue = 'technologie' | 'version' | 'position' | 'fin' | 'source' | 'applications'

/** Couleur d'une position (pastille) : Invest vert, Strategic bleu (accent), Tolerate orange, Decommission rouge ; non positionnée grise. */
export const COULEUR_POSITION: Readonly<Record<PositionTechnologie, CouleurStatut>> = { invest: 'conforme', strategic: 'accent', tolerate: 'attente', decommission: 'ecart' }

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

/** Longueur maximale du nom et de la saisie envoyés à la recherche de produits (le serveur coupe au-delà, N15-7). */
export const MAX_RECHERCHE_PRODUIT = 80

/** Choix fait dans la recherche de produit : un produit de la liste, ou « pas suivi par endoflife.date » (exclusifs, RG-RAT-04). */
export type ChoixProduit = { produit: string | null; manuel: boolean }

/** Requête de la recherche de produits ; nom et saisie sont bornés à 80 caractères. */
export const requeteProduits = (nom: string, q: string): string =>
  `technologies/produits?nom=${encodeURIComponent(nom.slice(0, MAX_RECHERCHE_PRODUIT))}&q=${encodeURIComponent(q.slice(0, MAX_RECHERCHE_PRODUIT))}`

/** Champs « produit » et « suivi » des commandes de création et de rattachement pour un choix ; `null` : non rattachée (« Annuler »). */
export const champsRattachement = (choix: ChoixProduit | null): { produitEndoflife: string | null; suiviEndoflife: 'manuel' | null } =>
  ({ produitEndoflife: choix?.produit ?? null, suiviEndoflife: choix?.manuel === true ? 'manuel' : null })

/** Corps de la commande `rattacherTechnologie`. */
export const corpsRattacher = (id: string, choix: ChoixProduit | null): { id: string; produitEndoflife: string | null; suiviEndoflife: 'manuel' | null } =>
  ({ id, ...champsRattachement(choix) })

/** Écho local d'un rattachement que le serveur vient d'accepter : la ligne gardée par le navigateur pour pouvoir l'annuler (N15-8). */
export const ligneApres = (ligne: LigneRattachementApi, choix: ChoixProduit | null): LigneRattachementApi => {
  const produit = choix?.produit ?? null
  const manuel = choix?.manuel === true
  return {
    ...ligne,
    etat: produit !== null ? 'rattachee' : manuel ? 'manuel' : 'non_rattachee',
    produitEndoflife: produit,
    suiviEndoflife: manuel ? 'manuel' : null,
    proposition: null,
    fin: { le: null, atteinte: false, enAttente: produit !== null },
  }
}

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
export type LectureTechnologieApi = {
  technologie: { id: string; titre: string; statut: 'active' | 'retiree'; categorie: CategorieTechnologie; produitEndoflife: string | null; versions: VersionApi[] } & Record<string, unknown>
  produitPropose: string | null
  synchroniseeLe: string | null
  versions: { cycle: string; finRetenue: string | null; finAtteinte: boolean; niveau: NiveauFin | null; applications: { id: string; titre: string }[] }[]
}

/** Page publique d'un produit sur endoflife.date (lien externe « Voir la source ↗ ») ; le produit est validé par son motif côté serveur. */
export const lienSource = (produit: string): string => `https://endoflife.date/${encodeURIComponent(produit)}`

/** Requête de l'écran depuis les critères de l'URL (seuls les critères posés partent). */
export const requeteEcran = (q: Readonly<Record<string, string | undefined>>): string => {
  const p = new URLSearchParams()
  for (const cle of ['categorie', 'position', 'fin', 'q', 'tri', 'sens', 'rattachement'] as const) {
    const v = q[cle]
    if (v !== undefined && v !== '') p.set(cle, v)
  }
  const s = p.toString()
  return s === '' ? 'technologies/ecran' : `technologies/ecran?${s}`
}

/** Ligne du tableau du catalogue : un en-tête de catégorie (`groupe`), puis ses lignes dans l'ordre du serveur (aucun tri ici). */
export type LigneTableauCatalogue = Record<string, unknown> & { cle: string; groupe: CategorieTechnologie | null; ligne: LigneCatalogue | null }
export const lignesCatalogue = (groupes: EcranTechnologiesApi['groupes']): LigneTableauCatalogue[] =>
  groupes.flatMap((g) => [
    { cle: `groupe:${g.categorie}`, groupe: g.categorie, ligne: null },
    ...g.lignes.map((l) => ({ ...l, cle: `${l.technologie}:${l.cycle ?? ''}`, groupe: null, ligne: l })),
  ])

/** Critères de l'URL de l'écran, un changement remis à plat : une valeur vide retire le critère. */
export const CRITERES_ECRAN = ['categorie', 'position', 'fin', 'q', 'tri', 'sens', 'rattachement', 'tec'] as const
export const criteresDe = (q: Readonly<Record<string, unknown>>): Record<string, string | undefined> =>
  Object.fromEntries(CRITERES_ECRAN.map((c) => [c, typeof q[c] === 'string' && q[c] !== '' ? q[c] : undefined]))

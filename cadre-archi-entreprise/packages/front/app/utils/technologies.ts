import type { CouleurStatut } from '~/utils/statuts'
import type { LigneRattachementApi, ChoixProduit, EcranTechnologiesApi, LigneTableauCatalogue } from '~/api/technologies.types'

export type { SourceVersion, CleTriCatalogue, LigneCatalogue, JournalSynchronisationApi, EtatSynchronisationApi, OrigineVersionApi, TypeATraiterApi, GesteATraiterApi, EntreeATraiterApi, ATraiterApi, SuiviTechnologieApi, CyclesSourceApi, EtatRattachementApi, ListeProduitsApi, PropositionProduitApi, LigneRattachementApi, BlocRattachementApi, RechercheProduitsApi, ChoixProduit, EcranTechnologiesApi, DatesVersionApi, VersionApi, LectureTechnologieApi, LigneTableauCatalogue } from '~/api/technologies.types'


/** Contrats de l'écran du référentiel des technologies (UX-E10-F10) tels que le front les lit ; le contrat complet est côté API. */
export const CATEGORIES_TECHNOLOGIE = ['socle_execution', 'base_de_donnees', 'systeme', 'integration_plateforme', 'framework', 'progiciel', 'autre'] as const
export type CategorieTechnologie = (typeof CATEGORIES_TECHNOLOGIE)[number]
export const POSITIONS_TECHNOLOGIE = ['invest', 'strategic', 'tolerate', 'decommission'] as const
export type PositionTechnologie = (typeof POSITIONS_TECHNOLOGIE)[number]
export const FILTRES_FIN = ['hors_support', 'moins_de_2_ans', 'supportee', 'sans_date'] as const
export type FiltreFin = (typeof FILTRES_FIN)[number]

/** Couleur d'une position (pastille) : Invest vert, Strategic bleu (accent), Tolerate orange, Decommission rouge ; non positionnée grise. */
export const COULEUR_POSITION: Readonly<Record<PositionTechnologie, CouleurStatut>> = { invest: 'conforme', strategic: 'accent', tolerate: 'attente', decommission: 'ecart' }






/** Longueur maximale du nom et de la saisie envoyés à la recherche de produits (le serveur coupe au-delà, N15-7). */
export const MAX_RECHERCHE_PRODUIT = 80


/** Paramètres de la recherche de produits ; nom et saisie sont bornés à 80 caractères. */
export const requeteProduits = (nom: string, q: string): string =>
  `nom=${encodeURIComponent(nom.slice(0, MAX_RECHERCHE_PRODUIT))}&q=${encodeURIComponent(q.slice(0, MAX_RECHERCHE_PRODUIT))}`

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



/** Page publique d'un produit sur endoflife.date (lien externe « Voir la source ↗ ») ; le produit est validé par son motif côté serveur. */
export const lienSource = (produit: string): string => `https://endoflife.date/${encodeURIComponent(produit)}`

/** Paramètres de l'écran depuis les critères de l'URL (seuls les critères posés partent). */
export const requeteEcran = (q: Readonly<Record<string, string | undefined>>): string => {
  const p = new URLSearchParams()
  for (const cle of ['categorie', 'position', 'fin', 'q', 'tri', 'sens', 'rattachement'] as const) {
    const v = q[cle]
    if (v !== undefined && v !== '') p.set(cle, v)
  }
  const s = p.toString()
  return s
}

export const lignesCatalogue = (groupes: EcranTechnologiesApi['groupes']): LigneTableauCatalogue[] =>
  groupes.flatMap((g) => [
    { cle: `groupe:${g.categorie}`, groupe: g.categorie, ligne: null },
    ...g.lignes.map((l) => ({ ...l, cle: `${l.technologie}:${l.cycle ?? ''}`, groupe: null, ligne: l })),
  ])

/** Critères de l'URL de l'écran, un changement remis à plat : une valeur vide retire le critère. */
export const CRITERES_ECRAN = ['categorie', 'position', 'fin', 'q', 'tri', 'sens', 'rattachement', 'tec'] as const
export const criteresDe = (q: Readonly<Record<string, unknown>>): Record<string, string | undefined> =>
  Object.fromEntries(CRITERES_ECRAN.map((c) => [c, typeof q[c] === 'string' && q[c] !== '' ? q[c] : undefined]))

import {
  CleTriCatalogue, EcranTechnologies, FiltreFinCatalogue, FiltrePosition, FiltreRattachement, LectureCyclesSource, LectureTechnologie, SortieRechercheProduits,
} from '@cadre/application'
import {
  AppId, CatalogueTechnologies, CategorieTechnologie, CorrespondanceStack, CycleTechnologie, DateIso, DerniereVersion, EtatSynchronisation,
  JournalSynchronisation, Objet, PositionTechnologie, ProduitEndoflife, SuiviEndoflife, TecId, TechnologieRecherchee,
} from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'

// Référentiel des technologies et synchronisation endoflife.date (UX-E10-L2 : F04, F05 ; L7 : F15). Une route par use case ; entrées strictes,
// aucune règle ici (rôles, motif, versions utilisées, activation de la source : dans les use cases).

const nul = <T extends z.ZodType>(s: T) => s.nullable().optional()
const strict = z.strictObject
const titre = z.string().trim().min(1).max(200)
const motif = z.string().max(500)
const dates = strict({
  sortie: nul(DateIso), finSupportActif: nul(DateIso), finSecurite: nul(DateIso), supportEtendu: nul(DateIso),
  lts: z.boolean().optional(), derniereVersion: nul(DerniereVersion), sansCalendrier: z.boolean().optional(),
})

export const enregistrerRoutesTechnologies = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  commande(serveur, deps, 'creerTechnologie', strict({ titre, categorie: CategorieTechnologie, produitEndoflife: nul(ProduitEndoflife), suiviEndoflife: nul(SuiviEndoflife), corps: z.string().max(20_000).optional() }), Objet, (c, e) => c.creerTechnologie(e))
  commande(serveur, deps, 'modifierTechnologie', strict({ id: TecId, titre: titre.optional(), categorie: CategorieTechnologie.optional(), produitEndoflife: nul(ProduitEndoflife) }), Objet, (c, e) => c.modifierTechnologie(e))
  // UX-E10-F15 : les deux champs sont requis (un oubli ne doit pas « annuler » : les deux nuls remettent « non rattachée » explicitement).
  commande(serveur, deps, 'rattacherTechnologie', strict({ id: TecId, produitEndoflife: ProduitEndoflife.nullable(), suiviEndoflife: SuiviEndoflife.nullable() }), Objet, (c, e) => c.rattacherTechnologie(e))
  commande(serveur, deps, 'enregistrerVersion', strict({ id: TecId, cycle: CycleTechnologie, suivreSource: z.boolean().optional(), ajout: z.boolean().optional(), dates: dates.optional(), motif: nul(motif) }), Objet, (c, e) => c.enregistrerVersion(e))
  commande(serveur, deps, 'positionnerVersion', strict({ id: TecId, cycle: CycleTechnologie, position: PositionTechnologie.nullable() }), Objet, (c, e) => c.positionnerVersion(e))
  commande(serveur, deps, 'garderCorrection', strict({ id: TecId, cycle: CycleTechnologie }), Objet, (c, e) => c.garderCorrection(e), { bodyLimit: 1024 })
  commande(serveur, deps, 'marquerRelue', strict({ id: TecId }), Objet, (c, e) => c.marquerRelue(e), { bodyLimit: 1024 })
  commande(serveur, deps, 'retirerVersion', strict({ id: TecId, cycle: CycleTechnologie }), Objet, (c, e) => c.retirerVersion(e))
  commande(serveur, deps, 'synchroniserTechnologies', strict({ id: TecId.optional() }), JournalSynchronisation, (c, e) => c.synchroniserTechnologies(e), { bodyLimit: 1024 })
  // Route statique avant la route paramétrée : Fastify la préfère quel que soit l'ordre, l'ordre la rend lisible.
  // Écran du référentiel (UX-E10-F10) : filtres, tri, groupes, changements et gestes rendus par le serveur.
  const court = (max: number) => z.string().max(max).optional()
  // Critères stricts, comme la matrice des gaps : une valeur ou un paramètre inconnu est refusé (400) ; `position` accepte aussi `aucune` et `classee`.
  lecture(serveur, deps, '/technologies/screen', strict({
    categorie: CategorieTechnologie.optional(), position: FiltrePosition.optional(), fin: FiltreFinCatalogue.optional(), q: court(80),
    tri: CleTriCatalogue.optional(), sens: z.enum(['asc', 'desc']).optional(), rattachement: FiltreRattachement.optional(),
  }), EcranTechnologies, (c, e) => c.lireEcranTechnologies(e))
  // Recherche d'un produit endoflife.date (UX-E10-F15, N15-7) : nom et saisie bornés à 80 caractères, tout rôle reconnu.
  lecture(serveur, deps, '/technologies/products', z.object({ nom: court(80), q: court(80) }), SortieRechercheProduits, (c, e) => c.rechercherProduitsEndoflife(e))
  lecture(serveur, deps, '/technologies/:id/source-cycles', z.object({ id: TecId }), LectureCyclesSource, (c, e) => c.lireCyclesSource(e))
  lecture(serveur, deps, '/technologies/synchronization', z.object({}), EtatSynchronisation, (c) => c.lireSynchronisationTechnologies())
  lecture(serveur, deps, '/technologies', z.object({}), CatalogueTechnologies, (c) => c.lireCatalogueTechnologies())
  lecture(serveur, deps, '/technologies/:id', z.object({ id: TecId }), LectureTechnologie, (c, e) => c.lireTechnologie(e))
  // Fenêtre « Ajouter une technologie » : nom + version saisis (« redis 6 »), rapprochement par le serveur.
  lecture(serveur, deps, '/applications/:id/technology-search', z.object({ id: AppId, q: court(100) }), z.array(TechnologieRecherchee), (c, e) => c.rechercherTechnologiesApplication(e))
  lecture(serveur, deps, '/applications/:id/stack-matches', z.object({ id: AppId }), z.array(CorrespondanceStack), (c, e) => c.lireCorrespondancesStack(e))
}

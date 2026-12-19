import {
  composerUseCases, depotLotsMemoire, DepotObjetsMemoire, IndexMemoire, JournalAccesMemoire, ParametragePortefeuillesMemoire, ParametragePerimetresMemoire, ParametrageDirectionsMemoire, ParametragePlanningMemoire, JournalVisitesMemoire, ParametrageEnjeuxMemoire, ParametrageIdeesMemoire, ParametrageChecklistMepMemoire, NomsPersonnesAnnuaire, CorrespondancePersonnesMemoire, ParametrageNotationMemoire,
  StockageDocumentsMemoire, ZonePreparationMemoire, ObservatoireMemoire, JournalChargementMemoire, RemplacementReferentielMemoire, NotificationMemoire, ParametrageNotificationsMemoire, JournalEnvoisMemoire, JournalSynchronisationMemoire, SourceCycleDeVieMemoire, DepotReactionsIdeesMemoire, DepotPairesRapprochementMemoire,
} from '@cadre/application'
import type { FabriqueGabarits, LecteurClasseur, LecteurDocuments, RenduDocuments } from '@cadre/application'
import { ok, type Cliche, type Extension, type Objet, type Role } from '@cadre/domaine'
import { parse } from 'yaml'
// Le dépôt de clichés en mémoire n'est pas exporté par l'index de l'application : import direct, pour ne pas toucher au code serveur.
import { DepotDocumentsFigesMemoire } from '../../application/src/memoire/depot-documents-figes-memoire.ts'
import { IDENTITE_SYSTEME } from '../../api/src/planificateur.ts'
import { enregistrerRoutes, type DepsRoutes } from '../../api/src/routes.ts'
import { enregistrerRoutesPersonnes } from '../../api/src/routes-personnes.ts'
import { enregistrerRoutesSchemas } from '../../api/src/routes-schemas.ts'
import { AssistantImportSimule, lireDiapositiveSimulee } from './import-simule.ts'
import { creerAnnuaireMaquette, NOM_CLIENT_MAQUETTE } from './donnees-utilisateurs.ts'
// Écrivains de fichiers du vrai back (xlsx et csv, seulement `fflate` : sans dépendance Node) : l'export de la liste produit de vrais fichiers.
import { EcrivainCsv, EcrivainXlsx } from '../../adaptateurs/xlsx/src/index.ts'
// Chargement d'un jeu de données (UX-E19) : le vrai lecteur de zip (`fflate` et WebCrypto, sans `node:`), et la lecture des fichiers du vrai adaptateur (`format.ts`, `casse.ts`).
import { LecteurArchiveZip } from '../../adaptateurs/archives/src/index.ts'
import { analyser } from '../../adaptateurs/fichiers/src/format.ts'
import { versCamelCase } from '../../adaptateurs/fichiers/src/casse.ts'
import { ExportReferentielMaquette } from './export-maquette.ts'
import jeu from './jeu.json'
import { objetsDuJeu } from './jeu-objets.ts'
import { HorlogeMaquette } from './horloge.ts'
import { creerRouteur } from './routeur.ts'
import { jouerScenario } from './scenario.ts'
import { jouerScenarioAdherences } from './scenario-adherences.ts'
import { jouerScenarioGaps } from './scenario-gaps.ts'
import { jouerScenarioDemandesBudgetaires, jouerScenarioInitiatives, jouerScenarioRevueEngagement } from './scenario-initiatives.ts'
import { jouerScenarioInstances } from './scenario-instances.ts'
import { jouerScenarioDonneesMaitres } from './scenario-donnees-maitres.ts'
import { jouerScenarioEquipes } from './scenario-equipes.ts'
import { jouerScenarioRoadmap } from './scenario-roadmap.ts'
import { jouerScenarioDecisions } from './scenario-decisions.ts'
import { jouerScenarioBudget } from './scenario-budget.ts'
import { LOTS_IMPORT_MAQUETTE, MESURES_SANTE_MAQUETTE } from './donnees-import-sante.ts'
import { jouerScenarioEnjeux } from './scenario-enjeux.ts'
import { jouerScenarioTags } from './scenario-tags.ts'
import { jouerScenarioLots } from './scenario-lots.ts'
import { jouerScenarioMep } from './scenario-mep.ts'
import { jouerScenarioIdeation } from './scenario-ideation.ts'
import { jouerScenarioRapprochement } from './scenario-rapprochement.ts'

/**
 * SIMULÉ : endoflife.date. Une source en mémoire à données fixes et fictives (aucun appel sortant) : elle fait voir, dans la maquette, l'ajout d'une version
 * dont les dates sont lues à la source (Node.js 24, PostgreSQL 17), la liste des produits et « Synchroniser » ; rien n'est lu sur le vrai site.
 */
const SOURCE_ENDOFLIFE_MAQUETTE = (): SourceCycleDeVieMemoire => new SourceCycleDeVieMemoire({
  nodejs: [
    { cycle: '24', releaseDate: '2025-05-06', eol: '2028-04-30', support: '2026-10-20', lts: '2025-10-28', latest: '24.1.0' },
    { cycle: '22', releaseDate: '2024-04-24', eol: '2027-04-30', support: '2025-10-21', lts: '2024-10-29', latest: '22.12.0' },
    { cycle: '20', releaseDate: '2023-04-18', eol: '2026-04-30', support: '2024-10-22', lts: '2023-10-24', latest: '20.18.1' },
  ],
  postgresql: [
    { cycle: '17', releaseDate: '2024-09-26', eol: '2029-11-08', latest: '17.2' },
    { cycle: '16', releaseDate: '2023-09-14', eol: '2028-11-09', latest: '16.6' },
    { cycle: '15', releaseDate: '2022-10-13', eol: '2027-11-11', latest: '15.10' },
  ],
}).produits(['apache-kafka', 'dotnet', 'eclipse-temurin', 'flutter', 'kubernetes', 'nodejs', 'oracle-database', 'postgresql', 'vue'])

/** Extensions actives dans la maquette : le cœur, l'architecture, les capacités (les applications servent des capacités) et le budget. */
/** Directions du Paramétrage de la maquette (fictives, RG-PB-08) : celles que les sponsors des initiatives du jeu utilisent. */
const DIRECTIONS_DEMO = [
  { code: 'dg', libelle: 'Direction générale', active: true }, { code: 'commerciale', libelle: 'Direction commerciale et ADV', active: true },
  { code: 'financiere', libelle: 'Direction financière', active: true }, { code: 'support', libelle: 'Direction du support', active: true },
  { code: 'dsi', libelle: 'DSI', active: true }, { code: 'rssi', libelle: 'RSSI', active: true },
]

export const EXTENSIONS_MAQUETTE: readonly Extension[] = ['architecture', 'capacite', 'budget']

/** Levée par un adaptateur que le navigateur n'a pas (classeur xlsx, gabarits, lecture de documents) : le faux serveur répond alors « non disponible en maquette ». */
export class AdaptateurAbsent extends Error {
  constructor(nom: string) {
    super(`maquette_adaptateur_absent:${nom}`)
  }
}
const absent = (nom: string): never => {
  throw new AdaptateurAbsent(nom)
}
/** Les quatre adaptateurs que les routes exigent et que le navigateur n'a pas : déclarés explicitement, jamais omis par un cast. */
const ADAPTATEURS_ABSENTS = {
  lecteur: { lire: () => absent('lecteur') } satisfies LecteurClasseur,
  lecteurDocuments: { lire: () => absent('lecteurDocuments') } satisfies LecteurDocuments,
  gabarits: { produire: () => absent('gabarits'), remplir: () => absent('gabarits') } satisfies FabriqueGabarits,
  /**
   * Rendu pptx / Word (service Python absent) : le rôle et l'entrée sont contrôlés d'abord, l'absence ne se révèle qu'au rendu.
   * EXCEPTION (UX-E22-F05) : le dessin d'un schéma C1 / C2 rend un fichier de remplacement, pour que « Enregistrer » de l'éditeur aille au bout
   * (le vrai serveur y joint un vrai pptx). La disposition lue par l'écran, elle, est celle du vrai code.
   */
  rendu: {
    schema: () => Promise.resolve(ok(new TextEncoder().encode('pptx-maquette'))), dossier: () => absent('rendu'), dossierPorte: () => absent('rendu'), deckPorteB: () => absent('rendu'), noteArbitrage: () => absent('rendu'),
    roadmap: () => absent('rendu'), slideDecision: () => absent('rendu'), packRevue: () => absent('rendu'), slideObjet: () => absent('rendu'), lireDiapositive: () => absent('rendu'),
  } satisfies RenduDocuments,
}

/** Lecture des fichiers d'un jeu chargé : celle du vrai adaptateur de fichiers (objets), YAML `core` puis camelCase (manifeste), comme `RemplacementReferentielFichiers`. */
const LECTEUR_JEU = {
  objet: (texte: string): Objet | undefined => {
    const lu = analyser(texte)
    return lu.ok ? lu.valeur : undefined
  },
  manifeste: (texte: string): unknown => {
    try {
      const brut: unknown = parse(texte, { schema: 'core' })
      if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return {}
      // Les clés de `objets` sont des types d'objet (`donnee_maitre`) : elles restent telles quelles, comme dans le vrai adaptateur.
      const camel = versCamelCase(brut) as Record<string, unknown>
      return 'objets' in brut ? { ...camel, objets: (brut as Record<string, unknown>)['objets'] } : camel
    } catch {
      return {}
    }
  },
}

/** Tout l'état de la maquette : les adaptateurs en mémoire du vrai back, chargés du jeu fictif (seeds de Distrinova). */
export const composer = async () => {
  const horloge = new HorlogeMaquette('2026-11-01T09:00:00.000Z')
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  for (const o of objetsDuJeu()) {
    await depot.ecrire(o, 'seeds')
    await index.indexer(o)
  }
  const portefeuilles = new ParametragePortefeuillesMemoire(jeu.portefeuilles)
  // Exception maquette : lots d'import et mesures de santé préparés (voir `donnees-import-sante.ts`).
  const preparation = new ZonePreparationMemoire()
  for (const lot of LOTS_IMPORT_MAQUETTE) await preparation.creer(lot)
  const observabilite = new ObservatoireMemoire('2026-11-29T08:00:00.000Z')
  for (const e of MESURES_SANTE_MAQUETTE) observabilite.enregistrer(e)
  // Un seul annuaire pour la maquette : celui de Paramétrage > Utilisateurs, aussi lu pour les noms (comme en production).
  const annuaire = creerAnnuaireMaquette()
  const correspondance = new CorrespondancePersonnesMemoire()
  const deps = {
    ...ADAPTATEURS_ABSENTS,
    depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), tailleMaxDocument: 5 * 1024 * 1024,
    preparation, observabilite,
    notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    sourceCycleDeVie: SOURCE_ENDOFLIFE_MAQUETTE(), journalSynchronisation: new JournalSynchronisationMemoire(),
    seuilsNotation: new ParametrageNotationMemoire(), cliches: new DepotDocumentsFigesMemoire<Cliche>(),
    portefeuilles, parametrageEnjeux: new ParametrageEnjeuxMemoire(), perimetres: new ParametragePerimetresMemoire(jeu.perimetres), directions: new ParametrageDirectionsMemoire({ directions: DIRECTIONS_DEMO }), planning: new ParametragePlanningMemoire(), visites: new JournalVisitesMemoire(), ecrivainPortefeuilles: portefeuilles, ecrivainEquipes: portefeuilles, ecrivainTjm: portefeuilles, extensions: EXTENSIONS_MAQUETTE,
    // Chargement d'un jeu de données : les vrais use cases, le vrai lecteur de zip, le remplacement et l'export sur le dépôt en mémoire (la sauvegarde est un vrai zip).
    lecteurArchive: new LecteurArchiveZip(), remplacementReferentiel: new RemplacementReferentielMemoire(depot, LECTEUR_JEU), journalChargement: new JournalChargementMemoire(), exportReferentiel: new ExportReferentielMaquette(depot),
    ecrivain: new EcrivainXlsx(), ecrivainCsv: new EcrivainCsv(), lots: depotLotsMemoire(), reactions: new DepotReactionsIdeesMemoire(), pairesRapprochement: new DepotPairesRapprochementMemoire(), parametrageIdees: new ParametrageIdeesMemoire(), parametrageChecklistMep: new ParametrageChecklistMepMemoire(), nomsPersonnes: new NomsPersonnesAnnuaire(annuaire, correspondance), correspondancePersonnes: correspondance,
  } satisfies DepsRoutes
  const routeur = creerRouteur()
  enregistrerRoutes(routeur.serveur, deps)
  // Import d'une image ou d'une diapo : la seule route qui tourne sur un assistant et une lecture de diapositive SIMULÉS (voir `import-simule.ts`).
  const routeurImport = creerRouteur()
  enregistrerRoutesSchemas(routeurImport.serveur, { ...deps, assistant: new AssistantImportSimule(), rendu: { ...deps.rendu, lireDiapositive: lireDiapositiveSimulee } })
  enregistrerRoutesPersonnes(routeur.serveur, { annuaire, horloge, journal: deps.journal, nomClient: NOM_CLIENT_MAQUETTE })
  await jouerScenario(routeur, horloge)
  await jouerScenarioInitiatives(routeur, horloge)
  await jouerScenarioInstances(routeur, horloge)
  await jouerScenarioAdherences(routeur, horloge)
  await jouerScenarioGaps(routeur, horloge)
  const reperesRoadmap = await jouerScenarioRoadmap(routeur, horloge)
  await jouerScenarioEquipes(routeur, horloge, reperesRoadmap)
  await jouerScenarioDecisions(routeur, horloge)
  await jouerScenarioBudget(routeur, horloge)
  await jouerScenarioEnjeux(routeur, horloge)
  await jouerScenarioTags(routeur, horloge)
  await jouerScenarioLots(routeur, horloge)
  await jouerScenarioMep(routeur, horloge)
  await jouerScenarioIdeation(routeur, horloge)
  await jouerScenarioDonneesMaitres(routeur, horloge)
  await jouerScenarioRevueEngagement(routeur, horloge)
  await jouerScenarioRapprochement(routeur, horloge)
  await jouerScenarioDemandesBudgetaires(routeur, horloge)
  // Passage quotidien du planificateur (`systeme`) : archive les idées à l'étude dont la durée de vie est dépassée, sans route (ce n'est pas un geste de personne).
  horloge.regler('2026-11-29T09:00:00.000Z')
  const expiration = await composerUseCases({ ...deps, identite: IDENTITE_SYSTEME }).expirerIdees()
  if (!expiration.ok) throw new Error(`scenario_maquette_ideation: expirerIdees ${JSON.stringify(expiration.erreur)}`)
  horloge.regler('2026-11-29T10:00:00.000Z')
  return { deps, routeur, routeurImport, portefeuilles, cas: (id: string, roles: readonly Role[]) => composerUseCases({ ...deps, identite: { utilisateur: () => ({ id, roles }) } }) }
}

import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { creerAnnuairePersonnes } from '@cadre/adaptateur-annuaire'
import { LecteurArchiveZip } from '@cadre/adaptateur-archives'
import { creerAssistant, creerConversationnel, JournalIaFichier } from '@cadre/adaptateur-assistant'
import { creerBaseConnaissance, LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { ConfigurationComposee, ConfigurationEnv } from '@cadre/adaptateur-configuration'
import { creerSourceCycleDeVie } from '@cadre/adaptateur-cycle-de-vie'
import { AleatoireSysteme, DepotConversationsFichiers, DepotLotsFichiers, dossiersAMigrer, DepotFichiers, DepotDocumentsFigesFichiers, ExportReferentielFichiers, JournalSynchronisationFichiers, ParametrageNotificationsFichiers, ParametrageNotationFichiers, ParametrageEnjeuxFichiers, ParametragePerimetresFichiers, ParametrageDirectionsFichiers, ParametragePlanningFichiers, JournalVisitesFichiers, CorrespondancePersonnesFichiers, DepotReactionsIdeesFichiers, DepotPairesRapprochementFichiers, ParametrageIdeesFichiers, ParametrageChecklistMepFichiers, NomsPersonnesJeuFichiers, ParametragePortefeuillesFichiers, RemplacementReferentielFichiers, reprendreChargements, StockageDocumentsFichiers, ZonePreparationFichiers, lireInstructionsClient } from '@cadre/adaptateur-fichiers'
import { creerVerificateurJetons } from '@cadre/adaptateur-identite'
import { creerNotification, NotificationAucune } from '@cadre/adaptateur-notification'
import { indexObservable, JournalIaObservable, JournalJson, ObservatoireProcessus, RenduObservable } from '@cadre/adaptateur-observabilite'
import { RenduDocumentsHttp } from '@cadre/adaptateur-rendu'
import { IndexSqlite } from '@cadre/adaptateur-sqlite'
import { creerSourcesTranscriptions } from '@cadre/adaptateur-transcriptions'
import { EcrivainCsv, EcrivainXlsx, FabriqueGabaritsXlsx, LecteurCsv, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { analyserSynonymes, assainirChampsJournal, Cliche, TYPES_OBJET, type Objet } from '@cadre/domaine'
import { NomsPersonnesAnnuaire, NomsPersonnesAvecSecours, NomsPersonnesRepli, NomsPersonnesSessions, type Utilisateur } from '@cadre/application'
import { ErreurDemarrage, lireConfiguration } from './configuration.ts'
import { creerHorlogeSysteme } from './horloge.ts'
import { demarrerPlanificateur, demarrerSynchronisationTechnologies } from './planificateur.ts'
import { creerServeur, journalAccesStructure } from './serveur.ts'
import { swaggerDemande } from './swagger.ts'
import { creerSecretsInternes, lireReglageProvenanceAutre } from './provenance.ts'

/** Interrupteur de développement : `CADRE_DEBUG_JETON=1`, ignoré en production. */
const diagnosticJetonActif = (): boolean => process.env['CADRE_DEBUG_JETON'] === '1' && process.env['NODE_ENV'] !== 'production'

try {
  const source = new ConfigurationComposee([new ConfigurationEnv(process.env)])
  const configuration = await lireConfiguration(source)

  const horlogeSysteme = creerHorlogeSysteme(configuration.fuseauHoraire)

  // Composition des adaptateurs : c'est le seul endroit qui les connaît.
  // Observabilité (L5-E02) : journal JSON sur la sortie standard, mesures en mémoire du processus ; posés autour des adaptateurs par décoration.
  const ecrireLigne = (ligne: string): void => {
    process.stdout.write(`${ligne}\n`)
  }
  const journal = new JournalJson({ sortie: ecrireLigne, maintenant: () => horlogeSysteme.maintenant(), niveauMin: configuration.niveauJournal })
  const observatoire = new ObservatoireProcessus({ maintenant: () => horlogeSysteme.maintenant() })
  const telemetrie = { mesures: observatoire, journal, horloge: horlogeSysteme }
  const depot = new DepotFichiers(configuration.racineReferentiel, horlogeSysteme)
  await mkdir(dirname(configuration.fichierIndex), { recursive: true })
  const index = indexObservable(new IndexSqlite({ base: configuration.fichierIndex }), telemetrie)
  // Un référentiel d'avant le registre des décisions (`adr/`, `revues/`) n'est pas lu : `pnpm migrer` est requis (L4-E07).
  for (const d of await dossiersAMigrer(configuration.racineReferentiel)) journal.ecrire('avertissement', 'referentiel_a_migrer', { dossier: d, commande: 'pnpm migrer' })
  // Chargement d'un jeu de données (UX-E19) : un échange interrompu (arrêt brutal) est défait AVANT toute lecture du référentiel et de l'index.
  await reprendreChargements(configuration.racineReferentiel, (e) => journal.ecrire('avertissement', e.code, { action: e.action }))
  // L'index est dérivé : il est reconstruit à chaque démarrage depuis les fichiers.
  const objets: Objet[] = []
  for (const type of TYPES_OBJET) objets.push(...(await depot.lister(type)))
  await index.reconstruire(objets)

  const notification = (await creerNotification(source).catch((e: unknown) => {
    throw new ErreurDemarrage(e instanceof Error ? e.message : 'Configuration des notifications invalide.')
  })) ?? new NotificationAucune()
  const transcriptions = await creerSourcesTranscriptions(source).catch((e: unknown) => {
    throw new ErreurDemarrage(e instanceof Error ? e.message : 'Configuration des transcriptions invalide.')
  })
  const conversations = new DepotConversationsFichiers(configuration.dossierConversations)
  // Conservation : purge au démarrage, puis chaque jour (et à chaque création de conversation, voir `creerConversation`).
  const purger = (): void => {
    const avant = new Date(Date.now() - configuration.chat.conservationJours * 86_400_000).toISOString()
    conversations.purger(avant).catch(() => journal.ecrire('avertissement', 'purge_conversations_echec'))
  }
  purger()
  setInterval(purger, 86_400_000).unref()
  const lotsEcriture = new DepotLotsFichiers(configuration.dossierLots)
  // Conservation des lots d'écriture : 90 jours après leur dernière modification.
  const purgerLots = (): void => { lotsEcriture.purger(new Date(Date.now() - 90 * 86_400_000).toISOString()).catch(() => journal.ecrire('avertissement', 'purge_lots_echec')) }
  purgerLots()
  setInterval(purgerLots, 86_400_000).unref()
  const parametrage = new ParametrageNotificationsFichiers(configuration.racineReferentiel)
  // Portefeuilles et origines : rechargés à chaud ; un fichier invalide laisse en vigueur le dernier paramétrage valide.
  const portefeuilles = new ParametragePortefeuillesFichiers(configuration.racineReferentiel, { surErreur: (e) => journal.ecrire('avertissement', 'parametrage_portefeuilles_erreur', { detail: e instanceof Error ? e.message : 'inconnue' }) })
  await portefeuilles.demarrer()
  // Annuaire des personnes (UX-E15-F07) : `aucun` par défaut ; l'adaptateur `hub` ne journalise jamais le jeton.
  const annuaire = await creerAnnuairePersonnes(source, { journaliser: (evenement, champs) => journal.ecrire('avertissement', evenement, champs) }).catch((e: unknown) => {
    throw new ErreurDemarrage(e instanceof Error ? e.message : 'Configuration de l\'annuaire invalide.')
  })
  // Noms complets de l'idéation (LLD noms-personnes) : correspondance `sub → oid` tenue par les gestes d'idéation, annuaire lu à travers un cache de 5 minutes.
  const correspondancePersonnes = new CorrespondancePersonnesFichiers(configuration.racineReferentiel)
  const parametrageEnjeux = new ParametrageEnjeuxFichiers(configuration.racineReferentiel)
  const perimetres = new ParametragePerimetresFichiers(configuration.racineReferentiel)
  const directions = new ParametrageDirectionsFichiers(configuration.racineReferentiel)
  const planning = new ParametragePlanningFichiers(configuration.racineReferentiel)
  const parametrageIdees = new ParametrageIdeesFichiers(configuration.racineReferentiel)
  const parametrageChecklistMep = new ParametrageChecklistMepFichiers(configuration.racineReferentiel)
  const instructionsClient = await lireInstructionsClient(configuration.racineReferentiel)
  const nomsSessions = new NomsPersonnesSessions()
  const avecRetenueDuNom = (verifier: (jeton: string) => Promise<Utilisateur | undefined>, retenir: (u: Utilisateur | undefined) => void) =>
    async (jeton: string): Promise<Utilisateur | undefined> => { const u = await verifier(jeton); retenir(u); return u }
  const application = {
    correspondancePersonnes,
    // Sans annuaire (essai local) : le nom vient du jeu (`parametrage/personnes.yaml`), à défaut de l'identifiant (`dr.lacroix` → `Dr Lacroix`).
    // La personne connectée est aussi nommée par son jeton (`name`) quand ni l'annuaire ni le jeu ne la connaissent.
    nomsPersonnes: new NomsPersonnesAvecSecours(
      annuaire.actif ? new NomsPersonnesAnnuaire(annuaire, correspondancePersonnes) : new NomsPersonnesAvecSecours(new NomsPersonnesJeuFichiers(configuration.racineReferentiel), new NomsPersonnesRepli()),
      nomsSessions,
    ),
    parametrageEnjeux,
    perimetres,
    directions,
    planning,
    visites: new JournalVisitesFichiers(configuration.racineReferentiel),
    reactions: new DepotReactionsIdeesFichiers(configuration.racineReferentiel),
    pairesRapprochement: new DepotPairesRapprochementFichiers(configuration.racineReferentiel),
    parametrageIdees,
    parametrageChecklistMep,
    depot,
    index,
    horloge: horlogeSysteme,
    journal: journalAccesStructure(journal),
    documents: new StockageDocumentsFichiers(configuration.racineReferentiel),
    tailleMaxDocument: configuration.tailleMaxDocument,
    preparation: new ZonePreparationFichiers(configuration.dossierPreparation),
    lecteur: new LecteurXlsx(),
    lecteurCsv: new LecteurCsv(),
    lecteurDocuments: new LecteurDocumentsFichiers(),
    gabarits: new FabriqueGabaritsXlsx(),
    ecrivain: new EcrivainXlsx(),
    ecrivainCsv: new EcrivainCsv(),
    tailleMaxImport: configuration.tailleMaxImport,
    rendu: new RenduObservable(new RenduDocumentsHttp({ url: configuration.rendu.url, delaiMs: configuration.rendu.delaiMs, langue: configuration.rendu.langue, client: configuration.rendu.client }), telemetrie),
    // IA : sans fournisseur configuré, `assistant.actif` est faux et tout passe en mode dégradé.
    assistant: await creerAssistant(source, { journaliser: ecrireLigne }),
    traces: new JournalIaObservable(new JournalIaFichier(configuration.fichierTracesIa), telemetrie),
    // Chat assistant (L3-E01) : même fournisseur et mêmes réglages que `assistant`, conversations par utilisateur hors du référentiel.
    conversationnel: await creerConversationnel(source, { journaliser: ecrireLigne, instructionsClient }),
    // Synonymes du client (UX-E33-F03) : section `## Synonymes` du même fichier, analysée une fois.
    synonymes: analyserSynonymes(instructionsClient),
    conversations,
    // Lots d'écriture (UX-E14) : hors du référentiel, par utilisateur ; sans variable, les routes /lots répondent « fonction inactive ».
    lots: lotsEcriture,
    connaissance: creerBaseConnaissance(),
    aleatoire: new AleatoireSysteme(),
    chat: configuration.chat,
    diagnostic: (e: Readonly<Record<string, string | number | boolean>>) => journal.ecrire('avertissement', typeof e['evenement'] === 'string' ? e['evenement'] : 'diagnostic', { ...e, evenement: undefined }),
    transcriptions: transcriptions.sources,
    fournisseurDefaut: transcriptions.defaut,
    notification,
    parametrage,
    portefeuilles,
    ecrivainPortefeuilles: portefeuilles,
    ecrivainEquipes: portefeuilles,
    ecrivainTjm: portefeuilles,
    // Seuils de la notation des applications (UX-E10) : `parametrage/notation.yaml`, défauts du domaine si absent
    seuilsNotation: new ParametrageNotationFichiers(configuration.racineReferentiel),
    // endoflife.date (UX-E10-F05) : désactivable (`CADRE_ENDOFLIFE=inactif`, aucun appel ne part) ; journal `parametrage/synchronisation-technologies.yaml`
    // UX-E10-F15 : horloge injectée pour le cache de la liste des produits (24 h, nouvel essai après 15 min).
    sourceCycleDeVie: creerSourceCycleDeVie({ ...configuration.endoflife, horloge: horlogeSysteme }),
    journalSynchronisation: new JournalSynchronisationFichiers(configuration.racineReferentiel),
    cliches: new DepotDocumentsFigesFichiers(configuration.racineReferentiel, 'cliches', Cliche),
    journalTechnique: journal,
    // Export complet (L4-E06) : fichiers du référentiel seulement ; une ligne de journal par export (qui, quand, taille), jamais de contenu
    exportReferentiel: new ExportReferentielFichiers(configuration.racineReferentiel),
    // La nature distingue l'archive complète (`export_referentiel`) de l'export d'une liste (`export_liste`).
    journalExport: { exporte: ({ nature, ...t }: { nature: string } & Readonly<Record<string, string | number>>) => journal.ecrire('info', nature === 'liste' ? 'export_liste' : 'export_referentiel', { ...t }) },
    // Chargement d'un jeu de données (UX-E19) : sans ces adaptateurs (`CADRE_CHARGEMENT=inactif`), les use cases répondent `chargement_refuse/indisponible`.
    // Après un chargement réussi le use case reconstruit l'index et vide ces caches ; le paramétrage des portefeuilles referme et rouvre lui-même sa surveillance (`vider()`).
    ...(configuration.chargement.etat === 'actif' ? { lecteurArchive: new LecteurArchiveZip(), remplacementReferentiel: new RemplacementReferentielFichiers(configuration.racineReferentiel, horlogeSysteme) } : {}),
    journalChargement: { trace: ({ etape, ...t }: { etape: string } & Readonly<Record<string, unknown>>) => journal.ecrire('info', 'chargement_referentiel', { etape, ...t }) },
    cachesReferentiel: [parametrageEnjeux, perimetres, directions, planning, parametrageIdees, parametrageChecklistMep, portefeuilles],
    observabilite: observatoire,
    extensions: configuration.extensions,
    paliersLicence: configuration.paliersLicence,
    envois: parametrage,
    courrier: { lienBase: configuration.notifications.lienBase, langue: configuration.notifications.langue },
  }
  // Provenance (UX-E18-F05). Canal MCP (provenance `autre`) : seulement si `CADRE_MCP_AUDIENCE` est réglée, mêmes émetteur et groupes que l'API, audience distincte.
  const audienceMcp = process.env['CADRE_MCP_AUDIENCE']
  if (audienceMcp !== undefined && audienceMcp !== '' && audienceMcp === configuration.oidc.audience) throw new ErreurDemarrage('CADRE_MCP_AUDIENCE doit être distincte de CADRE_OIDC_AUDIENCE (un jeton de l’API ne doit pas servir au canal MCP)')
  const authentifierMcp = audienceMcp === undefined || audienceMcp === '' ? undefined : creerVerificateurJetons({ emetteur: configuration.oidc.emetteur, audience: audienceMcp, claimGroupes: configuration.oidc.claimGroupes, groupes: configuration.groupes, domainesAutorises: configuration.domainesAutorises })
  const serveur = await creerServeur({
    swagger: swaggerDemande(process.env),
    ...(authentifierMcp === undefined ? {} : { authentifierMcp }),
    provenanceAutre: lireReglageProvenanceAutre(process.env),
    secretsInternes: creerSecretsInternes(),
    // MCP unique dans l'API (UX-E18-F06) : `POST /mcp`, seulement si `CADRE_MCP_UNIQUE=actif` (le MCP séparé reste en place jusqu'à la bascule).
    assistantMcp: process.env['CADRE_ASSISTANT_MCP'] === 'actif',
    ...(process.env['CADRE_MCP_UNIQUE'] === 'actif' ? { mcp: { journaliser: (a: { outil: string; statut: string; provenance: string; dureeMs: number }) => journal.ecrire('info', 'mcp_appel', { ...a }) } } : {}),
    refusProvenance: (e) => journal.ecrire('avertissement', 'provenance_non_permise', { ...e }),
    personnes: { annuaire, nomClient: configuration.annuaire.nomClient, journalTechnique: journal },
    authentifier: avecRetenueDuNom(creerVerificateurJetons(
      {
        emetteur: configuration.oidc.emetteur,
        audience: configuration.oidc.audience,
        claimGroupes: configuration.oidc.claimGroupes,
        groupes: configuration.groupes,
        domainesAutorises: configuration.domainesAutorises,
      },
      // Diagnostic des jetons : revendications décodées et raison du refus, jamais le jeton. Développement seulement :
      // sans effet dès que NODE_ENV=production (l'image Docker le fixe).
      { sansRole: (d) => journal.ecrire('avertissement', 'jeton_sans_role', { revendications: JSON.stringify(d.revendications), noms: d.noms.join(','), attendu: JSON.stringify(d.attendu) }), refusDomaine: (r) => journal.ecrire('avertissement', 'acces_refuse_domaine', { raison: r.raison, ...(r.domaine === undefined ? {} : { domaine: r.domaine }) }), ...(diagnosticJetonActif() ? { diagnostic: (d) => console.warn(JSON.stringify(assainirChampsJournal({ evenement: 'diagnostic_jeton', ...d }))) } : {}) },
    ), (u) => nomsSessions.retenir(u)),
    debit: configuration.debit,
    application,
    telemetrie,
  })
  // Sans mode d'envoi configuré, le planificateur n'a rien à faire.
  if (!(notification instanceof NotificationAucune)) {
    demarrerPlanificateur({ intervalleMin: configuration.notifications.intervalleMin, deps: application })
  }
  // Synchronisation hebdomadaire des technologies : seulement si la source est active.
  demarrerSynchronisationTechnologies({ deps: application, journaliser: ecrireLigne })
  await serveur.listen({ host: configuration.hote, port: configuration.port })
  console.info(`api Cadre à l'écoute sur ${configuration.hote}:${String(configuration.port)}`)
} catch (e) {
  if (e instanceof ErreurDemarrage) {
    console.error(e.message)
    process.exit(1)
  }
  throw e
}

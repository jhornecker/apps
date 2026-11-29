import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { creerAssistant, JournalIaFichier } from '@cadre/adaptateur-assistant'
import { ConfigurationComposee, ConfigurationEnv } from '@cadre/adaptateur-configuration'
import { DepotFichiers, StockageDocumentsFichiers, ZonePreparationFichiers } from '@cadre/adaptateur-fichiers'
import { creerVerificateurJetons } from '@cadre/adaptateur-identite'
import { RenduDocumentsHttp } from '@cadre/adaptateur-rendu'
import { IndexSqlite } from '@cadre/adaptateur-sqlite'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { TYPES_OBJET, type Objet } from '@cadre/domaine'
import { ErreurDemarrage, lireConfiguration } from './configuration.ts'
import { horlogeSysteme } from './horloge.ts'
import { creerServeur, journalAccesJson } from './serveur.ts'

try {
  const source = new ConfigurationComposee([new ConfigurationEnv(process.env)])
  const configuration = await lireConfiguration(source)

  // Composition des adaptateurs : c'est le seul endroit qui les connaît.
  const depot = new DepotFichiers(configuration.racineReferentiel, horlogeSysteme)
  await mkdir(dirname(configuration.fichierIndex), { recursive: true })
  const index = new IndexSqlite({ base: configuration.fichierIndex })
  // L'index est dérivé : il est reconstruit à chaque démarrage depuis les fichiers.
  const objets: Objet[] = []
  for (const type of TYPES_OBJET) objets.push(...(await depot.lister(type)))
  await index.reconstruire(objets)

  const serveur = await creerServeur({
    authentifier: creerVerificateurJetons({
      emetteur: configuration.oidc.emetteur,
      audience: configuration.oidc.audience,
      claimGroupes: configuration.oidc.claimGroupes,
      groupes: configuration.groupes,
    }),
    debit: configuration.debit,
    application: {
      depot,
      index,
      horloge: horlogeSysteme,
      journal: journalAccesJson(),
      documents: new StockageDocumentsFichiers(configuration.racineReferentiel),
      rendu: new RenduDocumentsHttp({ url: configuration.rendu.url, delaiMs: configuration.rendu.delaiMs, langue: configuration.rendu.langue, client: configuration.rendu.client }),
      tailleMaxDocument: configuration.tailleMaxDocument,
      preparation: new ZonePreparationFichiers(configuration.dossierPreparation),
      lecteur: new LecteurXlsx(),
      gabarits: new FabriqueGabaritsXlsx(),
      tailleMaxImport: configuration.tailleMaxImport,
      // IA : sans fournisseur configuré, `assistant.actif` est faux et tout passe en mode dégradé.
      assistant: await creerAssistant(source),
      traces: new JournalIaFichier(configuration.fichierTracesIa),
    },
  })
  await serveur.listen({ host: configuration.hote, port: configuration.port })
  console.info(`api Cadre à l'écoute sur ${configuration.hote}:${String(configuration.port)}`)
} catch (e) {
  if (e instanceof ErreurDemarrage) {
    console.error(e.message)
    process.exit(1)
  }
  throw e
}

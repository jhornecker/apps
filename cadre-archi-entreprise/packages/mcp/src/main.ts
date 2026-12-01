import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { Horloge, JournalAcces } from '@cadre/application'
import { ConfigurationComposee, ConfigurationEnv } from '@cadre/adaptateur-configuration'
import { DepotFichiers } from '@cadre/adaptateur-fichiers'
import { creerVerificateurJetons } from '@cadre/adaptateur-identite'
import { IndexSqlite } from '@cadre/adaptateur-sqlite'
import { assainirChampsJournal, TYPES_OBJET, type DateIso, type Objet } from '@cadre/domaine'
import { fabriqueRegistre } from './composition.ts'
import { ErreurDemarrageMcp, evenementDemarrage, lireConfigurationMcp } from './configuration.ts'
import { outilsExposes } from './outils.ts'
import { PERIMETRE_V1 } from './perimetre.ts'
import { creerServeurMcp } from './serveur.ts'

const horloge: Horloge = {
  maintenant: () => new Date().toISOString(),
  aujourdhui: () => new Date().toISOString().slice(0, 10) as DateIso,
}
const journalAcces: JournalAcces = { refus: (r) => console.warn(JSON.stringify(assainirChampsJournal({ evenement: 'acces_refuse', ...r }))) }

try {
  const source = new ConfigurationComposee([new ConfigurationEnv(process.env)])
  const etat = await lireConfigurationMcp(source)
  if (!etat.actif) {
    // Pas une erreur : le service est optionnel. Il le dit et s'arrête (code 0) ; le compose ne le relance pas.
    console.info(JSON.stringify(evenementDemarrage(etat, [])))
    process.exit(0)
  }
  const c = etat.configuration

  const depot = new DepotFichiers(c.racineReferentiel, horloge)
  await mkdir(dirname(c.fichierIndex), { recursive: true })
  const index = new IndexSqlite({ base: c.fichierIndex })
  // L'index est dérivé : reconstruit au démarrage, puis régulièrement (l'API écrit dans le même référentiel).
  const reindexer = async (): Promise<void> => {
    const objets: Objet[] = []
    for (const type of TYPES_OBJET) objets.push(...(await depot.lister(type)))
    await index.reconstruire(objets)
  }
  await reindexer()
  setInterval(() => {
    reindexer().catch(() => console.warn(JSON.stringify({ evenement: 'mcp_reindex_echec' })))
  }, c.reindexationS * 1000).unref()

  const fabrique = fabriqueRegistre({ depot, index, horloge, journal: journalAcces, extensions: c.extensions })
  const serveur = await creerServeurMcp({
    // Même vérificateur que l'API, mais avec l'audience du MCP : un jeton émis pour l'API est refusé.
    authentifier: creerVerificateurJetons({ emetteur: c.emetteur, audience: c.audience, claimGroupes: c.claimGroupes, groupes: c.groupes }),
    fabriqueRegistre: fabrique,
    url: c.url,
    emetteur: c.emetteur,
    scopes: c.scopes,
    perimetre: PERIMETRE_V1,
    debit: c.debit,
    origines: c.origines,
  })
  const outils = outilsExposes(fabrique({ utilisateur: () => undefined }).outils, PERIMETRE_V1)
  console.info(JSON.stringify(evenementDemarrage(etat, outils.map((o) => o.nom))))
  await serveur.listen({ host: c.hote, port: c.port })
  console.info(`serveur MCP Cadre à l'écoute sur ${c.hote}:${String(c.port)}`)
} catch (e) {
  if (e instanceof ErreurDemarrageMcp) {
    console.error(e.message)
    process.exit(1)
  }
  throw e
}

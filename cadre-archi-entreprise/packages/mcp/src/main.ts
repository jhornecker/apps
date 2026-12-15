import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { ErreurDomaineNonAutorise, type Horloge, type JournalAcces } from '@cadre/application'
import { ConfigurationComposee, ConfigurationEnv } from '@cadre/adaptateur-configuration'
import { DepotFichiers, lireInstructionsClient } from '@cadre/adaptateur-fichiers'
import { creerVerificateurJetons } from '@cadre/adaptateur-identite'
import { IndexSqlite } from '@cadre/adaptateur-sqlite'
import { analyserSynonymes, assainirChampsJournal, TYPES_OBJET, type Objet } from '@cadre/domaine'
import { fabriqueRegistre } from './composition.ts'
import { ErreurDemarrageMcp, evenementDemarrage, lireConfigurationMcp } from './configuration.ts'
import { outilsExposes } from './outils.ts'
import { PERIMETRE_V1 } from './perimetre.ts'
import { instructionsServeurMcp } from '@cadre/adaptateur-assistant'
import { creerServeurMcp } from './serveur.ts'
import { INSTRUCTIONS } from './protocole.ts'

const horloge: Horloge = {
  maintenant: () => new Date().toISOString(),
  aujourdhui: () => new Date().toISOString().slice(0, 10),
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

  const instructionsClient = await lireInstructionsClient(c.racineReferentiel)
  const fabrique = fabriqueRegistre({ depot, index, horloge, journal: journalAcces, extensions: c.extensions, synonymes: analyserSynonymes(instructionsClient) })
  // UX-E15-F08 : même filtre de domaines que l'API. Une adresse hors domaines est refusée comme un jeton invalide (401 : le serveur MCP n'a qu'un refus) ; le refus est journalisé sans l'adresse.
  const verifier = creerVerificateurJetons(
    { emetteur: c.emetteur, audience: c.audience, claimGroupes: c.claimGroupes, groupes: c.groupes, domainesAutorises: c.domainesAutorises },
    { refusDomaine: (r) => console.warn(JSON.stringify(assainirChampsJournal({ evenement: 'acces_refuse_domaine', raison: r.raison, domaine: r.domaine }))) },
  )
  const authentifierJetons = async (jeton: string) => {
    try {
      return await verifier(jeton)
    } catch (e) {
      if (e instanceof ErreurDomaineNonAutorise) return undefined
      throw e
    }
  }
  const serveur = await creerServeurMcp({
    // Même vérificateur que l'API, mais avec l'audience du MCP : un jeton émis pour l'API est refusé.
    authentifier: authentifierJetons,
    fabriqueRegistre: fabrique,
    url: c.url,
    emetteur: c.emetteur,
    scopes: c.scopes,
    perimetre: PERIMETRE_V1,
    debit: c.debit,
    origines: c.origines,
    instructions: instructionsServeurMcp(INSTRUCTIONS, instructionsClient),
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

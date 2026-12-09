import {
  composerUseCases, DepotObjetsMemoire, IndexMemoire, JournalAccesMemoire, ParametragePortefeuillesMemoire, ParametrageNotationMemoire, RenduFactice,
  StockageDocumentsMemoire, ZonePreparationMemoire, NotificationMemoire, ParametrageNotificationsMemoire, JournalEnvoisMemoire,
} from '@cadre/application'
import type { Extension, Objet } from '@cadre/domaine'
import { enregistrerRoutes, type DepsRoutes } from '../../api/src/routes.ts'
import jeu from './jeu.json'
import { HorlogeMaquette } from './horloge.ts'
import { creerRouteur } from './routeur.ts'
import { jouerScenario } from './scenario.ts'
import { jouerScenarioInitiatives } from './scenario-initiatives.ts'

/** Extensions actives dans la maquette : le cœur, l'architecture et les capacités (les applications servent des capacités). */
export const EXTENSIONS_MAQUETTE: readonly Extension[] = ['architecture', 'capacite']

/** Tout l'état de la maquette : les adaptateurs en mémoire du vrai back, chargés du jeu fictif (seeds de Distrinova). */
export const composer = async () => {
  const horloge = new HorlogeMaquette('2026-11-01T09:00:00.000Z')
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  for (const o of jeu.objets as unknown as Objet[]) {
    await depot.ecrire(o, 'seeds')
    await index.indexer(o)
  }
  const portefeuilles = new ParametragePortefeuillesMemoire(jeu.portefeuilles)
  const deps = {
    depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 5 * 1024 * 1024,
    preparation: new ZonePreparationMemoire(),
    notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    seuilsNotation: new ParametrageNotationMemoire(),
    portefeuilles, ecrivainPortefeuilles: portefeuilles, extensions: EXTENSIONS_MAQUETTE,
  } as unknown as DepsRoutes
  const routeur = creerRouteur()
  enregistrerRoutes(routeur.serveur, deps)
  await jouerScenario(routeur, horloge)
  await jouerScenarioInitiatives(routeur, horloge)
  horloge.regler('2026-11-29T10:00:00.000Z')
  return { deps, routeur, portefeuilles, cas: (id: string, roles: readonly ('architecte' | 'decideur' | 'porteur' | 'lecteur')[]) => composerUseCases({ ...deps, identite: { utilisateur: () => ({ id, roles }) } }) }
}

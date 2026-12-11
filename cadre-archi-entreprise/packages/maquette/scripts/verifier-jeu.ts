/* eslint-disable @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any -- script d'outillage de démonstration, hors produit */
// Vérifie qu'un jeu de démonstration (arborescence seeds) se lit avec le vrai lecteur de fichiers puis se sert par les vraies routes.
// Usage : tsx scripts/verifier-jeu.ts <dossier> [--routes]
import { readFile } from 'node:fs/promises'
import {
  composerUseCases, DepotObjetsMemoire, IndexMemoire, JournalAccesMemoire, ParametragePortefeuillesMemoire, ParametrageEnjeuxMemoire, ParametrageNotationMemoire,
  StockageDocumentsMemoire, ZonePreparationMemoire, ObservatoireMemoire, NotificationMemoire, ParametrageNotificationsMemoire, JournalEnvoisMemoire,
} from '@cadre/application'
import { ParametragePortefeuilles, TYPES_OBJET, type Cliche, type Objet } from '@cadre/domaine'
import { DepotFichiers, versCamelCase } from '../../adaptateurs/fichiers/src/index.ts'
import { DepotDocumentsFigesMemoire } from '../../application/src/memoire/depot-documents-figes-memoire.ts'
import { enregistrerRoutes, type DepsRoutes } from '../../api/src/routes.ts'
import { EcrivainCsv, EcrivainXlsx } from '../../adaptateurs/xlsx/src/index.ts'
import { HorlogeMaquette } from '../src/horloge.ts'
import { creerRouteur } from '../src/routeur.ts'
import { parse } from 'yaml'

const racine = process.argv[2]
if (racine === undefined) throw new Error('usage : verifier-jeu.ts <dossier>')
const depotFichiers = new DepotFichiers(racine, { maintenant: () => '2026-12-10T10:00:00.000Z', aujourdhui: () => '2026-12-10' })
const objets: Objet[] = []
for (const type of TYPES_OBJET) objets.push(...(await depotFichiers.lister(type)))
console.info(`lecture : ${String(objets.length)} objets lus sans erreur`)
const portefeuilles = ParametragePortefeuilles.parse(versCamelCase(parse(await readFile(`${racine}/parametrage/portefeuilles.yaml`, 'utf8'))))
console.info(`paramétrage : ${String(portefeuilles.portefeuilles.length)} portefeuilles, ${String(portefeuilles.equipes.length)} équipes`)

const absent = (): never => { throw new Error('absent') }
const horloge = new HorlogeMaquette('2026-12-10T10:00:00.000Z')
const depot = new DepotObjetsMemoire(horloge)
const index = new IndexMemoire()
for (const o of objets) { await depot.ecrire(o, 'seeds'); await index.indexer(o) }
const pf = new ParametragePortefeuillesMemoire(portefeuilles)
const deps = {
  lecteur: { lire: absent }, lecteurDocuments: { lire: absent }, gabarits: { produire: absent, remplir: absent },
  rendu: { schema: absent, dossier: absent, dossierPorte: absent, noteArbitrage: absent, roadmap: absent, slideDecision: absent, packRevue: absent, slideObjet: absent },
  depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), tailleMaxDocument: 5 * 1024 * 1024,
  preparation: new ZonePreparationMemoire(), observabilite: new ObservatoireMemoire('2026-12-10T08:00:00.000Z'),
  notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
  seuilsNotation: new ParametrageNotationMemoire(), cliches: new DepotDocumentsFigesMemoire<Cliche>(),
  portefeuilles: pf, parametrageEnjeux: new ParametrageEnjeuxMemoire(), ecrivainPortefeuilles: pf, ecrivainEquipes: pf, extensions: ['architecture', 'capacite', 'budget'] as const,
  ecrivain: new EcrivainXlsx(), ecrivainCsv: new EcrivainCsv(),
} as unknown as DepsRoutes
const routeur = creerRouteur()
enregistrerRoutes(routeur.serveur, deps)
if (process.argv.includes('--routes')) console.info(routeur.liste().filter((r) => r.startsWith('GET')).join('\n'))
const archi = { utilisateur: () => ({ id: 'a.test', roles: ['architecte'] as const }) }
const lire = async (url: string): Promise<{ statut: number; corps: any }> => {
  const r = await routeur.appeler('GET', url, undefined, archi)
  return { statut: r?.statut ?? 404, corps: r?.corps }
}
const cibles = (process.env['VERIF_ROUTES'] ?? '/flash,/enjeux/arbre,/roadmap/vues?vue=simple&exercice=EXE-2027,/matrice-gaps,/objets?type=initiative,/objets?type=application,/objets?type=capacite,/technologies/ecran,/budget/exercices').split(',')
let ko = 0
for (const url of cibles) {
  const { statut, corps } = await lire(url)
  const taille = JSON.stringify(corps ?? null).length
  console.info(`${statut === 200 ? 'OK ' : 'KO '} ${String(statut)} ${url} (${String(taille)} octets)`)
  if (statut !== 200) { ko++; console.info(JSON.stringify(corps).slice(0, 300)) }
}
if (process.env['VERIF_STATS'] === '1') {
  const arbre = (await lire('/enjeux/arbre')).corps
  console.info('enjeux/arbre', JSON.stringify(arbre).slice(0, 700))
  const flash = (await lire('/flash')).corps
  console.info('flash', JSON.stringify(flash).slice(0, 900))
  const rm = (await lire('/roadmap/vues?exercice=EXE-2027')).corps
  console.info('roadmap clés', Object.keys(rm ?? {}))
  const eq = (await lire('/equipes/ecart?trimestre=2027-T2')).corps
  console.info('ecart', JSON.stringify(eq).slice(0, 500))
}
process.exit(ko === 0 ? 0 : 1)

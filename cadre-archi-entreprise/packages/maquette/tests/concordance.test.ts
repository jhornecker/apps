import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Objet } from '@cadre/domaine'
import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
// Ce test est le seul à connaître à la fois le faux serveur et le vrai : il joue le même scénario sur les deux (garde-fou du cycle maquette).
// Il importe les sources par chemin relatif : la règle depcruise `maquette-isolee` interdit seulement à un paquet de production d'importer la maquette.
import { creerServeur } from '../../api/src/index.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
  RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur,
} from '../../application/src/index.ts'
import { ParametragePortefeuillesFichiers } from '../../adaptateurs/fichiers/src/index.ts'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '../../adaptateurs/xlsx/src/index.ts'
import { LecteurDocumentsFichiers } from '../../adaptateurs/documents/src/index.ts'
import jeu from '../src/jeu.json'
import { creerFauxServeur } from '../src/serveur.ts'

type Reponse = { statut: number; corps: unknown }
type Joueur = (methode: 'GET' | 'POST', chemin: string, corps?: unknown) => Promise<Reponse>

/** Le paramétrage des portefeuilles de la maquette est le fichier des seeds : le vrai serveur le lit tel quel. */
const FICHIER_PORTEFEUILLES = fileURLToPath(new URL('../../../seeds/referentiel/parametrage/portefeuilles.yaml', import.meta.url))
const NB_PORTEFEUILLES = (jeu.portefeuilles as { portefeuilles: unknown[] }).portefeuilles.length

const fauxServeur = (s = creerFauxServeur()): Joueur => {
  return async (methode, chemin, corps) => {
    try {
      return { statut: 200, corps: await s.fetcher(`/api${chemin}`, { method: methode, ...(corps === undefined ? {} : { body: corps }) }) }
    } catch (e) {
      const { statusCode, data } = e as { statusCode: number; data: unknown }
      return { statut: statusCode, corps: data }
    }
  }
}

const racines: string[] = []
const creerVraiServeur = async () => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-concordance-'))
  racines.push(racine)
  await mkdir(join(racine, 'parametrage'), { recursive: true })
  await copyFile(FICHIER_PORTEFEUILLES, join(racine, 'parametrage', 'portefeuilles.yaml'))
  const portefeuilles = new ParametragePortefeuillesFichiers(racine)
  const horloge = new HorlogeFixe()
  const index = new IndexMemoire()
  // Les instances que les portefeuilles désignent (`instanceLien`) : les objets du jeu fictif, comme dans la maquette.
  for (const o of jeu.objets as unknown as Objet[]) if (o.type === 'instance') await index.indexer(o)
  const architecte: Utilisateur = { id: 'a.durand', roles: ['architecte'] }
  const serveur = await creerServeur({
    authentifier: async () => architecte,
    application: {
      depot: new DepotObjetsMemoire(horloge), index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles, ecrivainPortefeuilles: portefeuilles,
    },
  })
  return serveur
}
const vraiServeur = async (): Promise<Joueur> => {
  const serveur = await creerVraiServeur()
  return async (methode, chemin, corps) => {
    const r = await serveur.inject({ method: methode, url: chemin, headers: { authorization: 'Bearer arch' }, ...(corps === undefined ? {} : { payload: corps as object }) })
    return { statut: r.statusCode, corps: r.json() }
  }
}

afterEach(async () => {
  await Promise.all(racines.map((r) => rm(r, { recursive: true, force: true })))
  racines.length = 0
})

/** Le même scénario, joué sur chaque serveur : lire, créer, créer un doublon, modifier, modifier un code inconnu, relire. */
const scenario = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const cmd = (nom: string, corps: unknown) => jouer('POST', `/commandes/${nom}`, corps)
  const essai = { code: 'essai', libelle: 'Essai', proprietaire: 'Responsable fictif', instance: 'INS-01', plafondP1: 2 }
  const reponses: Record<string, Reponse> = {}
  reponses['lire'] = await jouer('GET', '/portefeuilles')
  reponses['creer'] = await cmd('creerPortefeuille', essai)
  reponses['creer_doublon'] = await cmd('creerPortefeuille', essai)
  reponses['creer_code_invalide'] = await cmd('creerPortefeuille', { ...essai, code: 'Pas Bon' })
  reponses['modifier'] = await cmd('modifierPortefeuille', { code: 'data', libelle: 'Données', proprietaire: null, instance: 'INS-02', plafondP1: 7 })
  reponses['modifier_inconnu'] = await cmd('modifierPortefeuille', { ...essai, code: 'inconnu' })
  reponses['modifier_plafond_negatif'] = await cmd('modifierPortefeuille', { ...essai, plafondP1: -1 })
  reponses['relire'] = await jouer('GET', '/portefeuilles')
  return reponses
}

/** Refus des écrans Initiatives et Lots, indépendants des données : la même entrée donne le même statut, le même code et le même corps sur les deux serveurs. */
const scenarioInitiatives = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const cmd = (nom: string, corps: unknown) => jouer('POST', `/commandes/${nom}`, corps)
  const reponses: Record<string, Reponse> = {}
  reponses['creer_categorie_inconnue'] = await cmd('creerInitiative', { titre: 'Essai', categorie: 'nimporte' })
  reponses['creer_titre_vide'] = await cmd('creerInitiative', { titre: '', categorie: 'evolution' })
  reponses['lot_initiative_inconnue'] = await cmd('ajouterLot', { initiative: 'INI-999', titre: 'Lot', livrables: null, dureeTrimestres: null, demarrage: null, equipe: null })
  reponses['lot_entree_inconnue'] = await cmd('ajouterLot', { initiative: 'INI-999', titre: 'Lot', autre: 1 })
  reponses['dependance_sur_soi'] = await cmd('declarerDependance', { source: 'INI-999-L1', cible: 'INI-999-L1' })
  reponses['valeur_hors_echelle'] = await cmd('noterValeur', { id: 'INI-999', valeurMetier: 9, urgence: null, reductionRisque: null, effetLevier: null, taille: null })
  reponses['rattacher_inconnue'] = await cmd('rattacherInitiative', { id: 'INI-999', portefeuille: 'digital', origine: null, dateSouhaitee: null })
  reponses['fiche_inconnue'] = await jouer('GET', '/objets/INI-999')
  return reponses
}

describe('concordance du faux serveur de la maquette et du vrai serveur', () => {
  it('mêmes refus pour les écritures des écrans Initiatives et Lots', async () => {
    const faux = await scenarioInitiatives(fauxServeur())
    const vrai = await scenarioInitiatives(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(faux[etape], etape).toEqual(vrai[etape])
    expect(vrai['creer_categorie_inconnue']?.statut).toBe(400)
    expect(vrai['lot_initiative_inconnue']?.statut).toBe(404)
  })

  it('même statut, même code d\'erreur, même corps pour le scénario des portefeuilles', async () => {
    const faux = await scenario(fauxServeur())
    const vrai = await scenario(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(faux[etape], etape).toEqual(vrai[etape])
    // Garde-fou du garde-fou : le scénario joue bien les cas voulus sur le vrai serveur.
    expect(vrai['creer']?.statut).toBe(200)
    expect(vrai['creer_doublon']).toMatchObject({ statut: 400, corps: { erreur: { code: 'validation', chemin: 'code', detail: 'code_en_double' } } })
    expect(vrai['modifier_inconnu']).toMatchObject({ statut: 404, corps: { erreur: { code: 'objet_introuvable' } } })
    expect((vrai['relire']?.corps as { portefeuilles: unknown[] }).portefeuilles).toHaveLength(NB_PORTEFEUILLES + 1)
  })
})

/** Routes manuelles du faux serveur : réponse simulée validée contre la forme du vrai serveur (ou, pour le BFF, son contrat). */
type Socle = { methode: 'GET' | 'POST'; chemin: string; schema: (vrai: unknown) => z.ZodType }
/** Forme d'une réponse du vrai serveur : tout ce que la maquette renvoie doit exister chez lui, avec le même type ; les listes simulées vides sont admises. */
const formeDe = (vrai: unknown): z.ZodType => {
  if (Array.isArray(vrai)) return z.array(vrai.length > 0 ? formeDe(vrai[0]) : z.unknown())
  if (vrai !== null && typeof vrai === 'object') return z.object(Object.fromEntries(Object.entries(vrai).map(([k, v]) => [k, formeDe(v)]))).partial().strict()
  return vrai === null ? z.null() : z.custom((x) => typeof x === typeof vrai)
}
const ROUTES_SOCLE: Socle[] = [
  { methode: 'GET', chemin: '/api/moi', schema: formeDe },
  { methode: 'GET', chemin: '/api/chat/etat', schema: formeDe },
  // BFF du front : le vrai serveur de l'API ne les porte pas ; leur contrat est celui que lit le front (`utils/session.ts`, `useSession`).
  { methode: 'GET', chemin: '/auth/session', schema: () => z.object({ connecte: z.boolean(), csrf: z.string(), utilisateur: z.object({ nom: z.string() }) }).strict() },
  { methode: 'POST', chemin: '/auth/deconnexion', schema: () => z.object({ redirection: z.string() }).strict() },
]
/** Routes jouées dans le scénario : servies par le vrai code de l'API, elles sont de plus comparées réponse par réponse au vrai serveur. */
const ROUTES_REJOUEES = ['GET /api/portefeuilles', 'POST /api/commandes/creerPortefeuille', 'POST /api/commandes/modifierPortefeuille', 'POST /api/commandes/creerInitiative', 'POST /api/commandes/ajouterLot', 'POST /api/commandes/declarerDependance', 'POST /api/commandes/noterValeur', 'POST /api/commandes/rattacherInitiative']

/** Routes manuelles sans couverture : ni validées comme socle. */
const nonCouvertes = (manuelles: string[]): string[] => manuelles.filter((r) => !ROUTES_SOCLE.some((s) => `${s.methode} ${s.chemin}` === r))

/**
 * Comment la couverture s'applique à ce faux serveur : il n'a presque plus de route à lui. Toute route `/api/*` est enregistrée par le vrai code de
 * `@cadre/api` (mêmes entrées, mêmes sorties, mêmes use cases), donc elle ne peut pas s'écarter ; le test exige qu'elle existe bien sur le vrai serveur
 * et que le scénario des portefeuilles soit identique sur les deux. Seules les routes manuelles (BFF, identité, assistant absent) peuvent dériver :
 * chacune doit être validée contre le vrai serveur ou son contrat.
 */
describe('couverture des routes du faux serveur', () => {
  it('chaque route manuelle est validée contre le vrai serveur ou son contrat', async () => {
    expect(nonCouvertes((await creerFauxServeur().routes()).manuelles)).toEqual([])
  })

  it('une route manuelle ajoutée sans couverture est détectée', () => {
    expect(nonCouvertes(['GET /api/nouvelle'])).toEqual(['GET /api/nouvelle'])
  })

  it('chaque route servie depuis l\'API existe sur le vrai serveur, et le scénario ne joue que des routes servies', async () => {
    const { reelles } = await creerFauxServeur().routes()
    expect(reelles.length).toBeGreaterThan(100)
    const vrai = await creerVraiServeur()
    const manquantes = reelles.filter((r) => {
      const [methode = '', chemin = ''] = r.split(' ')
      return !vrai.hasRoute({ method: methode as 'GET' | 'POST', url: chemin.slice('/api'.length) })
    })
    expect(manquantes).toEqual([])
    for (const r of ROUTES_REJOUEES) expect(reelles, r).toContain(r)
  })

  it.each(ROUTES_SOCLE.map((r) => [`${r.methode} ${r.chemin}`, r] as const))('socle %s : réponse simulée conforme', async (_nom, r) => {
    const s = creerFauxServeur()
    const simulee = await s.fetcher(r.chemin, { method: r.methode })
    const vraie = r.chemin.startsWith('/api/') ? (await (await vraiServeur())(r.methode, r.chemin.slice(4))).corps : null
    const verdict = r.schema(vraie).safeParse(simulee)
    expect(verdict.success, JSON.stringify(verdict.error?.issues)).toBe(true)
  })
})

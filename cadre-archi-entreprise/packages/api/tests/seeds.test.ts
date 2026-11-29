import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DepotFichiers, StockageDocumentsFichiers, ZonePreparationFichiers } from '@cadre/adaptateur-fichiers'
import { IndexSqlite } from '@cadre/adaptateur-sqlite'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import {
  HorlogeFixe, JournalAccesMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, RenduFactice, type Utilisateur,
} from '@cadre/application'
import { TYPES_OBJET, type Objet } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const racineApi = fileURLToPath(new URL('..', import.meta.url))
const SEEDS = fileURLToPath(new URL('../../../seeds/referentiel', import.meta.url))

const lireTout = async (dossier: string, base = dossier): Promise<Record<string, string>> => {
  const resultat: Record<string, string> = {}
  for (const e of await readdir(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, e.name)
    if (e.isDirectory()) Object.assign(resultat, await lireTout(chemin, base))
    else resultat[chemin.slice(base.length + 1)] = await readFile(chemin, 'utf8')
  }
  return resultat
}

describe('jeu de données de démonstration (seeds)', () => {
  it('les fichiers versionnés sont exactement ce que produit le générateur (aucune dérive)', async () => {
    const sortie = await mkdtemp(join(tmpdir(), 'cadre-seeds-gen-'))
    try {
      execFileSync(process.execPath, ['--import', 'tsx', 'scripts/generer-seeds.ts'], {
        cwd: racineApi, env: { ...process.env, CADRE_SEEDS_SORTIE: sortie }, stdio: 'pipe', timeout: 60_000,
      })
      const [genere, versionne] = [await lireTout(sortie), await lireTout(SEEDS)]
      expect(Object.keys(genere).sort()).toEqual(Object.keys(versionne).sort())
      expect(genere).toEqual(versionne)
      expect(Object.keys(versionne)).toHaveLength(90)
    } finally {
      await rm(sortie, { recursive: true, force: true })
    }
  }, 60_000)

  it('l\'API sert ces données avec l\'adaptateur de fichiers et l\'index SQLite réels (chemin du conteneur)', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-seeds-api-'))
    try {
      await cp(SEEDS, racine, { recursive: true })
      const horloge = new HorlogeFixe('2026-11-29T10:00:00.000Z')
      const depot = new DepotFichiers(racine, horloge)
      const index = new IndexSqlite({ base: ':memory:' })
      const objets: Objet[] = []
      for (const type of TYPES_OBJET) objets.push(...(await depot.lister(type)))
      await index.reconstruire(objets)
      const utilisateurs: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte', 'decideur', 'porteur'] } }
      const serveur = await creerServeur({
        authentifier: async (j) => utilisateurs[j],
        application: {
          depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsFichiers(racine),
          preparation: new ZonePreparationFichiers(join(racine, '..', 'prep-seeds')), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
          rendu: new RenduFactice(), notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(),
          envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple', langue: 'fr' },
        },
      })
      const get = (url: string) => serveur.inject({ method: 'GET', url, headers: { authorization: 'Bearer arch' } })
      for (const type of TYPES_OBJET) {
        const r = await get(`/objets?type=${type}`)
        expect(r.statusCode, type).toBe(200)
        expect(r.json(), type).toHaveLength(10)
      }
      const fiche = await get('/objets/ADR-002')
      expect(fiche.statusCode).toBe(200)
      expect(JSON.stringify(fiche.json())).toContain('Remplacer l\'ERP par un progiciel SaaS')
      expect((await get('/flash')).statusCode).toBe(200)
      expect((await get('/matrice-gaps')).statusCode).toBe(200)
      const carte = await get('/carte-capacites')
      expect(carte.statusCode).toBe(200)
      expect(carte.json().total).toBe(6)
      expect(carte.json().alertes.sansApplication.map((a: { id: string }) => a.id)).toEqual(['CAP-09'])
      const time = await get('/matrice-time')
      expect(time.statusCode).toBe(200)
      expect(time.json().total).toBeGreaterThan(0)
      expect((await get('/adr-en-attente?groupe=enjeu')).statusCode).toBe(200)
    } finally {
      await rm(racine, { recursive: true, force: true })
    }
  }, 30_000)
})

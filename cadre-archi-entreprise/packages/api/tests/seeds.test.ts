import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DepotFichiers, ParametragePortefeuillesFichiers, StockageDocumentsFichiers, ZonePreparationFichiers } from '@cadre/adaptateur-fichiers'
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
      expect(Object.keys(versionne)).toHaveLength(153)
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
          portefeuilles: new ParametragePortefeuillesFichiers(racine),
        },
      })
      const get = (url: string) => serveur.inject({ method: 'GET', url, headers: { authorization: 'Bearer arch' } })
      for (const type of TYPES_OBJET) {
        const r = await get(`/objets?type=${type}`)
        expect(r.statusCode, type).toBe(200)
        expect(r.json(), type).toHaveLength(type === 'exercice' ? 0 : type === 'scenario' ? 11 : type === 'capacite' ? 49 : type === 'decision' ? 17 : type === 'instance' ? 14 : 10)
      }
      const fiche = await get('/objets/ADR-002')
      expect(fiche.statusCode).toBe(200)
      expect(JSON.stringify(fiche.json())).toContain('Remplacer l\'ERP par un progiciel SaaS')
      // Portefeuilles, origines et lots (L4-E01) : paramétrage servi, rattachements et alertes « à rattacher », lots indexés
      const pf = (await get('/portefeuilles')).json() as { origines: string[]; portefeuilles: { code: string }[]; erreur: string | null }
      expect(pf.portefeuilles.map((p) => p.code)).toEqual(['digital', 'finance', 'socle', 'data'])
      expect(pf.origines).toHaveLength(5)
      expect(pf.erreur).toBeNull()
      expect((await get('/objets/INI-008/alertes')).json()).toEqual({ alertes: ['portefeuille_manquant', 'origine_manquante'] })
      expect((await get('/objets/INI-010/alertes')).json()).toEqual({ alertes: ['portefeuille_manquant'] })
      expect((await get('/objets/INI-001/alertes')).json()).toEqual({ alertes: [] })
      expect((await get('/objets?type=initiative&portefeuille=finance')).json().map((l: { id: string }) => l.id)).toEqual(['INI-004', 'INI-007', 'INI-009'])
      expect((await get('/lots')).json().map((l: { id: string }) => l.id)).toEqual(['INI-001-L1', 'INI-001-L2', 'INI-003-L1', 'INI-004-L1', 'INI-004-L2'])
      expect((await get('/lots?initiative=INI-004')).json()).toHaveLength(2)
      expect((await get('/flash')).statusCode).toBe(200)
      expect((await get('/matrice-gaps')).statusCode).toBe(200)
      const carte = await get('/carte-capacites')
      expect(carte.statusCode).toBe(200)
      const c = carte.json() as {
        totaux: Record<string, number>
        zones: { id: string; quartiers: { id: string; ilots: { id: string; capacitesMetier: { id: string; couverture: string; time: string | null; gapsOuverts: number }[] }[] }[] }[]
        orphelines: { id: string; niveau: string; enfants: { id: string; enfants: { id: string }[] }[] }[]
        alertes: Record<'orphelines' | 'sansApplication' | 'redondances' | 'criticiteARisque', { id: string; niveau: string }[]>
      }
      // 3 zones, 6 quartiers, 12 îlots, 25 capacités métier rattachés, plus 3 orphelines (un quartier, un îlot et sa capacité métier)
      expect(c.totaux).toEqual({ zones: 3, quartiers: 7, ilots: 13, capacitesMetier: 26 })
      expect(c.orphelines.map((o) => [o.id, o.niveau, o.enfants.map((e) => e.id)])).toEqual([['CAP-47', 'quartier', []], ['CAP-48', 'ilot', ['CAP-49']]])
      expect(c.alertes.orphelines.map((a) => a.id)).toEqual(['CAP-47', 'CAP-48'])
      expect(c.zones.map((z) => [z.id, z.quartiers.length])).toEqual([['CAP-01', 2], ['CAP-02', 2], ['CAP-03', 2]])
      expect(c.alertes.sansApplication.map((a) => [a.id, a.niveau])).toEqual([
        ['CAP-27', 'capacite_metier'], ['CAP-13', 'ilot'], ['CAP-33', 'capacite_metier'], ['CAP-41', 'capacite_metier'], ['CAP-42', 'capacite_metier'],
      ])
      expect(c.alertes.redondances.map((a) => a.id)).toEqual(['CAP-23', 'CAP-24', 'CAP-30', 'CAP-38'])
      expect(c.alertes.criticiteARisque.map((a) => a.id)).toEqual(['CAP-36', 'CAP-37'])
      // chaque couleur de la carte est représentée : couverture, classement TIME, gaps ouverts (0, 1, 2 et plus)
      const metiers = c.zones.flatMap((z) => z.quartiers.flatMap((q) => q.ilots.flatMap((i) => i.capacitesMetier)))
      expect(new Set(metiers.map((m) => m.couverture))).toEqual(new Set(['couverte', 'partielle', 'sans_application', 'redondante']))
      expect(new Set(metiers.map((m) => m.time))).toEqual(new Set(['invest', 'tolerate', 'migrate', 'eliminate', null]))
      expect(new Set(metiers.map((m) => Math.min(m.gapsOuverts, 2)))).toEqual(new Set([0, 1, 2]))
      const ficheCap = (await get('/objets/CAP-33')).json() as { hierarchie: { ancetres: { id: string }[]; enfants: unknown[] } }
      expect(ficheCap.hierarchie.ancetres.map((a) => a.id)).toEqual(['CAP-02', 'CAP-07', 'CAP-16'])
      expect(ficheCap.hierarchie.enfants).toEqual([])
      const time = await get('/matrice-time')
      expect(time.statusCode).toBe(200)
      expect(time.json().total).toBeGreaterThan(0)
      expect((await get('/decisions-en-attente?groupe=enjeu')).statusCode).toBe(200)
    } finally {
      await rm(racine, { recursive: true, force: true })
    }
  }, 30_000)
})

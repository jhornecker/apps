import { cp, mkdtemp, mkdir, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { ETAPES_MIGRATION, migrer, DepotFichiers } from '../src/index.ts'

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})

const SEEDS = fileURLToPath(new URL('../../../../seeds/referentiel', import.meta.url))
const horloge = () => new HorlogeFixe('2026-11-30T10:00:00.000Z')

const ENTETE = (id: string, extra: string): string => `---
id: ${id}
type: initiative
statut: brouillon
categorie: evolution
titre: Initiative ${id}
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
${extra}---
Corps de ${id}
`
const COMPLETE = 'portefeuille: digital\norigine: metier\ndate_souhaitee: null\nlots: []\ncompteur_lots: 0\n'

const referentiel = async (fichiers: Record<string, string>): Promise<string> => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
  nettoyages.push(() => rm(racine, { recursive: true, force: true }))
  await mkdir(join(racine, 'initiatives'), { recursive: true })
  for (const [nom, contenu] of Object.entries(fichiers)) await writeFile(join(racine, 'initiatives', nom), contenu)
  return racine
}
const lire = (racine: string, nom: string): Promise<string> => readFile(join(racine, 'initiatives', nom), 'utf8')
const ids = (r: Awaited<ReturnType<typeof migrer>>, action: string): string[] => r.entrees.filter((e) => e.action === action).map((e) => e.id)

describe('migration : étape initiatives (L4-E01)', () => {
  it('roadmaps donne l\'origine, les clés du lot 4 sont ajoutées, le portefeuille reste à saisir', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: [technique, metier]\n'), 'INI-002.md': ENTETE('INI-002', 'roadmaps: Metier\n') })
    const r = await migrer(racine, horloge())
    expect(r.entrees.filter((e) => e.action === 'modifie')).toEqual([
      { etape: 'initiatives', id: 'INI-001', action: 'modifie', detail: 'roadmaps_vers_origine:technique cles_ajoutees:portefeuille,origine,date_souhaitee,lots,compteur_lots' },
      { etape: 'initiatives', id: 'INI-002', action: 'modifie', detail: 'roadmaps_vers_origine:metier cles_ajoutees:portefeuille,origine,date_souhaitee,lots,compteur_lots' },
    ])
    expect(ids(r, 'a_saisir')).toEqual(['INI-001', 'INI-002'])
    const apres = await lire(racine, 'INI-001.md')
    expect(apres).toContain('origine: technique')
    expect(apres).toContain('portefeuille: null')
    expect(apres).toContain('compteur_lots: 0')
    expect(apres).not.toContain('roadmaps')
    expect(apres).toContain('Corps de INI-001')
  })

  it('roadmaps vide ou inexploitable : retiré, origine laissée vide', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: []\n') })
    const r = await migrer(racine, horloge())
    expect(r.entrees.find((e) => e.action === 'modifie')?.detail).toMatch(/^roadmaps_retire /)
    expect(await lire(racine, 'INI-001.md')).toContain('origine: null')
  })

  it('un fichier sans les nouvelles clés est complété avec les valeurs par défaut', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', '') })
    const r = await migrer(racine, horloge())
    expect(r.resume).toEqual({ modifie: 1, renomme: 0, ignore: 0, erreur: 0, a_saisir: 1 })
    expect(r.entrees[1]).toMatchObject({ detail: 'cles_ajoutees:portefeuille,origine,date_souhaitee,lots,compteur_lots' })
  })

  it('est idempotent : le second passage ne change rien (fichiers, historique), tout est ignoré', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: [metier]\n'), 'INI-002.md': ENTETE('INI-002', COMPLETE) })
    await migrer(racine, horloge())
    const apres1 = [await lire(racine, 'INI-001.md'), await lire(racine, 'INI-002.md')]
    const historique1 = await readdir(join(racine, '_historique', 'INI-001'))
    const r2 = await migrer(racine, horloge())
    expect(r2.resume.modifie).toBe(0)
    expect(ids(r2, 'ignore')).toEqual(['INI-001', 'INI-002'])
    expect([await lire(racine, 'INI-001.md'), await lire(racine, 'INI-002.md')]).toEqual(apres1)
    expect(await readdir(join(racine, '_historique', 'INI-001'))).toEqual(historique1)
    expect(await readdir(join(racine, '_historique')).then((l) => l.sort())).toEqual(['INI-001'])
  })

  it('garde la version d\'origine dans l\'historique (écriture atomique du dépôt)', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: [metier]\n') })
    await migrer(racine, horloge())
    const depot = new DepotFichiers(racine, horloge())
    const versions = await depot.versions('INI-001' as never)
    expect(versions).toHaveLength(1)
    expect(versions[0]?.horsApplication).toBe(true)
    const ancienne = await depot.lireVersion('INI-001' as never, versions[0]?.ref ?? '')
    expect(ancienne.ok && ancienne.valeur.type === 'initiative' && ancienne.valeur.origine).toBe('metier')
  })

  it('à blanc : mêmes entrées, aucune écriture (fichier, historique, journal)', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: [metier]\n') })
    const avant = await lire(racine, 'INI-001.md')
    const blanc = await migrer(racine, horloge(), { aBlanc: true })
    expect(blanc).toMatchObject({ aBlanc: true, fichierJournal: null, resume: { modifie: 1, a_saisir: 1 } })
    expect(await lire(racine, 'INI-001.md')).toBe(avant)
    expect(await readdir(racine)).toEqual(['initiatives'])
    const reel = await migrer(racine, horloge())
    expect(reel.entrees).toEqual(blanc.entrees)
  })

  it('un fichier invalide ou illisible est signalé et laissé intact ; les autres sont migrés', async () => {
    const racine = await referentiel({
      'INI-001.md': ENTETE('INI-001', 'roadmaps: [metier]\n'),
      'INI-002.md': ENTETE('INI-002', 'categorie_inconnue: oui\n'),
      'INI-003.md': 'pas d\'en-tête',
    })
    const brut = await lire(racine, 'INI-002.md')
    const r = await migrer(racine, horloge())
    expect(r.entrees.filter((e) => e.action === 'erreur')).toEqual([
      { etape: 'initiatives', id: 'INI-002', action: 'erreur', detail: 'schema_invalide' },
      { etape: 'initiatives', id: 'INI-003', action: 'erreur', detail: 'en_tete_illisible' },
    ])
    expect(await lire(racine, 'INI-002.md')).toBe(brut)
    expect(ids(r, 'modifie')).toEqual(['INI-001'])
  })

  it('ignore les noms hors motif et ne suit jamais un lien symbolique', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', COMPLETE), 'notes.md': 'x', 'INI-1.md': 'x', '.INI-005.md': 'x' })
    const cible = join(racine, 'ailleurs.md')
    await writeFile(cible, ENTETE('INI-004', 'roadmaps: [metier]\n'))
    await symlink(cible, join(racine, 'initiatives', 'INI-004.md'))
    const r = await migrer(racine, horloge())
    expect(r.entrees.map((e) => [e.id, e.action])).toEqual([['INI-001', 'ignore'], ['INI-004', 'erreur']])
    expect(await readFile(cible, 'utf8')).toContain('roadmaps')
  })

  it('écrit le journal dans _migrations (atomique, sans contenu d\'objet) et ne l\'écrase jamais', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: [metier]\n') })
    const a = await migrer(racine, horloge())
    const b = await migrer(racine, horloge())
    expect(a.fichierJournal).toBe(join(racine, '_migrations', '2026-11-30T10-00-00.json'))
    expect(b.fichierJournal).toBe(join(racine, '_migrations', '2026-11-30T10-00-00-1.json'))
    const journal = JSON.parse(await readFile(a.fichierJournal ?? '', 'utf8')) as { version: number; entrees: unknown[]; resume: Record<string, number> }
    expect(journal).toMatchObject({ version: 1, aBlanc: false, resume: { modifie: 1 } })
    expect(JSON.stringify(journal)).not.toContain('Corps de')
    expect((await readdir(join(racine, '_migrations'))).sort()).toEqual(['2026-11-30T10-00-00-1.json', '2026-11-30T10-00-00.json'])
  })

  it('un référentiel sans dossier initiatives n\'est pas une erreur ; les étapes sont un tableau ordonné extensible', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
    nettoyages.push(() => rm(racine, { recursive: true, force: true }))
    const r = await migrer(racine, horloge())
    expect(r.entrees).toEqual([])
    expect(ETAPES_MIGRATION.map((e) => e.code)).toEqual(['initiatives'])
    const autre = await migrer(racine, horloge(), { aBlanc: true, etapes: [{ code: 'test', appliquer: async () => [{ etape: 'test', id: 'X', action: 'renomme', detail: 'a>b' }] }] })
    expect(autre.resume.renomme).toBe(1)
  })

  it('le jeu de démonstration (déjà au modèle du lot 4) n\'est pas modifié', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
    nettoyages.push(() => rm(racine, { recursive: true, force: true }))
    await cp(SEEDS, racine, { recursive: true })
    const r = await migrer(racine, horloge())
    expect(r.resume.modifie).toBe(0)
    expect(r.resume.ignore).toBe(10)
    expect(r.resume.a_saisir).toBe(2)
  })
})

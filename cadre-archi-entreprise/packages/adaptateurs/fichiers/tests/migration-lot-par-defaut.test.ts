import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { ETAPES_MIGRATION, migrer } from '../src/index.ts'

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})
const SEULEMENT = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'lot_par_defaut') }
const horloge = () => new HorlogeFixe('2026-12-18T10:00:00.000Z')

const ini = (id: string, extra: string): string => `---
id: ${id}
type: initiative
statut: en_realisation
categorie: evolution
titre: Initiative ${id}
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
portefeuille: digital
origine: metier
date_souhaitee: null
${extra}---
Corps
`
const racineAvec = async (fichiers: Record<string, string>): Promise<string> => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-lot-defaut-'))
  nettoyages.push(() => rm(racine, { recursive: true, force: true }))
  await mkdir(join(racine, 'initiatives'), { recursive: true })
  for (const [nom, contenu] of Object.entries(fichiers)) await writeFile(join(racine, 'initiatives', nom), contenu)
  return racine
}
const fichier = (racine: string, nom: string): Promise<string> => readFile(join(racine, 'initiatives', nom), 'utf8')

describe('migration : lot par défaut (RG-LOT-01) et budget réparti (RG-BUD-01)', () => {
  it('une initiative sans lot reçoit « Réalisation », de sa durée, et ses lignes de build s\'y rattachent ; idempotent', async () => {
    const racine = await racineAvec({ 'INI-001.md': ini('INI-001', 'lots: []\ncompteur_lots: 0\nduree_trimestres: 5\nsous_enveloppes:\n  - montant: 100000\n') })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(r.entrees).toEqual([{ etape: 'lot_par_defaut', id: 'INI-001', action: 'modifie', detail: 'lot_par_defaut' }])
    const texte = await fichier(racine, 'INI-001.md')
    expect(texte).toContain('INI-001-L1')
    expect(texte).toContain('Réalisation')
    expect(texte).toContain('par_defaut: true')
    expect(texte).not.toContain('budget_reparti')
    const encore = await migrer(racine, horloge(), SEULEMENT)
    expect(encore.entrees).toEqual([])
    expect(await fichier(racine, 'INI-001.md')).toBe(texte)
  })

  it('un budget non rattaché se répartit sur les lots au prorata des durées, somme exacte, et lève le drapeau', async () => {
    const lots = 'lots:\n  - id: INI-002-L1\n    titre: A\n    statut: a_planifier\n    duree_trimestres: 1\n  - id: INI-002-L2\n    titre: B\n    statut: a_planifier\n    duree_trimestres: 2\ncompteur_lots: 2\nsous_enveloppes:\n  - montant: 100000\n'
    const racine = await racineAvec({ 'INI-002.md': ini('INI-002', lots) })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(r.entrees).toEqual([{ etape: 'lot_par_defaut', id: 'INI-002', action: 'modifie', detail: 'budget_reparti:2' }])
    const texte = await fichier(racine, 'INI-002.md')
    expect(texte).toContain('budget_reparti: true')
    expect(texte).toContain('33333')
    expect(texte).toContain('66667')
    expect((await migrer(racine, horloge(), SEULEMENT)).entrees).toEqual([])
  })

  it('à blanc : rien n\'est écrit', async () => {
    const racine = await racineAvec({ 'INI-003.md': ini('INI-003', 'lots: []\ncompteur_lots: 0\n') })
    const avant = await fichier(racine, 'INI-003.md')
    const r = await migrer(racine, horloge(), { ...SEULEMENT, aBlanc: true })
    expect(r.entrees).toHaveLength(1)
    expect(await fichier(racine, 'INI-003.md')).toBe(avant)
  })
})

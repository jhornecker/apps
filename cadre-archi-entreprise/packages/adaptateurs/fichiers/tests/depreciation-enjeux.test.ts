import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { ETAPES_MIGRATION, migrer } from '../src/index.ts'
import { analyser, serialiser } from '../src/format.ts'

// UX-E42 : un ancien enjeu « abandonné » se lit déprécié (lecture tolérante) et la migration `depreciation_enjeux` réécrit le fichier.

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})
const ENJEU = (id: string, statut: string) => `---
id: ${id}
type: enjeu
statut: ${statut}
niveau: operationnel
origine: sdsi
titre: Enjeu ${id}
tags: []
resultats_cles:
  - id: KR-1
    libelle: Taux
    mode: saisi
    cible: 10
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: b.martin
---
Corps
`
const SEULEMENT = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'depreciation_enjeux') }

describe('dépréciation des enjeux (UX-E42)', () => {
  it('lecture tolérante : abandonné → validé et déprécié, résultats clés emportés ; un enjeu actif s’écrit sans clé `depreciation`', () => {
    const lu = analyser(ENJEU('ENJ-01', 'abandonne'))
    if (!lu.ok || lu.valeur.type !== 'enjeu') throw new Error('attendu')
    expect([lu.valeur.statut, lu.valeur.depreciation]).toEqual(['valide', { le: '2026-11-28', par: 'b.martin', motif: 'Abandonné avant le 18 décembre 2026', cascade: null }])
    expect(lu.valeur.resultatsCles[0]?.depreciation?.cascade).toBe('ENJ-01')
    const actif = analyser(ENJEU('ENJ-02', 'valide'))
    if (!actif.ok) throw new Error('attendu')
    expect(serialiser(actif.valeur)).not.toContain('depreciation')
  })

  it('migration : réécrit l’abandonné, ignore les autres sans les journaliser, idempotente', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-dep-'))
    nettoyages.push(() => rm(racine, { recursive: true, force: true }))
    await mkdir(join(racine, 'enjeux'), { recursive: true })
    await writeFile(join(racine, 'enjeux', 'ENJ-01.md'), ENJEU('ENJ-01', 'abandonne'))
    await writeFile(join(racine, 'enjeux', 'ENJ-02.md'), ENJEU('ENJ-02', 'valide'))
    const r = await migrer(racine, new HorlogeFixe('2026-12-18T10:00:00.000Z'), SEULEMENT)
    expect(r.entrees.map((e) => `${e.id}:${e.action}:${e.detail}`)).toEqual(['ENJ-01:modifie:abandonne>deprecie'])
    const texte = await readFile(join(racine, 'enjeux', 'ENJ-01.md'), 'utf8')
    expect(texte).toContain('statut: valide')
    expect(texte).toContain('motif: Abandonné avant le 18 décembre 2026')
    const encore = await migrer(racine, new HorlogeFixe('2026-12-18T10:00:00.000Z'), SEULEMENT)
    expect(encore.entrees).toEqual([])
  })
})

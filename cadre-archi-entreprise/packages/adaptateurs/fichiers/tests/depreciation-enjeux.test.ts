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
  it('lecture tolérante : abandonné → déprécié (rétabli en validé), résultats clés emportés ; un enjeu actif s’écrit sans clé `depreciation`', () => {
    const lu = analyser(ENJEU('ENJ-01', 'abandonne'))
    if (!lu.ok || lu.valeur.type !== 'enjeu') throw new Error('attendu')
    expect([lu.valeur.statut, lu.valeur.depreciation]).toEqual(['deprecie', { le: '2026-11-28', par: 'b.martin', motif: 'Abandonné avant le 18 décembre 2026', cascade: null, avant: 'valide' }])
    expect(lu.valeur.resultatsCles[0]?.statut).toBe('deprecie')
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
    expect(texte).toContain('statut: deprecie')
    expect(texte).toContain('avant: valide')
    expect(texte).toContain('motif: Abandonné avant le 18 décembre 2026')
    const encore = await migrer(racine, new HorlogeFixe('2026-12-18T10:00:00.000Z'), SEULEMENT)
    expect(encore.entrees).toEqual([])
  })

  // UX-E42-F06 : « déprécié » devient le statut ; un fichier où la dépréciation est tenue à côté du statut se lit et se migre.
  const AVANT_F06 = (id: string, statut: string, deprecie: boolean, krDeprecie: boolean) => `---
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
    cible: 10${krDeprecie ? `
    depreciation:
      le: 2026-12-02
      par: b.martin
      motif: Mesure retirée
      cascade: null` : ''}${deprecie ? `
depreciation:
  le: 2026-12-03
  par: b.martin
  motif: Plus suivi
  cascade: null` : ''}
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-12-03
modifie_par: b.martin
---
Corps
`
  const F06 = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'deprecie_statut') }

  it('F06 lecture tolérante : dépréciation à côté du statut → statut deprecie, `avant` = ancien statut ; résultat clé déprécié → statut deprecie', () => {
    const propose = analyser(AVANT_F06('ENJ-01', 'propose', true, false))
    if (!propose.ok || propose.valeur.type !== 'enjeu') throw new Error('attendu')
    expect([propose.valeur.statut, propose.valeur.depreciation?.avant]).toEqual(['deprecie', 'propose'])
    const kr = analyser(AVANT_F06('ENJ-02', 'valide', false, true))
    if (!kr.ok || kr.valeur.type !== 'enjeu') throw new Error('attendu')
    expect([kr.valeur.statut, kr.valeur.resultatsCles[0]?.statut]).toEqual(['valide', 'deprecie'])
    expect(serialiser(kr.valeur)).toContain('statut: deprecie')
  })

  it('F06 invariant : statut deprecie sans dépréciation, refusé à la lecture', () => {
    expect(analyser(ENJEU('ENJ-03', 'deprecie')).ok).toBe(false)
  })

  it('F06 migration deprecie_statut : réécrit, journalise par code, idempotente, à blanc sans écrire ; fichier sans dépréciation ni écrit ni journalisé', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-f06-'))
    nettoyages.push(() => rm(racine, { recursive: true, force: true }))
    await mkdir(join(racine, 'enjeux'), { recursive: true })
    await writeFile(join(racine, 'enjeux', 'ENJ-01.md'), AVANT_F06('ENJ-01', 'valide', true, false))
    await writeFile(join(racine, 'enjeux', 'ENJ-02.md'), AVANT_F06('ENJ-02', 'valide', false, true))
    await writeFile(join(racine, 'enjeux', 'ENJ-03.md'), AVANT_F06('ENJ-03', 'valide', false, false))
    const aBlanc = await migrer(racine, new HorlogeFixe('2026-12-19T10:00:00.000Z'), { ...F06, aBlanc: true })
    expect(aBlanc.entrees.map((e) => `${e.id}:${e.action}:${e.detail}`)).toEqual(['ENJ-01:modifie:statut_deprecie', 'ENJ-02:modifie:statut_deprecie'])
    expect(await readFile(join(racine, 'enjeux', 'ENJ-01.md'), 'utf8')).toContain('statut: valide')
    const r = await migrer(racine, new HorlogeFixe('2026-12-19T10:00:00.000Z'), F06)
    expect(r.entrees.map((e) => `${e.id}:${e.action}:${e.detail}`)).toEqual(['ENJ-01:modifie:statut_deprecie', 'ENJ-02:modifie:statut_deprecie'])
    const texte = await readFile(join(racine, 'enjeux', 'ENJ-01.md'), 'utf8')
    expect(texte).toContain('statut: deprecie')
    expect(texte).toContain('avant: valide')
    const encore = await migrer(racine, new HorlogeFixe('2026-12-19T10:00:00.000Z'), F06)
    expect(encore.entrees.map((e) => `${e.id}:${e.action}:${e.detail}`)).toEqual(['ENJ-01:ignore:deja_migre', 'ENJ-02:ignore:deja_migre'])
  })
})

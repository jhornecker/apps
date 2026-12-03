import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BrouillonRoadmap } from '@cadre/domaine'
import { DepotBrouillonRoadmapFichiers } from '../src/index.ts'

const brouillon = (version: number, nom = 'Codir'): BrouillonRoadmap =>
  BrouillonRoadmap.parse({ nom, creePar: 'jean', creeLe: '2026-12-03T10:00:00Z', modifieLe: '2026-12-03T10:00:00Z', version, empreinteVigueur: 'h', ecarts: [{ initiative: 'INI-001', debut: '2027-T1', fin: '2027-T2', annulee: false }], journal: [], curseur: 0, postits: [] })

describe('DepotBrouillonRoadmapFichiers', () => {
  let racine: string
  beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'brd-')) })
  afterEach(async () => { await rm(racine, { recursive: true, force: true }) })

  it('écrit, relit à l\'identique, historise la version remplacée', async () => {
    const d = new DepotBrouillonRoadmapFichiers(racine)
    expect(await d.lire()).toBeUndefined()
    expect((await d.ecrire(brouillon(1), 0)).ok).toBe(true)
    expect(await d.lire()).toEqual(brouillon(1))
    expect((await d.ecrire(brouillon(2, 'Autre'), 1)).ok).toBe(true)
    expect((await d.lire())?.nom).toBe('Autre')
    expect(await readdir(join(racine, '_historique', 'BROUILLON-ROADMAP'))).toEqual(['000001.md'])
  })
  it('refuse une version obsolète sans rien changer', async () => {
    const d = new DepotBrouillonRoadmapFichiers(racine)
    await d.ecrire(brouillon(1), 0)
    expect(await d.ecrire(brouillon(2, 'X'), 0)).toEqual({ ok: false, erreur: { code: 'version_obsolete' } })
    expect((await d.lire())?.nom).toBe('Codir')
  })
  it('supprimer retire le brouillon et le garde dans l\'historique', async () => {
    const d = new DepotBrouillonRoadmapFichiers(racine)
    await d.ecrire(brouillon(1), 0)
    await d.supprimer()
    expect(await d.lire()).toBeUndefined()
    expect(await readdir(join(racine, '_historique', 'BROUILLON-ROADMAP'))).toEqual(['000001.md'])
  })
  it('conserve la base et les paramètres (UX-E03-F07) ; un fichier sans base reste lisible', async () => {
    const d = new DepotBrouillonRoadmapFichiers(racine)
    const base = { annee: 2028, exercice: 2028, composition: null, selection: [{ portefeuille: 'digital', choix: 'SCN-DIG-B' }], origine: null, maturite: 'macro', priorite: 'p1', vue: 'dependances', mode: 'capacite' } as const
    const b = BrouillonRoadmap.parse({ ...brouillon(1), base, parametres: { ...base, annee: 2029 } })
    await d.ecrire(b, 0)
    const relu = await d.lire()
    expect(relu).toEqual(b)
    expect(relu?.base?.selection).toEqual(base.selection)
    expect(relu?.parametres?.annee).toBe(2029)
    await d.supprimer()
    await d.ecrire(brouillon(1), 0)
    expect((await d.lire())?.base).toBeUndefined()
  })
})

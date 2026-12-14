import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DepotPairesRapprochementMemoire, type DepotPairesRapprochement } from '@cadre/application'
import { cheminExportValide, type ClePaire, type PaireDecidee } from '@cadre/domaine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DepotPairesRapprochementFichiers } from '../src/index.ts'

let racine = ''
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-paires-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })
const fichier = (): string => join(racine, 'rapprochement', 'paires.json')
const cle = (c: string): ClePaire => c as ClePaire
const paire = (decision: PaireDecidee['decision'] = 'distinctes'): PaireDecidee => ({ decision, par: 'a.durand', le: '2026-12-14' })

const contrat = (nom: string, creer: () => DepotPairesRapprochement): void => {
  describe(`contrat DepotPairesRapprochement : ${nom}`, () => {
    it('aucune paire au départ', async () => {
      expect(await creer().lire()).toEqual({ ok: true, valeur: {} })
    })

    it('décide, relit, refuse une paire déjà décidée, retire', async () => {
      const d = creer()
      expect(await d.decider(cle('IDE-001|IDE-002'), paire('liees'))).toEqual({ ok: true, valeur: undefined })
      expect(await d.decider(cle('INI-001|INI-002'), paire())).toEqual({ ok: true, valeur: undefined })
      expect(await d.decider(cle('IDE-001|IDE-002'), paire())).toEqual({ ok: false, erreur: { code: 'paire_deja_decidee', cle: 'IDE-001|IDE-002' } })
      expect(await d.lire()).toEqual({ ok: true, valeur: { 'IDE-001|IDE-002': paire('liees'), 'INI-001|INI-002': paire() } })
      expect(await d.retirer(cle('IDE-001|IDE-002'))).toEqual({ ok: true, valeur: undefined })
      expect(await d.retirer(cle('IDE-009|IDE-010'))).toEqual({ ok: true, valeur: undefined })
      expect(await d.lire()).toEqual({ ok: true, valeur: { 'INI-001|INI-002': paire() } })
      expect(await d.decider(cle('IDE-001|IDE-002'), paire('fusionnees'))).toEqual({ ok: true, valeur: undefined })
    })
  })
}

contrat('mémoire', () => new DepotPairesRapprochementMemoire())
contrat('fichiers', () => new DepotPairesRapprochementFichiers(racine))

describe('DepotPairesRapprochementFichiers', () => {
  it('écrit rapprochement/paires.json sans fichier temporaire, et le chemin est exporté', async () => {
    const d = new DepotPairesRapprochementFichiers(racine)
    await d.decider(cle('IDE-001|IDE-002'), paire())
    expect(JSON.parse(await readFile(fichier(), 'utf8'))).toEqual({ 'IDE-001|IDE-002': paire() })
    expect(await readdir(join(racine, 'rapprochement'))).toEqual(['paires.json'])
    expect(cheminExportValide('rapprochement/paires.json')).toBe(true)
  })

  it('des décisions simultanées ne s’écrasent pas ; la même paire n’est décidée qu’une fois', async () => {
    const d = new DepotPairesRapprochementFichiers(racine)
    const r = await Promise.all(['IDE-001|IDE-002', 'IDE-001|IDE-003', 'IDE-001|IDE-004', 'IDE-001|IDE-002'].map((c) => d.decider(cle(c), paire())))
    expect(r.filter((x) => x.ok)).toHaveLength(3)
    const lu = await d.lire()
    expect(lu.ok && Object.keys(lu.valeur)).toHaveLength(3)
  })

  it('un fichier invalide donne une erreur neutre et n’est jamais écrasé', async () => {
    await mkdir(join(racine, 'rapprochement'), { recursive: true })
    await writeFile(fichier(), '{ pas du json')
    const d = new DepotPairesRapprochementFichiers(racine)
    expect(await d.lire()).toEqual({ ok: false, erreur: { code: 'validation', chemin: '', detail: 'paires_invalide' } })
    expect(await d.decider(cle('IDE-001|IDE-002'), paire())).toMatchObject({ ok: false })
    expect(await d.retirer(cle('IDE-001|IDE-002'))).toMatchObject({ ok: false })
    expect(await readFile(fichier(), 'utf8')).toBe('{ pas du json')
    await writeFile(fichier(), JSON.stringify({ '../x|y': paire() }))
    expect(await d.lire()).toMatchObject({ ok: false })
  })
})

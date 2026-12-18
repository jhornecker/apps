import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PARAMETRAGE_DIRECTIONS_PAR_DEFAUT, type Direction } from '@cadre/domaine'
import { ParametrageDirectionsMemoire, type ParametrageDirections } from '@cadre/application'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ParametrageDirectionsFichiers } from '../src/index.ts'

let racine = ''
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-directions-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })
const fichier = (): string => join(racine, 'parametrage', 'directions.yaml')
const DG: Direction = { code: 'dg', libelle: 'Direction générale', active: true }
const DSI: Direction = { code: 'dsi', libelle: 'Direction du système d\'information', active: false }

const contrat = (nom: string, creer: () => ParametrageDirections): void => {
  describe(`contrat ParametrageDirections : ${nom}`, () => {
    it('défaut sans rien déclaré', async () => {
      expect(await creer().lire()).toEqual({ parametrage: PARAMETRAGE_DIRECTIONS_PAR_DEFAUT, erreur: null, source: 'defaut' })
    })
    it('écrit puis relit la liste entière, refuse un code en double', async () => {
      const p = creer()
      expect((await p.ecrire([DG, DSI])).ok).toBe(true)
      expect((await p.lire()).parametrage.directions).toEqual([DG, DSI])
      expect(await p.ecrire([DG, { ...DSI, code: 'dg' }])).toMatchObject({ ok: false })
      expect((await p.lire()).parametrage.directions).toEqual([DG, DSI])
    })
  })
}
contrat('mémoire', () => new ParametrageDirectionsMemoire())
contrat('fichiers', () => new ParametrageDirectionsFichiers(racine))

describe('ParametrageDirectionsFichiers : fichier invalide', () => {
  it('garde la dernière liste valide, signale une erreur neutre et ne l\'écrase jamais', async () => {
    const p = new ParametrageDirectionsFichiers(racine)
    await p.ecrire([DG])
    await mkdir(join(racine, 'parametrage'), { recursive: true })
    await writeFile(fichier(), 'directions: [{ code: ')
    const lu = await p.lire()
    expect(lu.parametrage.directions).toEqual([DG])
    expect(lu.erreur).toMatch(/^yaml_invalide/)
    expect(await p.ecrire([DSI])).toMatchObject({ ok: false })
    expect(await readFile(fichier(), 'utf8')).toBe('directions: [{ code: ')
  })
})

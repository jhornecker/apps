import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PARAMETRAGE_PLANNING_PAR_DEFAUT } from '@cadre/domaine'
import { ParametragePlanningMemoire, type ParametragePlanning } from '@cadre/application'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ParametragePlanningFichiers } from '../src/index.ts'

let racine = ''
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-planning-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })
const fichier = (): string => join(racine, 'parametrage', 'planning.yaml')

const contrat = (nom: string, creer: () => ParametragePlanning): void => {
  describe(`contrat ParametragePlanning : ${nom}`, () => {
    it('8 trimestres par défaut sans rien déclaré', async () => {
      expect(await creer().lire()).toEqual({ parametrage: PARAMETRAGE_PLANNING_PAR_DEFAUT, erreur: null, source: 'defaut' })
    })
    it('écrit puis relit la borne ; refuse 0 et 41', async () => {
      const p = creer()
      expect((await p.ecrire({ duree_max_trimestres: 10 })).ok).toBe(true)
      expect((await p.lire()).parametrage.duree_max_trimestres).toBe(10)
      expect(await p.ecrire({ duree_max_trimestres: 41 })).toMatchObject({ ok: false })
      expect(await p.ecrire({ duree_max_trimestres: 0 })).toMatchObject({ ok: false })
      expect((await p.lire()).parametrage.duree_max_trimestres).toBe(10)
    })
  })
}
contrat('mémoire', () => new ParametragePlanningMemoire())
contrat('fichiers', () => new ParametragePlanningFichiers(racine))

describe('ParametragePlanningFichiers : fichier invalide', () => {
  it('garde la dernière borne valide, signale une erreur neutre et ne l’écrase jamais', async () => {
    const p = new ParametragePlanningFichiers(racine)
    await p.ecrire({ duree_max_trimestres: 12 })
    await mkdir(join(racine, 'parametrage'), { recursive: true })
    await writeFile(fichier(), 'duree_max_trimestres: [')
    const lu = await p.lire()
    expect(lu.parametrage.duree_max_trimestres).toBe(12)
    expect(lu.erreur).toMatch(/^yaml_invalide/)
    expect(await p.ecrire({ duree_max_trimestres: 9 })).toMatchObject({ ok: false })
    expect(await readFile(fichier(), 'utf8')).toBe('duree_max_trimestres: [')
  })
})

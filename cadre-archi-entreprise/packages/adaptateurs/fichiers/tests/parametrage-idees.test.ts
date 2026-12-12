import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { REGLAGES_IDEES_PAR_DEFAUT } from '@cadre/domaine'
import { ParametrageIdeesMemoire, type ParametrageIdees } from '@cadre/application'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ParametrageIdeesFichiers } from '../src/index.ts'

let racine = ''
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-idees-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })
const fichier = (): string => join(racine, 'parametrage', 'ideation.yaml')
const poser = async (contenu: string): Promise<void> => {
  await mkdir(join(racine, 'parametrage'), { recursive: true })
  await writeFile(fichier(), contenu)
}

// Contrat du port : les deux adaptateurs se comportent de la même façon.
const contrat = (nom: string, creer: () => ParametrageIdees): void => {
  describe(`contrat ParametrageIdees : ${nom}`, () => {
    it('défaut : 180 jours de vie, rappel 14 jours', async () => {
      expect(await creer().lire()).toEqual({ reglages: REGLAGES_IDEES_PAR_DEFAUT, erreur: null, source: 'defaut' })
    })

    it('écrit puis relit', async () => {
      const p = creer()
      expect(await p.ecrire({ dureeVieJours: 90, rappelJours: 7 })).toEqual({ ok: true, valeur: { dureeVieJours: 90, rappelJours: 7 } })
      expect(await p.lire()).toEqual({ reglages: { dureeVieJours: 90, rappelJours: 7 }, erreur: null, source: 'fichier' })
    })

    it('refuse une valeur hors bornes', async () => {
      expect(await creer().ecrire({ dureeVieJours: 12, rappelJours: 7 })).toMatchObject({ ok: false })
    })
  })
}

contrat('mémoire', () => new ParametrageIdeesMemoire())
contrat('fichiers', () => new ParametrageIdeesFichiers(racine))

describe('ParametrageIdeesFichiers', () => {
  it('lit les clés en snake_case du fichier et en écrit', async () => {
    await poser('duree_vie_jours: 365\nrappel_jours: 30\n')
    expect(await new ParametrageIdeesFichiers(racine).lire()).toMatchObject({ reglages: { dureeVieJours: 365, rappelJours: 30 }, source: 'fichier' })
    await new ParametrageIdeesFichiers(racine).ecrire({ dureeVieJours: 0, rappelJours: 3 })
    expect(await readFile(fichier(), 'utf8')).toBe('duree_vie_jours: 0\nrappel_jours: 3\n')
    expect(await readdir(join(racine, 'parametrage'))).toEqual(['ideation.yaml'])
  })

  it('une valeur absente prend son défaut', async () => {
    await poser('rappel_jours: 21\n')
    expect(await new ParametrageIdeesFichiers(racine).lire()).toMatchObject({ reglages: { dureeVieJours: 180, rappelJours: 21 } })
  })

  it('fichier invalide : le dernier valide reste servi, l’erreur est un code, le fichier n’est jamais écrasé', async () => {
    const p = new ParametrageIdeesFichiers(racine)
    await poser('duree_vie_jours: 90\n')
    await p.lire()
    await poser('duree_vie_jours: 3\n')
    const etat = await p.lire()
    expect(etat.reglages).toEqual({ dureeVieJours: 90, rappelJours: 14 })
    expect(etat.erreur).not.toBeNull()
    expect(await p.ecrire({ dureeVieJours: 60, rappelJours: 7 })).toMatchObject({ ok: false, erreur: { detail: 'yaml_invalide' } })
    expect(await readFile(fichier(), 'utf8')).toBe('duree_vie_jours: 3\n')
  })

  it('YAML illisible : défaut et erreur, sans le contenu', async () => {
    await poser('duree_vie_jours: [\n')
    const etat = await new ParametrageIdeesFichiers(racine).lire()
    expect(etat).toMatchObject({ reglages: REGLAGES_IDEES_PAR_DEFAUT, source: 'defaut' })
    expect(etat.erreur).toMatch(/^yaml_invalide/)
  })
})

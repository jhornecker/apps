import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PARAMETRAGE_PERIMETRES_PAR_DEFAUT, type PerimetreUtilisateur } from '@cadre/domaine'
import { ParametragePerimetresMemoire, type ParametragePerimetres } from '@cadre/application'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ParametragePerimetresFichiers } from '../src/index.ts'

let racine = ''
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-perimetres-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })
const fichier = (): string => join(racine, 'parametrage', 'perimetres.yaml')
const poser = async (contenu: string): Promise<void> => {
  await mkdir(join(racine, 'parametrage'), { recursive: true })
  await writeFile(fichier(), contenu)
}
const digital: PerimetreUtilisateur = { portefeuilles: ['digital'], directions: [] }
const commerciale: PerimetreUtilisateur = { portefeuilles: [], directions: ['Direction commerciale'] }

// Contrat du port : les deux adaptateurs se comportent de la même façon.
const contrat = (nom: string, creer: () => ParametragePerimetres): void => {
  describe(`contrat ParametragePerimetres : ${nom}`, () => {
    it('défaut sans rien déclaré', async () => {
      expect(await creer().lire()).toEqual({ parametrage: PARAMETRAGE_PERIMETRES_PAR_DEFAUT, erreur: null, source: 'defaut' })
    })

    it('écrit puis relit, remplace le périmètre d\'une personne sans toucher aux autres', async () => {
      const p = creer()
      expect((await p.ecrire('m.martin', digital)).ok).toBe(true)
      await p.ecrire('k.leroy', commerciale)
      await p.ecrire('m.martin', { portefeuilles: ['data'], directions: [] })
      const etat = await p.lire()
      expect(etat).toMatchObject({ erreur: null, source: 'fichier' })
      expect(etat.parametrage.utilisateurs).toEqual([{ id: 'k.leroy', ...commerciale }, { id: 'm.martin', portefeuilles: ['data'], directions: [] }])
    })

    it('un périmètre vide retire la personne', async () => {
      const p = creer()
      await p.ecrire('m.martin', digital)
      await p.ecrire('m.martin', { portefeuilles: [], directions: [] })
      expect((await p.lire()).parametrage.utilisateurs).toEqual([])
    })

    it('écritures concurrentes sans perte', async () => {
      const p = creer()
      await Promise.all(['a', 'b', 'c', 'd', 'e'].map((u) => p.ecrire(u, digital)))
      expect((await p.lire()).parametrage.utilisateurs.map((u) => u.id).sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
    })

    it('refuse une écriture qui rendrait le paramétrage invalide (trop de personnes)', async () => {
      const p = creer()
      const r = await p.ecrire('x', { portefeuilles: Array.from({ length: 21 }, (_, i) => `p${String(i)}`), directions: [] })
      expect(r.ok).toBe(false)
      expect((await p.lire()).parametrage.utilisateurs).toEqual([])
    })
  })
}
contrat('mémoire', () => new ParametragePerimetresMemoire())
contrat('fichiers', () => new ParametragePerimetresFichiers(racine))

describe('ParametragePerimetresFichiers', () => {
  it('lit le fichier YAML et le relit à chaque lecture (rechargement sans redémarrage)', async () => {
    await poser('utilisateurs:\n  - id: m.martin\n    portefeuilles: [digital]\n')
    const p = new ParametragePerimetresFichiers(racine)
    expect((await p.lire()).parametrage.utilisateurs).toEqual([{ id: 'm.martin', portefeuilles: ['digital'], directions: [] }])
    await poser('utilisateurs:\n  - id: k.leroy\n    directions: [Direction commerciale]\n')
    expect((await p.lire()).parametrage.utilisateurs.map((u) => u.id)).toEqual(['k.leroy'])
  })

  it('un fichier vide est le défaut, sans erreur', async () => {
    await poser('')
    expect(await new ParametragePerimetresFichiers(racine).lire()).toMatchObject({ parametrage: PARAMETRAGE_PERIMETRES_PAR_DEFAUT, erreur: null })
  })

  it('un fichier invalide est signalé sans exception, le dernier valide reste servi, et il n\'est jamais écrasé', async () => {
    await poser('utilisateurs:\n  - id: m.martin\n    portefeuilles: [digital]\n')
    const p = new ParametragePerimetresFichiers(racine)
    await p.lire()
    const invalide = 'utilisateurs:\n  - id: a\n  - id: a\n'
    await poser(invalide)
    const etat = await p.lire()
    expect(etat.erreur).toContain('identifiant_en_double')
    expect(etat.parametrage.utilisateurs.map((u) => u.id)).toEqual(['m.martin'])
    expect(await p.ecrire('k.leroy', commerciale)).toMatchObject({ ok: false, erreur: { detail: 'yaml_invalide' } })
    expect(await readFile(fichier(), 'utf8')).toBe(invalide)
  })

  it('un YAML illisible est signalé (défaut sans mémoire d\'un dernier valide) et n\'est pas écrasé', async () => {
    const casse = 'utilisateurs: [\n'
    await poser(casse)
    const p = new ParametragePerimetresFichiers(racine)
    expect(await p.lire()).toMatchObject({ parametrage: PARAMETRAGE_PERIMETRES_PAR_DEFAUT, source: 'defaut', erreur: expect.stringMatching(/^yaml_invalide/) as string })
    expect((await p.ecrire('m.martin', digital)).ok).toBe(false)
    expect(await readFile(fichier(), 'utf8')).toBe(casse)
  })

  it('un fichier démesuré est refusé sans être lu', async () => {
    await poser(`# ${'x'.repeat(600 * 1024)}\n`)
    expect(await new ParametragePerimetresFichiers(racine).lire()).toMatchObject({ erreur: 'fichier_trop_gros' })
  })

  it('écrit en YAML, de façon atomique (aucun temporaire laissé), dans parametrage/perimetres.yaml', async () => {
    const p = new ParametragePerimetresFichiers(racine)
    await p.ecrire('k.leroy', commerciale)
    expect(await readFile(fichier(), 'utf8')).toContain('Direction commerciale')
    expect(await readdir(join(racine, 'parametrage'))).toEqual(['perimetres.yaml'])
    expect((await new ParametragePerimetresFichiers(racine).lire()).parametrage.utilisateurs).toEqual([{ id: 'k.leroy', ...commerciale }])
  })

  it('un identifiant de personne n\'est jamais un chemin : un identifiant avec séparateur est refusé, rien n\'est écrit', async () => {
    const p = new ParametragePerimetresFichiers(racine)
    expect((await p.ecrire('../../evasion', digital)).ok).toBe(false)
    expect(await readdir(racine)).toEqual([])
  })
})

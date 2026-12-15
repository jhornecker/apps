import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DepotReactionsIdeesMemoire, type DepotReactionsIdees } from '@cadre/application'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DepotReactionsIdeesFichiers } from '../src/index.ts'

let racine = ''
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-reactions-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })
const soutiens = (): string => join(racine, 'ideation', 'reactions.json')
const passees = (): string => join(racine, 'parametrage', 'idees-passees.json')
const poser = async (chemin: string, contenu: string): Promise<void> => {
  await mkdir(join(chemin, '..'), { recursive: true })
  await writeFile(chemin, contenu)
}

// Contrat du port : les deux adaptateurs se comportent de la même façon.
const contrat = (nom: string, creer: () => DepotReactionsIdees): void => {
  describe(`contrat DepotReactionsIdees : ${nom}`, () => {
    it('aucune réaction au départ', async () => {
      const d = creer()
      expect(await d.soutiens()).toEqual({ ok: true, valeur: {} })
      expect(await d.passees('c.lefevre')).toEqual({ ok: true, valeur: [] })
    })

    it('le soutien bascule et se compte par idée', async () => {
      const d = creer()
      expect(await d.basculerSoutien('IDE-007' as never, 'c.lefevre')).toEqual({ ok: true, valeur: { votes: 1, aVote: true } })
      expect(await d.basculerSoutien('IDE-007' as never, 'm.pinel')).toEqual({ ok: true, valeur: { votes: 2, aVote: true } })
      expect(await d.basculerSoutien('IDE-007' as never, 'c.lefevre')).toEqual({ ok: true, valeur: { votes: 1, aVote: false } })
      expect(await d.soutiens()).toEqual({ ok: true, valeur: { 'IDE-007': { votes: ['m.pinel'] } } })
    })

    it('« Pas pour moi » est par personne', async () => {
      const d = creer()
      await d.definirPassee('c.lefevre', 'IDE-004' as never, true)
      expect(await d.passees('c.lefevre')).toEqual({ ok: true, valeur: ['IDE-004'] })
      expect(await d.passees('m.pinel')).toEqual({ ok: true, valeur: [] })
      await d.definirPassee('c.lefevre', 'IDE-004' as never, false)
      expect(await d.passees('c.lefevre')).toEqual({ ok: true, valeur: [] })
    })

    it('retirer une idée supprime ses soutiens et le « Pas pour moi » de chacun, sans toucher aux autres idées', async () => {
      const d = creer()
      await d.basculerSoutien('IDE-007' as never, 'c.lefevre')
      await d.basculerSoutien('IDE-008' as never, 'c.lefevre')
      await d.definirPassee('m.pinel', 'IDE-007' as never, true)
      await d.definirPassee('m.pinel', 'IDE-004' as never, true)
      expect(await d.retirerIdee('IDE-007' as never)).toEqual({ ok: true, valeur: undefined })
      expect(await d.soutiens()).toEqual({ ok: true, valeur: { 'IDE-008': { votes: ['c.lefevre'] } } })
      expect(await d.passees('m.pinel')).toEqual({ ok: true, valeur: ['IDE-004'] })
      expect(await d.retirerIdee('IDE-099' as never)).toEqual({ ok: true, valeur: undefined })
    })

    it('ajouterSoutiens rend ceux réellement ajoutés, retirerSoutiens ignore les absents', async () => {
      const d = creer()
      await d.basculerSoutien('IDE-007' as never, 'c.lefevre')
      expect(await d.ajouterSoutiens('IDE-007' as never, ['c.lefevre', 'm.pinel', 'm.pinel', 'a.durand'])).toEqual({ ok: true, valeur: ['m.pinel', 'a.durand'] })
      expect(await d.ajouterSoutiens('IDE-007' as never, ['m.pinel'])).toEqual({ ok: true, valeur: [] })
      expect(await d.soutiens()).toEqual({ ok: true, valeur: { 'IDE-007': { votes: ['c.lefevre', 'm.pinel', 'a.durand'] } } })
      expect(await d.retirerSoutiens('IDE-007' as never, ['m.pinel', 'z.inconnu'])).toEqual({ ok: true, valeur: undefined })
      expect(await d.soutiens()).toEqual({ ok: true, valeur: { 'IDE-007': { votes: ['c.lefevre', 'a.durand'] } } })
      expect(await d.retirerSoutiens('IDE-099' as never, ['a'])).toEqual({ ok: true, valeur: undefined })
      expect(await d.ajouterSoutiens('IDE-007' as never, ['a b'])).toMatchObject({ ok: false })
    })

    it('refuse un identifiant de personne invalide', async () => {
      expect(await creer().basculerSoutien('IDE-007' as never, 'a b')).toMatchObject({ ok: false })
    })
  })
}

contrat('mémoire', () => new DepotReactionsIdeesMemoire())
contrat('fichiers', () => new DepotReactionsIdeesFichiers(racine))

describe('DepotReactionsIdeesFichiers', () => {
  it('écrit ideation/reactions.json et parametrage/idees-passees.json, sans fichier temporaire', async () => {
    const d = new DepotReactionsIdeesFichiers(racine)
    await d.basculerSoutien('IDE-007' as never, 'c.lefevre')
    await d.definirPassee('c.lefevre', 'IDE-004' as never, true)
    expect(JSON.parse(await readFile(soutiens(), 'utf8'))).toEqual({ 'IDE-007': { votes: ['c.lefevre'] } })
    expect(JSON.parse(await readFile(passees(), 'utf8'))).toEqual({ 'c.lefevre': ['IDE-004'] })
    expect(await readdir(join(racine, 'ideation'))).toEqual(['reactions.json'])
  })

  it('deux soutiens simultanés ne s’écrasent pas', async () => {
    const d = new DepotReactionsIdeesFichiers(racine)
    await Promise.all(['a', 'b', 'c', 'd', 'e'].map((p) => d.basculerSoutien('IDE-001' as never, p)))
    const lu = await d.soutiens()
    expect(lu.ok && lu.valeur['IDE-001' as never]?.votes.length).toBe(5)
  })

  it('un fichier invalide donne une erreur neutre et n’est jamais écrasé', async () => {
    await poser(soutiens(), '{ pas du json')
    await poser(passees(), JSON.stringify({ 'c.lefevre': ['INI-004'] }))
    const d = new DepotReactionsIdeesFichiers(racine)
    expect(await d.soutiens()).toEqual({ ok: false, erreur: { code: 'validation', chemin: '', detail: 'reactions_invalide' } })
    expect(await d.basculerSoutien('IDE-007' as never, 'c.lefevre')).toMatchObject({ ok: false })
    expect(await readFile(soutiens(), 'utf8')).toBe('{ pas du json')
    expect(await d.passees('c.lefevre')).toMatchObject({ ok: false })
    expect(await d.definirPassee('c.lefevre', 'IDE-004' as never, true)).toMatchObject({ ok: false })
    expect(await d.ajouterSoutiens('IDE-007' as never, ['c.lefevre'])).toMatchObject({ ok: false })
    expect(await d.retirerSoutiens('IDE-007' as never, ['c.lefevre'])).toMatchObject({ ok: false })
    expect(JSON.parse(await readFile(passees(), 'utf8'))).toEqual({ 'c.lefevre': ['INI-004'] })
  })
})

describe('CorrespondancePersonnesFichiers (LLD noms-personnes)', () => {
  it('écrit seulement quand la valeur change, se relit, fichier absent = vide, fichier invalide jamais écrasé', async () => {
    const { mkdtemp, readFile, writeFile, mkdir, stat } = await import('node:fs/promises')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const { CorrespondancePersonnesFichiers } = await import('../src/index.ts')
    const racine = await mkdtemp(join(tmpdir(), 'cadre-corr-'))
    const c = new CorrespondancePersonnesFichiers(racine)
    expect(await c.idsAnnuaire(['sub-a'])).toEqual({})
    await c.noter('sub-a', 'oid-a')
    const chemin = join(racine, 'parametrage', 'correspondance-personnes.json')
    const avant = (await stat(chemin)).mtimeMs
    await new Promise((r) => setTimeout(r, 15))
    await c.noter('sub-a', 'oid-a')
    expect((await stat(chemin)).mtimeMs).toBe(avant)
    expect(await new CorrespondancePersonnesFichiers(racine).idsAnnuaire(['sub-a', 'sub-b'])).toEqual({ 'sub-a': 'oid-a' })
    await mkdir(join(racine, 'parametrage'), { recursive: true })
    await writeFile(chemin, '{ invalide', 'utf8')
    await expect(c.noter('sub-b', 'oid-b')).rejects.toThrow()
    expect(await readFile(chemin, 'utf8')).toBe('{ invalide')
    expect(await c.idsAnnuaire(['sub-a'])).toEqual({})
  })
})

import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { JournalVisitesMemoire, type JournalVisites } from '@cadre/application'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { JournalVisitesFichiers } from '../src/index.ts'

let racine = ''
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-visites-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })
const fichier = (): string => join(racine, 'parametrage', 'visites.json')
const poser = async (contenu: string): Promise<void> => {
  await mkdir(join(racine, 'parametrage'), { recursive: true })
  await writeFile(fichier(), contenu)
}

// Contrat du port : les deux adaptateurs se comportent de la même façon.
const contrat = (nom: string, creer: () => JournalVisites): void => {
  describe(`contrat JournalVisites : ${nom}`, () => {
    it('personne jamais notée : null', async () => {
      expect(await creer().lire('m.martin')).toEqual({ ok: true, valeur: null })
    })

    it('première visite, même jour, jour suivant', async () => {
      const j = creer()
      expect(await j.noter('m.martin', '2026-12-10')).toEqual({ ok: true, valeur: { precedente: null, courante: '2026-12-10' } })
      expect(await j.noter('m.martin', '2026-12-10')).toEqual({ ok: true, valeur: { precedente: null, courante: '2026-12-10' } })
      expect(await j.noter('m.martin', '2026-12-11')).toEqual({ ok: true, valeur: { precedente: '2026-12-10', courante: '2026-12-11' } })
      expect(await j.lire('m.martin')).toEqual({ ok: true, valeur: { precedente: '2026-12-10', courante: '2026-12-11' } })
    })

    it('chaque personne a ses dates', async () => {
      const j = creer()
      await j.noter('a', '2026-12-10')
      await j.noter('b', '2026-12-11')
      await j.noter('a', '2026-12-12')
      expect(await j.lire('a')).toEqual({ ok: true, valeur: { precedente: '2026-12-10', courante: '2026-12-12' } })
      expect(await j.lire('b')).toEqual({ ok: true, valeur: { precedente: null, courante: '2026-12-11' } })
    })

    it('notes concurrentes sans perte', async () => {
      const j = creer()
      await Promise.all(['a', 'b', 'c', 'd', 'e'].map((u) => j.noter(u, '2026-12-10')))
      for (const u of ['a', 'b', 'c', 'd', 'e']) expect(await j.lire(u)).toEqual({ ok: true, valeur: { precedente: null, courante: '2026-12-10' } })
    })

    it('refuse un identifiant mal formé (jamais un chemin)', async () => {
      expect(await creer().noter('../x', '2026-12-10')).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    })
  })
}

contrat('mémoire', () => new JournalVisitesMemoire())
contrat('fichiers', () => new JournalVisitesFichiers(racine))

describe('JournalVisitesFichiers', () => {
  it('fichier absent : aucune visite, rien n\'est créé à la lecture', async () => {
    expect(await new JournalVisitesFichiers(racine).lire('m.martin')).toEqual({ ok: true, valeur: null })
    await expect(readdir(join(racine, 'parametrage'))).rejects.toThrow()
  })

  it('écrit parametrage/visites.json en JSON, atomiquement (aucun temporaire restant)', async () => {
    await new JournalVisitesFichiers(racine).noter('m.martin', '2026-12-10')
    expect(JSON.parse(await readFile(fichier(), 'utf8'))).toEqual({ 'm.martin': { precedente: null, courante: '2026-12-10' } })
    expect(await readdir(join(racine, 'parametrage'))).toEqual(['visites.json'])
  })

  it('relit le fichier à chaque lecture (autre processus)', async () => {
    const j = new JournalVisitesFichiers(racine)
    await poser('{"m.martin":{"precedente":"2026-12-01","courante":"2026-12-05"}}')
    expect(await j.lire('m.martin')).toEqual({ ok: true, valeur: { precedente: '2026-12-01', courante: '2026-12-05' } })
  })

  it.each(['pas du json', '[]', '{"a":{"courante":"2026-02-30","precedente":null}}', '{"../x":{"courante":"2026-12-05","precedente":null}}'])(
    'fichier invalide (%s) : lecture et écriture en erreur, fichier jamais écrasé', async (contenu) => {
      await poser(contenu)
      const j = new JournalVisitesFichiers(racine)
      const lu = await j.lire('m.martin')
      expect(lu).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'visites_invalide' } })
      expect(await j.noter('m.martin', '2026-12-10')).toMatchObject({ ok: false })
      expect(await readFile(fichier(), 'utf8')).toBe(contenu)
    })
})

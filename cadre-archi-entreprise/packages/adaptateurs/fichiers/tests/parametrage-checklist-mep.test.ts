import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MODELE_CADRE } from '@cadre/domaine'
import { ParametrageChecklistMepMemoire, type ParametrageChecklistMep } from '@cadre/application'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ParametrageChecklistMepFichiers } from '../src/index.ts'

let racine = ''
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-checklist-mep-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })
const fichier = (): string => join(racine, 'parametrage', 'checklist-mep.yaml')
const poser = async (contenu: string): Promise<void> => {
  await mkdir(join(racine, 'parametrage'), { recursive: true })
  await writeFile(fichier(), contenu)
}
const modele2 = { version: 2, points: [{ id: 'gel', rubrique: 'contenu' as const, libelle: 'Gel du périmètre', remplissage: { par: 'manuel' as const, qui: 'porteur' as const }, actif: true }] }

// Contrat du port : les deux adaptateurs se comportent de la même façon.
const contrat = (nom: string, creer: () => ParametrageChecklistMep): void => {
  describe(`contrat ParametrageChecklistMep : ${nom}`, () => {
    it('défaut : le modèle Cadre', async () => {
      expect(await creer().lire()).toEqual({ modele: MODELE_CADRE, erreur: null, source: 'defaut' })
    })
    it('écrit puis relit', async () => {
      const p = creer()
      expect(await p.ecrire(modele2)).toEqual({ ok: true, valeur: modele2 })
      expect(await p.lire()).toEqual({ modele: modele2, erreur: null, source: 'fichier' })
    })
    it('refuse un modèle qui viole les règles (ids en double) ou le schéma', async () => {
      const p = creer()
      const doublon = { ...modele2, points: [...modele2.points, ...modele2.points] }
      expect(await p.ecrire(doublon)).toMatchObject({ ok: false, erreur: { detail: 'id_en_double' } })
      expect(await p.ecrire({ ...modele2, version: 0 })).toMatchObject({ ok: false })
      expect((await p.lire()).source).toBe('defaut')
    })
  })
}

contrat('mémoire', () => new ParametrageChecklistMepMemoire())
contrat('fichiers', () => new ParametrageChecklistMepFichiers(racine))

describe('ParametrageChecklistMepFichiers', () => {
  it('écrit en snake_case, atomiquement, sans fichier temporaire', async () => {
    const p = new ParametrageChecklistMepFichiers(racine)
    await p.ecrire(MODELE_CADRE)
    const texte = await readFile(fichier(), 'utf8')
    expect(texte).toContain('version: 1')
    expect(texte).toContain('par: cadre')
    expect(await readdir(join(racine, 'parametrage'))).toEqual(['checklist-mep.yaml'])
    expect(await new ParametrageChecklistMepFichiers(racine).lire()).toEqual({ modele: MODELE_CADRE, erreur: null, source: 'fichier' })
  })
  it('fichier invalide : dernier valide servi, erreur neutre, jamais écrasé', async () => {
    const p = new ParametrageChecklistMepFichiers(racine)
    await p.ecrire(modele2)
    await poser('version: 0\npoints: []\n')
    const etat = await p.lire()
    expect(etat.modele).toEqual(modele2)
    expect(etat.erreur).not.toBeNull()
    expect(etat.erreur).not.toContain('Gel du périmètre')
    expect(await p.ecrire(MODELE_CADRE)).toMatchObject({ ok: false, erreur: { detail: 'yaml_invalide' } })
    expect(await readFile(fichier(), 'utf8')).toBe('version: 0\npoints: []\n')
  })
  it('sans dernier valide : le modèle Cadre ; YAML cassé : code avec la ligne', async () => {
    await poser('version: [\n')
    const etat = await new ParametrageChecklistMepFichiers(racine).lire()
    expect(etat).toMatchObject({ modele: MODELE_CADRE, source: 'defaut' })
    expect(etat.erreur).toMatch(/^yaml_invalide/)
  })
  it('un fichier qui viole une règle (point Cadre sans préfixe) est invalide', async () => {
    await poser('version: 1\npoints:\n  - id: nc\n    rubrique: pret\n    libelle: NC\n    remplissage:\n      par: cadre\n      source: aucune_nc_ouverte\n')
    expect((await new ParametrageChecklistMepFichiers(racine).lire()).erreur).toContain('id_cadre_attendu')
  })
  it('fichier trop gros : refusé sans être lu', async () => {
    await poser(`version: 1\npoints: []\n# ${'x'.repeat(70_000)}\n`)
    expect((await new ParametrageChecklistMepFichiers(racine).lire()).erreur).toBe('fichier_trop_gros')
  })
  it('vider oublie le dernier valide', async () => {
    const p = new ParametrageChecklistMepFichiers(racine)
    await p.ecrire(modele2)
    await poser('version: 0\n')
    p.vider()
    expect((await p.lire()).modele).toEqual(MODELE_CADRE)
  })
})

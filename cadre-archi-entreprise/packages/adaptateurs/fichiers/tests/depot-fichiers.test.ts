import { mkdtemp, readFile, readdir, rm, symlink, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { contratDepotObjets, enjeu, gap } from '@cadre/application/contrats'
import { Objet, type ObjetId } from '@cadre/domaine'
import { EXEMPLES } from '../../../domaine/tests/fixtures/exemples.ts'
import { DepotFichiers, analyser, serialiser } from '../src/index.ts'

const racines: string[] = []
const nouvelleRacine = async () => {
  const r = await mkdtemp(join(tmpdir(), 'cadre-'))
  racines.push(r)
  return r
}
afterEach(async () => {
  await Promise.all(racines.splice(0).map((r) => rm(r, { recursive: true, force: true })))
})

contratDepotObjets('fichiers', async () => {
  const racine = await nouvelleRacine()
  const horloge = new HorlogeFixe()
  return { depot: new DepotFichiers(racine, horloge), horloge }
})

describe('format', () => {
  it.each(Object.entries(EXEMPLES))('aller-retour sans perte : %s', (_nom, exemple) => {
    const objet = Objet.parse(exemple)
    const relu = analyser(serialiser(objet))
    expect(relu).toEqual({ ok: true, valeur: objet })
    expect(serialiser(Objet.parse(relu.ok ? relu.valeur : null))).toBe(serialiser(objet))
  })

  it('écrit des clés snake_case dans l\'ordre du schéma, dates en texte', () => {
    const texte = serialiser(Objet.parse(EXEMPLES.adr))
    expect(texte).toContain('cree_le: 2026-11-20')
    expect(texte).toContain('requis_avant: REV-2026-12')
    expect(texte).not.toMatch(/creeLe|requisAvant/)
    const cles = [...texte.matchAll(/^([a-z_]+):/gm)].map((m) => m[1])
    expect(cles.indexOf('titre')).toBeLessThan(cles.indexOf('cree_le'))
    expect(serialiser(Objet.parse(EXEMPLES.adr))).toBe(texte)
  })

  it('sépare l\'en-tête et le corps, même vide', () => {
    const o = Objet.parse({ ...EXEMPLES.enjeu, corps: '' })
    const t = serialiser(o)
    expect(t.endsWith('---\n')).toBe(true)
    expect(analyser(t)).toEqual({ ok: true, valeur: o })
  })

  it('rejette un en-tête absent, non fermé ou hors schéma', () => {
    expect(analyser('pas de front matter').ok).toBe(false)
    expect(analyser('---\nid: ENJ-02\n').ok).toBe(false)
    expect(analyser('---\nid: ENJ-02\ntype: enjeu\n---\n').ok).toBe(false)
  })
})

describe('disque', () => {
  it('range chaque type dans son dossier, un fichier par ID', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    await depot.ecrire(gap(), 'a.durand')
    await depot.ecrire(enjeu(), 'a.durand')
    expect(await readdir(join(racine, 'gaps'))).toEqual(['G-03.md'])
    expect(await readdir(join(racine, 'enjeux'))).toEqual(['ENJ-02.md'])
  })

  it('écriture atomique : un rename en échec laisse l\'ancien fichier et aucun temporaire', async () => {
    const racine = await nouvelleRacine()
    const sain = new DepotFichiers(racine, new HorlogeFixe())
    await sain.ecrire(gap('Ancien'), 'a.durand')
    const casse = new DepotFichiers(racine, new HorlogeFixe(), {
      rename: async () => {
        throw new Error('panne')
      },
    })
    await expect(casse.ecrire(gap('Nouveau'), 'a.durand')).rejects.toThrow('panne')
    expect(await readFile(join(racine, 'gaps', 'G-03.md'), 'utf8')).toContain('Ancien')
    expect((await readdir(join(racine, 'gaps'))).filter((n) => n.endsWith('.tmp'))).toEqual([])
  })

  it('refuse les IDs hostiles', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    for (const id of ['../secret', 'G-03/../../x', '/etc/passwd', 'INI-1']) {
      const r = await depot.lire(id as ObjetId)
      expect(r).toEqual({ ok: false, erreur: { code: 'chemin_hors_racine', id } })
    }
  })

  it('refuse un lien symbolique', async () => {
    const racine = await nouvelleRacine()
    await mkdir(join(racine, 'gaps'))
    const cible = join(racine, 'ailleurs.md')
    await writeFile(cible, serialiser(gap()))
    await symlink(cible, join(racine, 'gaps', 'G-03.md'))
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    expect(await depot.lire(gap().id)).toEqual({ ok: false, erreur: { code: 'chemin_hors_racine', id: 'G-03' } })
  })

  it('n\'archive jamais le contenu d\'un lien symbolique, à l\'écriture comme à la suppression', async () => {
    const racine = await nouvelleRacine()
    await mkdir(join(racine, 'gaps'))
    const secret = join(racine, 'secret.txt')
    await writeFile(secret, 'contenu hors référentiel')
    await symlink(secret, join(racine, 'gaps', 'G-03.md'))
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    expect(await depot.supprimer(gap().id, 'a.durand')).toEqual({ ok: false, erreur: { code: 'chemin_hors_racine', id: 'G-03' } })
    await depot.ecrire(gap(), 'a.durand')
    expect(await readFile(secret, 'utf8')).toBe('contenu hors référentiel')
    await expect(readdir(join(racine, '_historique', 'G-03'))).rejects.toThrow()
  })

  it('ignore un fichier invalide dans lister et le signale dans les anomalies', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    await depot.ecrire(gap(), 'a.durand')
    await writeFile(join(racine, 'gaps', 'G-04.md'), '---\nid: G-04\n---\n')
    expect((await depot.lister('gap')).map((o) => o.id)).toEqual(['G-03'])
    const { anomalies } = await depot.listerAvecAnomalies('gap')
    expect(anomalies).toHaveLength(1)
    expect(anomalies[0]).toMatchObject({ id: 'G-04' })
    const lu = await depot.lire('G-04' as ObjetId)
    expect(lu.ok).toBe(false)
  })

  it('nomme l\'historique <date>-<auteur>.md avec un auteur assaini', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe('2026-11-29T10:00:00.000Z'))
    await depot.ecrire(gap('A'), 'a.durand')
    await depot.ecrire(gap('B'), '../évil/x')
    expect(await readdir(join(racine, '_historique', 'G-03'))).toEqual(['2026-11-29T10-00-00.000Z-..__vil_x.md'])
  })

  it('range l\'objet supprimé dans _corbeille', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    await depot.ecrire(gap(), 'a.durand')
    await depot.supprimer(gap().id, 'a.durand')
    expect(await readdir(join(racine, '_corbeille', 'gaps'))).toEqual(['G-03.md'])
    expect(await readdir(join(racine, 'gaps'))).toEqual([])
  })
})

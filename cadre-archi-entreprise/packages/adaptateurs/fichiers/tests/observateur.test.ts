import { mkdtemp, mkdir, rm, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe, IndexMemoire } from '@cadre/application'
import { gap } from '@cadre/application/contrats'
import { DepotFichiers, ObservateurFichiers, serialiser, type AnomalieFichier } from '../src/index.ts'

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})

const monde = async (avant?: (racine: string, depot: DepotFichiers) => Promise<void>) => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-obs-'))
  const depot = new DepotFichiers(racine, new HorlogeFixe())
  const index = new IndexMemoire()
  const signalees: AnomalieFichier[] = []
  await avant?.(racine, depot)
  const obs = new ObservateurFichiers({ racine, depot, index, surAnomalie: (a) => signalees.push(a), stabiliteMs: 50 })
  await obs.demarrer()
  nettoyages.push(async () => {
    await obs.arreter()
    await rm(racine, { recursive: true, force: true })
  })
  return { racine, depot, index, obs, signalees }
}

const attendreQue = async (condition: () => Promise<boolean>, delaiMs = 2000): Promise<number> => {
  const debut = performance.now()
  while (performance.now() - debut < delaiMs) {
    if (await condition()) return performance.now() - debut
    await new Promise((r) => setTimeout(r, 20))
  }
  throw new Error('délai dépassé')
}

describe('ObservateurFichiers', () => {
  it('indexe création, modification et suppression en moins de 2 s', async () => {
    const { racine, index } = await monde()
    await mkdir(join(racine, 'gaps'), { recursive: true })
    const fichier = join(racine, 'gaps', 'G-03.md')
    await writeFile(fichier, serialiser(gap('Créé à la main')))
    const t = await attendreQue(async () => (await index.lister('gap'))[0]?.titre === 'Créé à la main')
    expect(t).toBeLessThan(2000)
    await writeFile(fichier, serialiser(gap('Modifié')))
    await attendreQue(async () => (await index.lister('gap'))[0]?.titre === 'Modifié')
    await unlink(fichier)
    await attendreQue(async () => (await index.lister('gap')).length === 0)
  })

  it('marque la modification dans l\'historique comme hors application', async () => {
    const { racine, depot, index } = await monde(async (_r, d) => {
      await d.ecrire(gap('Outil'), 'a.durand')
    })
    await writeFile(join(racine, 'gaps', 'G-03.md'), serialiser(gap('Main')))
    await attendreQue(async () => (await index.lister('gap'))[0]?.titre === 'Main')
    const versions = await depot.versions(gap().id)
    expect(versions.map((v) => v.horsApplication)).toEqual([false, true])
  })

  it('ne prend pas une écriture de l\'outil pour une modification externe', async () => {
    const { depot, index, obs } = await monde()
    await depot.ecrire(gap('Outil 1'), 'a.durand')
    await depot.ecrire(gap('Outil 2'), 'a.durand')
    await attendreQue(async () => (await index.lister('gap'))[0]?.titre === 'Outil 2')
    await obs.attendre()
    expect((await depot.versions(gap().id)).filter((v) => v.horsApplication)).toEqual([])
  })

  it('signale un fichier invalide sans bloquer, puis l\'efface une fois corrigé', async () => {
    const { racine, index, obs, signalees } = await monde()
    await mkdir(join(racine, 'gaps'), { recursive: true })
    await writeFile(join(racine, 'gaps', 'G-04.md'), '---\nid: G-04\n---\n')
    await attendreQue(async () => signalees.length === 1)
    expect(obs.anomalies()).toHaveLength(1)
    expect(signalees[0]).toMatchObject({ id: 'G-04' })
    // L'observateur continue : un fichier valide créé ensuite est indexé.
    await writeFile(join(racine, 'gaps', 'G-03.md'), serialiser(gap()))
    await attendreQue(async () => (await index.lister('gap')).length === 1)
    await writeFile(join(racine, 'gaps', 'G-04.md'), serialiser({ ...gap(), id: 'G-04' } as never))
    await attendreQue(async () => obs.anomalies().length === 0)
    expect(await index.lister('gap')).toHaveLength(2)
  })

  it('ignore les fichiers qui ne sont pas des objets', async () => {
    const { racine, index, obs } = await monde()
    await mkdir(join(racine, 'gaps'), { recursive: true })
    await writeFile(join(racine, 'gaps', 'notes.md'), 'texte libre')
    await writeFile(join(racine, 'gaps', '.G-03.tmp'), 'x')
    await new Promise((r) => setTimeout(r, 300))
    await obs.attendre()
    expect(obs.anomalies()).toEqual([])
    expect(await index.lister('gap')).toEqual([])
  })

  it('prend en compte, au démarrage, les modifications faites application arrêtée', async () => {
    const { depot, index } = await monde(async (racine, d) => {
      await d.ecrire(gap('Outil'), 'a.durand')
      await writeFile(join(racine, 'gaps', 'G-03.md'), serialiser(gap('Pendant l\'arrêt')))
    })
    await attendreQue(async () => (await index.lister('gap'))[0]?.titre === 'Pendant l\'arrêt')
    expect((await depot.versions(gap().id)).map((v) => v.horsApplication)).toEqual([false, true])
  })
})

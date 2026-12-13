import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ParametrageEnjeuxFichiers, ParametrageIdeesFichiers, ParametragePerimetresFichiers, ParametragePortefeuillesFichiers } from '../src/index.ts'

const racines: string[] = []
const nouvelleRacine = async (): Promise<string> => {
  const r = await mkdtemp(join(tmpdir(), 'cadre-vider-'))
  racines.push(r)
  await mkdir(join(r, 'parametrage'), { recursive: true })
  return r
}
afterEach(async () => {
  await Promise.all(racines.splice(0).map((r) => rm(r, { recursive: true, force: true })))
})

/** Après un chargement, un fichier invalide ne doit plus faire servir le « dernier valide » de l'ancien référentiel. */
describe('CacheReferentiel.vider() des adaptateurs de paramétrage', () => {
  it('enjeux : le dernier valide est oublié', async () => {
    const racine = await nouvelleRacine()
    const a = new ParametrageEnjeuxFichiers(racine)
    await writeFile(join(racine, 'parametrage/enjeux.yaml'), 'max_strategiques: 3\n')
    expect((await a.lire()).parametrage.maxStrategiques).toBe(3)
    await writeFile(join(racine, 'parametrage/enjeux.yaml'), 'max_strategiques: oups\n')
    const avant = await a.lire()
    expect(avant.erreur).not.toBeNull()
    expect(avant.parametrage.maxStrategiques).toBe(3)
    a.vider()
    const apres = await a.lire()
    expect(apres.erreur).not.toBeNull()
    expect(apres.source).toBe('defaut')
    expect(apres.parametrage.maxStrategiques).not.toBe(3)
  })

  it('idées : le dernier valide est oublié', async () => {
    const racine = await nouvelleRacine()
    const a = new ParametrageIdeesFichiers(racine)
    await writeFile(join(racine, 'parametrage/ideation.yaml'), 'duree_vie_jours: 30\n')
    const valide = await a.lire()
    expect(valide.source).toBe('fichier')
    await writeFile(join(racine, 'parametrage/ideation.yaml'), ': : invalide\n  - [')
    expect((await a.lire()).source).toBe('fichier')
    a.vider()
    expect((await a.lire()).source).toBe('defaut')
  })

  it('périmètres : le dernier valide est oublié', async () => {
    const racine = await nouvelleRacine()
    const a = new ParametragePerimetresFichiers(racine)
    await writeFile(join(racine, 'parametrage/perimetres.yaml'), 'utilisateurs:\n  - id: m.martin\n    portefeuilles: [digital]\n    directions: []\n')
    expect((await a.lire()).source).toBe('fichier')
    await writeFile(join(racine, 'parametrage/perimetres.yaml'), ': : invalide\n  - [')
    expect((await a.lire()).source).toBe('fichier')
    a.vider()
    expect((await a.lire()).source).toBe('defaut')
  })

  it('portefeuilles : cache et dernier valide oubliés, la surveillance repart sur le nouveau dossier', async () => {
    const racine = await nouvelleRacine()
    await writeFile(join(racine, 'parametrage/portefeuilles.yaml'), 'portefeuilles:\n  - code: ancien\n    libelle: Ancien\n')
    const a = new ParametragePortefeuillesFichiers(racine, { stabiliteMs: 20 })
    await a.demarrer()
    try {
      expect((await a.lire()).parametrage.portefeuilles.map((p) => p.code)).toEqual(['ancien'])
      // Le dossier est remplacé (comme par l'échange) : nouveau contenu, puis `vider`.
      await rm(join(racine, 'parametrage'), { recursive: true })
      await mkdir(join(racine, 'parametrage'))
      await writeFile(join(racine, 'parametrage/portefeuilles.yaml'), 'portefeuilles:\n  - code: nouveau\n    libelle: Nouveau\n')
      a.vider()
      expect((await a.lire()).parametrage.portefeuilles.map((p) => p.code)).toEqual(['nouveau'])
      // Un fichier devenu invalide ne ressert pas l'ancien « dernier valide ».
      await new Promise((resolu) => setTimeout(resolu, 300))
      await writeFile(join(racine, 'parametrage/portefeuilles.yaml'), 'portefeuilles: [')
      await new Promise((resolu) => setTimeout(resolu, 500))
      const etat = await a.lire()
      expect(etat.erreur).not.toBeNull()
      expect(etat.parametrage.portefeuilles.map((p) => p.code)).toEqual(['nouveau'])
    } finally {
      await a.arreter()
    }
  })
})

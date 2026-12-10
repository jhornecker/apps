import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { ETAPES_MIGRATION, ParametrageEnjeuxFichiers, migrer } from '../src/index.ts'
import { analyser, serialiser } from '../src/format.ts'

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})
const racineTemp = async (): Promise<string> => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-enjeux-'))
  nettoyages.push(() => rm(racine, { recursive: true, force: true }))
  return racine
}
const ENJEU = (id: string, extra: string) => `---
id: ${id}
type: enjeu
statut: valide
origine: sdsi
titre: Enjeu ${id}
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
${extra}---
Corps
`
const SEULEMENT = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'enjeux_okr') }

describe('migration : étape enjeux_okr', () => {
  const preparer = async () => {
    const racine = await racineTemp()
    await mkdir(join(racine, 'enjeux'), { recursive: true })
    await writeFile(join(racine, 'enjeux', 'ENJ-01.md'), ENJEU('ENJ-01', 'indicateur: Taux de conformité\nhorizon: 2027\n'))
    await writeFile(join(racine, 'enjeux', 'ENJ-02.md'), ENJEU('ENJ-02', 'indicateur: null\n'))
    return racine
  }

  it('à blanc : journalise sans rien écrire', async () => {
    const racine = await preparer()
    const avant = await readFile(join(racine, 'enjeux', 'ENJ-01.md'), 'utf8')
    const r = await migrer(racine, new HorlogeFixe('2026-12-09T10:00:00.000Z'), { ...SEULEMENT, aBlanc: true })
    expect(r.entrees.map((e) => `${e.id}:${e.action}:${e.detail}`)).toEqual([
      'ENJ-01:modifie:niveau:operationnel indicateur>resultat_cle:KR-1', 'ENJ-01:a_saisir:cible', 'ENJ-02:modifie:niveau:operationnel',
    ])
    expect(await readFile(join(racine, 'enjeux', 'ENJ-01.md'), 'utf8')).toBe(avant)
  })

  it('convertit l’indicateur en résultat clé à fixer, sans chiffre inventé, et reste idempotente', async () => {
    const racine = await preparer()
    await migrer(racine, new HorlogeFixe('2026-12-09T10:00:00.000Z'), SEULEMENT)
    const lu = analyser(await readFile(join(racine, 'enjeux', 'ENJ-01.md'), 'utf8'))
    expect(lu.ok && lu.valeur.type === 'enjeu' && lu.valeur.niveau).toBe('operationnel')
    if (!lu.ok || lu.valeur.type !== 'enjeu') throw new Error('attendu')
    expect(lu.valeur.indicateur).toBeNull()
    expect(lu.valeur.resultatsCles).toMatchObject([{ id: 'KR-1', libelle: 'Taux de conformité', mode: 'saisi', depart: null, actuel: null, cible: null }])
    expect(lu.valeur.liens).toEqual([])
    const seconde = await migrer(racine, new HorlogeFixe('2026-12-09T10:05:00.000Z'), SEULEMENT)
    expect(seconde.entrees.every((e) => e.action === 'ignore')).toBe(true)
  })
})

describe('migration enjeux_okr : cas limites', () => {
  it('ne réutilise pas un ID de résultat clé déjà présent, signale un libellé tronqué, et l’annonce pareil à blanc', async () => {
    const racine = await racineTemp()
    await mkdir(join(racine, 'enjeux'), { recursive: true })
    const long = 'Indicateur '.repeat(15).trim()
    const kr = 'resultats_cles:\n  - id: KR-1\n    libelle: Existant\n    mode: saisi\n    cible: 3\n'
    await writeFile(join(racine, 'enjeux', 'ENJ-04.md'), ENJEU('ENJ-04', `indicateur: ${long}\n${kr}`))
    const blanc = await migrer(racine, new HorlogeFixe('2026-12-09T10:00:00.000Z'), { ...SEULEMENT, aBlanc: true })
    const reel = await migrer(racine, new HorlogeFixe('2026-12-09T10:00:00.000Z'), SEULEMENT)
    expect(reel.entrees).toEqual(blanc.entrees)
    expect(reel.entrees.map((e) => `${e.action}:${e.detail}`)).toEqual(['modifie:niveau:operationnel indicateur>resultat_cle:KR-2', 'a_saisir:cible', 'a_saisir:libelle'])
    const lu = analyser(await readFile(join(racine, 'enjeux', 'ENJ-04.md'), 'utf8'))
    if (!lu.ok || lu.valeur.type !== 'enjeu') throw new Error('attendu')
    expect(lu.valeur.resultatsCles.map((r) => [r.id, r.cible, r.actuel, r.depart])).toEqual([['KR-1', 3, null, null], ['KR-2', null, null, null]])
    expect(lu.valeur.resultatsCles[1]?.libelle.length).toBeLessThanOrEqual(120)
  })

  it('refuse à blanc comme en réel un enjeu qui dépasserait cinq résultats clés, sans rien écrire', async () => {
    const racine = await racineTemp()
    await mkdir(join(racine, 'enjeux'), { recursive: true })
    const krs = 'resultats_cles:\n' + [1, 2, 3, 4, 5].map((i) => `  - id: KR-${i}\n    libelle: R${i}\n    mode: saisi\n    cible: 3\n`).join('')
    const chemin = join(racine, 'enjeux', 'ENJ-06.md')
    await writeFile(chemin, ENJEU('ENJ-06', `indicateur: Taux\n${krs}`))
    const avant = await readFile(chemin, 'utf8')
    const blanc = await migrer(racine, new HorlogeFixe('2026-12-09T10:00:00.000Z'), { ...SEULEMENT, aBlanc: true })
    expect(blanc.entrees.map((e) => `${e.action}:${e.detail}`)).toEqual(['erreur:schema_invalide'])
    const reel = await migrer(racine, new HorlogeFixe('2026-12-09T10:00:00.000Z'), SEULEMENT)
    expect(reel.entrees).toEqual(blanc.entrees)
    expect(await readFile(chemin, 'utf8')).toBe(avant)
  })
})

describe('sérialisation OKR', () => {
  it('omet echeance nulle du gap et resultats_cles vide de l’enjeu', () => {
    const lu = analyser(ENJEU('ENJ-03', ''))
    if (!lu.ok) throw new Error('attendu')
    expect(serialiser(lu.valeur)).not.toContain('resultats_cles')
  })
})

describe('paramétrage des enjeux', () => {
  const ecrire = async (contenu: string | null) => {
    const racine = await racineTemp()
    await mkdir(join(racine, 'parametrage'), { recursive: true })
    if (contenu !== null) await writeFile(join(racine, 'parametrage', 'enjeux.yaml'), contenu)
    return new ParametrageEnjeuxFichiers(racine)
  }

  it('défaut sans fichier (4)', async () => {
    expect(await (await ecrire(null)).lire()).toEqual({ parametrage: { maxStrategiques: 4 }, erreur: null, source: 'defaut' })
  })

  it('lit max_strategiques', async () => {
    expect((await (await ecrire('max_strategiques: 3\n')).lire()).parametrage.maxStrategiques).toBe(3)
  })

  it('refuse une valeur hors bornes et garde le défaut avec l’erreur', async () => {
    const etat = await (await ecrire('max_strategiques: 12\n')).lire()
    expect(etat.parametrage.maxStrategiques).toBe(4)
    expect(etat.erreur).not.toBeNull()
  })

  it('garde le dernier paramétrage valide quand le fichier devient invalide', async () => {
    const racine = await racineTemp()
    await mkdir(join(racine, 'parametrage'), { recursive: true })
    const chemin = join(racine, 'parametrage', 'enjeux.yaml')
    await writeFile(chemin, 'max_strategiques: 2\n')
    const lecteur = new ParametrageEnjeuxFichiers(racine)
    expect((await lecteur.lire()).parametrage.maxStrategiques).toBe(2)
    await writeFile(chemin, 'max_strategiques: [\n')
    const etat = await lecteur.lire()
    expect(etat.parametrage.maxStrategiques).toBe(2)
    expect(etat.erreur).toMatch(/^yaml_invalide/)
  })
})

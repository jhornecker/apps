import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { IndexSqlite } from '@cadre/adaptateur-sqlite'
import { HorlogeFixe } from '@cadre/application'
import { afterEach, describe, expect, it } from 'vitest'
import { afficherRapport, executerMigration, lireArguments } from '../src/migrer.ts'

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})

const INI = `---
id: INI-001
type: initiative
statut: brouillon
categorie: evolution
titre: Portail
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
roadmaps: [technique]
---
Texte
`
const monde = async () => {
  const dossier = await mkdtemp(join(tmpdir(), 'cadre-migrer-'))
  nettoyages.push(() => rm(dossier, { recursive: true, force: true }))
  await mkdir(join(dossier, 'ref', 'initiatives'), { recursive: true })
  await writeFile(join(dossier, 'ref', 'initiatives', 'INI-001.md'), INI)
  const info: string[] = []
  const erreur: string[] = []
  return { dossier, ref: join(dossier, 'ref'), index: join(dossier, 'index', 'index.db'), info, erreur, sortie: { info: (l: string) => info.push(l), erreur: (l: string) => erreur.push(l) } }
}
const horloge = () => new HorlogeFixe('2026-11-30T10:00:00.000Z')

describe('lireArguments', () => {
  it('répertoire, --a-blanc, --index ; refuse le reste', () => {
    expect(lireArguments(['/ref', '--a-blanc', '--index', '/i.db'], {})).toEqual({ racine: '/ref', aBlanc: true, index: '/i.db' })
    expect(lireArguments(['/ref'], { CADRE_INDEX: '/env.db' })).toEqual({ racine: '/ref', aBlanc: false, index: '/env.db' })
    expect(lireArguments([], { CADRE_REFERENTIEL: '/env-ref' })).toMatchObject({ racine: '/env-ref' })
    expect(lireArguments([], {})).toEqual({ erreur: 'racine_manquante' })
    expect(lireArguments(['/ref', '--force'], {})).toEqual({ erreur: 'option_inconnue' })
    expect(lireArguments(['/a', '/b'], {})).toEqual({ erreur: 'argument_en_trop' })
    expect(lireArguments(['/ref', '--index'], {})).toEqual({ erreur: 'index_manquant' })
  })
  it('un chemin relatif part du répertoire de lancement de pnpm (INIT_CWD)', () => {
    expect(lireArguments(['ref', '--index', 'i.db'], { INIT_CWD: '/projet' })).toEqual({ racine: '/projet/ref', aBlanc: false, index: '/projet/i.db' })
  })
})

describe('executerMigration', () => {
  it('migre, reconstruit l\'index (initiative lue avec son origine) et affiche le rapport', async () => {
    const m = await monde()
    const code = await executerMigration([m.ref, '--index', m.index], horloge(), m.sortie)
    expect(code).toBe(0)
    expect(m.info.join('\n')).toContain('initiatives · INI-001 · modifié : roadmaps_vers_origine:technique')
    expect(m.info.join('\n')).toContain('initiatives · INI-001 · à saisir : portefeuille')
    expect(m.info.join('\n')).toContain('Résumé : 1 modifié(s)')
    expect(m.info.join('\n')).toContain('Index reconstruit : 1 objets')
    expect(m.info.join('\n')).toContain('Journal :')
    const index = new IndexSqlite({ base: m.index })
    nettoyages.push(async () => index.fermer())
    expect(await index.lire('INI-001' as never)).toMatchObject({ origine: 'technique', portefeuille: null })
  })

  it('à blanc : liste les changements, n\'écrit rien (pas d\'index, pas de journal)', async () => {
    const m = await monde()
    const avant = await readFile(join(m.ref, 'initiatives', 'INI-001.md'), 'utf8')
    expect(await executerMigration([m.ref, '--a-blanc', '--index', m.index], horloge(), m.sortie)).toBe(0)
    expect(m.info[0]).toContain('à blanc')
    expect(m.info.join('\n')).toContain('modifié')
    expect(m.info.join('\n')).not.toContain('Journal :')
    expect(m.info.join('\n')).not.toContain('Index reconstruit')
    expect(await readFile(join(m.ref, 'initiatives', 'INI-001.md'), 'utf8')).toBe(avant)
    await expect(readFile(m.index)).rejects.toThrow()
  })

  it('relancée, ne change rien : tout est ignoré', async () => {
    const m = await monde()
    await executerMigration([m.ref], horloge(), m.sortie)
    m.info.length = 0
    expect(await executerMigration([m.ref], horloge(), m.sortie)).toBe(0)
    expect(m.info.join('\n')).toContain('Résumé : 0 modifié(s), 0 renommé(s), 2 ignoré(s)')
  })

  it('refuse un répertoire absent ou un usage invalide (code 1, message, rien écrit)', async () => {
    const m = await monde()
    expect(await executerMigration([join(m.dossier, 'absent')], horloge(), m.sortie)).toBe(1)
    expect(m.erreur[0]).toContain('racine_invalide')
    expect(await executerMigration([join(m.ref, 'initiatives', 'INI-001.md')], horloge(), m.sortie)).toBe(1)
    expect(await executerMigration([], horloge(), m.sortie)).toBe(1)
    expect(await executerMigration([m.ref, '--bidule'], horloge(), m.sortie)).toBe(1)
    expect(m.erreur.at(-1)).toContain('Usage')
  })

  it('la sortie ne contient ni le contenu des objets ni de variable d\'environnement', async () => {
    const m = await monde()
    await executerMigration([m.ref], horloge(), m.sortie, { CADRE_SECRET: 'sk-secret' })
    expect(m.info.join('\n')).not.toMatch(/Texte|sk-secret/)
    const lignes: string[] = []
    afficherRapport({ version: 1, date: 'x', aBlanc: false, entrees: [], resume: { modifie: 0, renomme: 0, ignore: 0, erreur: 0, a_saisir: 0 }, fichierJournal: null }, { info: (l) => lignes.push(l), erreur: () => undefined }, null)
    expect(lignes).toHaveLength(2)
  })
})

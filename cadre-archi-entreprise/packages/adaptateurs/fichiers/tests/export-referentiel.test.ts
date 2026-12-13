import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CATEGORIES_EXPORT, DOSSIER_EXPORT_PAR_TYPE, Manifeste, VERSION_MODELE } from '@cadre/domaine'
import { strFromU8, unzipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { DOSSIER_PAR_TYPE, ETAPES_MIGRATION, ExportReferentielFichiers } from '../src/index.ts'

let racine = ''
beforeEach(async () => {
  racine = await mkdtemp(join(tmpdir(), 'cadre-export-'))
})
afterEach(async () => rm(racine, { recursive: true, force: true }))

const ecrire = async (chemin: string, contenu: string | Uint8Array): Promise<void> => {
  await mkdir(join(racine, chemin, '..'), { recursive: true })
  await writeFile(join(racine, chemin), contenu)
}
const META = { genereLe: '2026-12-01T09:30:00.000Z', generePar: 'ana.b' }
const exporter = async (e = new ExportReferentielFichiers(racine)) => {
  const i = await e.instantane()
  if (!i.ok) throw new Error('instantané attendu')
  const a = await e.archiver(i.valeur, META)
  return { i: i.valeur, a, zip: unzipSync(a.contenu) }
}

const peupler = async (): Promise<void> => {
  await ecrire('initiatives/INI-001.md', '---\nid: INI-001\ntitre: Une initiative\n---\nCorps\n')
  await ecrire('decisions/DEC-001.md', '---\nid: DEC-001\n---\n')
  await ecrire('cliches/CLI-2026-01.md', '---\nid: CLI-2026-01\n---\n')
  await ecrire('_historique/INI-001/2026-11-29T10-00-00.000Z-ana_b.md', 'ancienne version')
  await ecrire('_corbeille/gaps/G-01.md', 'supprimé')
  await ecrire('documents/INI-001/0a0b0c0d-0000-4000-8000-000000000000.pdf', new Uint8Array([37, 80, 68, 70, 0, 255]))
  await ecrire('parametrage/portefeuilles.yaml', 'portefeuilles: []\n')
}

describe('ExportReferentielFichiers (L4-E06-F01)', () => {
  it('même table de dossiers que le dépôt de fichiers', () => {
    expect(DOSSIER_EXPORT_PAR_TYPE).toEqual(DOSSIER_PAR_TYPE)
    expect(CATEGORIES_EXPORT).toHaveLength(14)
  })

  it('archive tout le référentiel sous une racine unique, relisible : markdown, yaml, binaires intacts', async () => {
    await peupler()
    const { zip, a } = await exporter()
    const racineZip = 'cadre-export-2026-12-01/'
    expect(Object.keys(zip).every((n) => n.startsWith(racineZip))).toBe(true)
    const noms = Object.keys(zip).map((n) => n.slice(racineZip.length)).sort()
    expect(noms).toEqual([
      'LISEZMOI.md', '_corbeille/gaps/G-01.md', '_historique/INI-001/2026-11-29T10-00-00.000Z-ana_b.md', 'cliches/CLI-2026-01.md', 'decisions/DEC-001.md',
      'documents/INI-001/0a0b0c0d-0000-4000-8000-000000000000.pdf', 'initiatives/INI-001.md', 'manifeste.yaml', 'parametrage/portefeuilles.yaml',
    ])
    expect(strFromU8(zip[`${racineZip}initiatives/INI-001.md`] ?? new Uint8Array())).toBe('---\nid: INI-001\ntitre: Une initiative\n---\nCorps\n')
    expect(Array.from(zip[`${racineZip}documents/INI-001/0a0b0c0d-0000-4000-8000-000000000000.pdf`] ?? [])).toEqual([37, 80, 68, 70, 0, 255])
    expect(a.manifeste.totalObjets).toBe(3)
  })

  it('le journal des visites du Flash (donnée personnelle) n\'est jamais exporté, les autres fichiers de parametrage le sont', async () => {
    await peupler()
    await ecrire('parametrage/visites.json', '{"m.martin":{"precedente":null,"courante":"2026-12-01"}}\n')
    const { zip, i } = await exporter()
    const noms = Object.keys(zip).map((n) => n.slice('cadre-export-2026-12-01/'.length))
    expect(noms).toContain('parametrage/portefeuilles.yaml')
    expect(noms).not.toContain('parametrage/visites.json')
    expect(i.fichiers.map((f) => f.chemin)).not.toContain('parametrage/visites.json')
  })

  it('VERSION_MODELE égale le nombre d\'étapes de migration connues', () => {
    expect(VERSION_MODELE).toBe(ETAPES_MIGRATION.length)
  })

  it('le manifeste se relit en YAML, est valide et ses empreintes correspondent aux fichiers', async () => {
    await peupler()
    const { zip } = await exporter()
    const brut = parse(strFromU8(zip['cadre-export-2026-12-01/manifeste.yaml'] ?? new Uint8Array()), { schema: 'core' }) as Record<string, unknown>
    expect(brut).toMatchObject({ format: 'cadre-export', version_format: 1, version_modele: VERSION_MODELE, genere_le: META.genereLe, genere_par: 'ana.b', total_objets: 3, pieces: 1, versions_historique: 1, ignores: 0 })
    expect((brut['objets'] as Record<string, number>)['initiative']).toBe(1)
    const fichiers = brut['fichiers'] as { chemin: string; taille: number; sha256: string }[]
    expect(fichiers).toHaveLength(7)
    const { createHash } = await import('node:crypto')
    for (const f of fichiers) {
      const contenu = zip[`cadre-export-2026-12-01/${f.chemin}`]
      expect(contenu?.length).toBe(f.taille)
      expect(createHash('sha256').update(contenu ?? new Uint8Array()).digest('hex')).toBe(f.sha256)
    }
    expect(Manifeste.safeParse({ ...brut, versionFormat: 1, versionModele: VERSION_MODELE, genereLe: META.genereLe, generePar: 'ana.b', totalObjets: 3, versionsHistorique: 1, fichiers }).success).toBe(true)
  })

  it('emporte les compagnons de notes d\'historique, sans les compter comme des versions (UX-E04-F03)', async () => {
    await peupler()
    await ecrire('_historique/INI-001/2026-11-29T10-00-00.000Z-ana_b.note.yaml', 'action: definirPriorite\n')
    const { zip, a } = await exporter()
    const racineZip = 'cadre-export-2026-12-01/'
    expect(strFromU8(zip[`${racineZip}_historique/INI-001/2026-11-29T10-00-00.000Z-ana_b.note.yaml`] ?? new Uint8Array())).toBe('action: definirPriorite\n')
    expect(a.manifeste.versionsHistorique).toBe(1)
    expect(a.manifeste.ignores).toBe(0)
  })

  it('le LISEZMOI explique le contenu, les exclusions et la restauration', async () => {
    await peupler()
    const { zip } = await exporter()
    const texte = strFromU8(zip['cadre-export-2026-12-01/LISEZMOI.md'] ?? new Uint8Array())
    expect(texte).toContain('sans Cadre')
    expect(texte).toContain('CADRE_REFERENTIEL')
    expect(texte).toContain('conversations du chat')
  })

  it('laisse dehors les dossiers hors liste blanche, les fichiers cachés et temporaires, les liens symboliques', async () => {
    await peupler()
    await ecrire('conversations/u1.json', '{"secret":1}')
    await ecrire('_migrations/2026.json', '{}')
    await ecrire('index.db', 'sqlite')
    await ecrire('initiatives/.cache', 'x')
    await ecrire('initiatives/INI-009.md.1234.tmp', 'x')
    await ecrire('hors/secret.txt', 'CADRE_OIDC_AUDIENCE=zzz')
    await symlink(join(racine, 'hors', 'secret.txt'), join(racine, 'initiatives', 'INI-002.md'))
    await symlink(join(racine, 'hors'), join(racine, 'documents', 'lien'))
    const { zip } = await exporter()
    const noms = Object.keys(zip).join('\n')
    expect(noms).not.toMatch(/conversations|_migrations|index\.db|\.cache|\.tmp|INI-002|lien|secret/)
  })

  it('écarte et compte un nom hors de l\'alphabet admis, sans le nommer', async () => {
    await peupler()
    await ecrire('initiatives/é accentué.md', 'x')
    await ecrire('initiatives/a;b.md', 'x')
    const { a, zip } = await exporter()
    expect(a.manifeste.ignores).toBe(2)
    expect(Object.keys(zip).join('\n')).not.toContain('accentu')
  })

  it('n\'écrit aucun chemin hors racine même si un instantané en porte un', async () => {
    const e = new ExportReferentielFichiers(racine)
    const a = await e.archiver({ fichiers: [{ chemin: '../../etc/x.md', contenu: new Uint8Array([1]) }, { chemin: 'initiatives/INI-001.md', contenu: new Uint8Array([1]) }], ignores: 0 }, META)
    expect(Object.keys(unzipSync(a.contenu)).join('\n')).not.toContain('etc')
    expect(a.manifeste.ignores).toBe(1)
  })

  it('aucun secret de déploiement dans l\'archive d\'un référentiel complet', async () => {
    await peupler()
    const saved = process.env['CADRE_OIDC_AUDIENCE']
    process.env['CADRE_OIDC_AUDIENCE'] = 'valeur-secrete-xyz'
    try {
      const { zip } = await exporter()
      const tout = Object.values(zip).map((o) => strFromU8(o, true)).join('\n')
      expect(tout).not.toContain('valeur-secrete-xyz')
      expect(tout).not.toMatch(/CADRE_[A-Z_]+=/)
    } finally {
      if (saved === undefined) delete process.env['CADRE_OIDC_AUDIENCE']
      else process.env['CADRE_OIDC_AUDIENCE'] = saved
    }
  })

  it('refuse un contenu au-dessus du plafond, sans rien lire en mémoire', async () => {
    await peupler()
    expect(await new ExportReferentielFichiers(racine, 10).instantane()).toEqual({ ok: false, erreur: { code: 'volume' } })
  })

  it('un référentiel vide s\'exporte (manifeste à zéro)', async () => {
    const { a, zip } = await exporter()
    expect(a.manifeste.totalObjets).toBe(0)
    expect(Object.keys(zip).sort()).toEqual(['cadre-export-2026-12-01/LISEZMOI.md', 'cadre-export-2026-12-01/manifeste.yaml'])
  })

  it('est déterministe à instantané égal', async () => {
    await peupler()
    const e = new ExportReferentielFichiers(racine)
    expect((await exporter(e)).a.contenu).toEqual((await exporter(e)).a.contenu)
  })
})

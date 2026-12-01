import { mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { Composition } from '@cadre/domaine'
import { contratDepotDocumentsFiges, type DocumentTest } from '@cadre/application/contrats'
import { DepotDocumentsFigesFichiers, DOSSIER_PAR_TYPE } from '../src/index.ts'

const Doc = {
  safeParse: (v: unknown) => {
    const o = v as { id?: unknown; titre?: unknown; lignes?: unknown }
    return typeof o.id === 'string' && typeof o.titre === 'string' && Array.isArray(o.lignes) ? { success: true as const, data: v as DocumentTest } : { success: false as const }
  },
}
const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => { await Promise.all(nettoyages.splice(0).map((f) => f())) })
const racine = async (): Promise<string> => {
  const r = await mkdtemp(join(tmpdir(), 'cadre-figes-'))
  nettoyages.push(() => rm(r, { recursive: true, force: true }))
  return r
}

contratDepotDocumentsFiges('fichiers', async () => {
  const r = await racine()
  return { depot: new DepotDocumentsFigesFichiers(r, 'cliches', Doc) }
})

describe('DepotDocumentsFigesFichiers : stockage', () => {
  it('écrit un fichier YAML snake_case sous le dossier, sans reste temporaire, et ne l\'écrase pas', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'compositions', Composition)
    const c = Composition.parse({ id: 'CMP-2026-01', titre: 'Comité', auteur: 'a.durand', date: '2026-12-01', selection: [{ portefeuille: 'ma_dsi', choix: 'souhaite' }] })
    expect((await depot.ajouter(c)).ok).toBe(true)
    const texte = await readFile(join(r, 'compositions', 'CMP-2026-01.md'), 'utf8')
    expect(texte).toContain('portefeuille: ma_dsi')
    expect(texte).toContain('choix: souhaite')
    expect(await readdir(join(r, 'compositions'))).toEqual(['CMP-2026-01.md'])
    expect(await depot.ajouter({ ...c, titre: 'Autre' })).toMatchObject({ ok: false, erreur: { code: 'objet_deja_existant' } })
    expect(await readFile(join(r, 'compositions', 'CMP-2026-01.md'), 'utf8')).toBe(texte)
    expect(await depot.lire('CMP-2026-01')).toEqual(c)
  })
  it('deux ajouts simultanés du même ID : un seul gagne', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'cliches', Doc)
    const rs = await Promise.all([1, 2, 3, 4].map((n) => depot.ajouter({ id: 'CLI-2026-01', titre: `T${String(n)}`, lignes: [] })))
    expect(rs.filter((x) => x.ok)).toHaveLength(1)
    expect((await readdir(join(r, 'cliches'))).length).toBe(1)
  })
  it('un fichier altéré, au mauvais ID, ou lien symbolique n\'est ni servi ni réparé', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'cliches', Doc)
    await depot.ajouter({ id: 'CLI-2026-01', titre: 'Bon', lignes: [] })
    await writeFile(join(r, 'cliches', 'CLI-2026-02.md'), '---\nid: CLI-2026-02\ntitre: 3\n---\n')
    await writeFile(join(r, 'cliches', 'CLI-2026-03.md'), '---\nid: CLI-2026-09\ntitre: x\nlignes: []\n---\n')
    await writeFile(join(r, 'ailleurs.md'), '---\nid: CLI-2026-04\ntitre: x\nlignes: []\n---\n')
    await symlink(join(r, 'ailleurs.md'), join(r, 'cliches', 'CLI-2026-04.md'))
    for (const id of ['CLI-2026-02', 'CLI-2026-03', 'CLI-2026-04']) expect(await depot.lire(id), id).toBeUndefined()
    expect((await depot.lister()).map((d) => d.id)).toEqual(['CLI-2026-01'])
  })
  it('les dossiers figés ne sont pas ceux des objets : ni observateur, ni index, ni reconstruction ne les voient', () => {
    expect(Object.values(DOSSIER_PAR_TYPE)).not.toContain('cliches')
    expect(Object.values(DOSSIER_PAR_TYPE)).not.toContain('compositions')
  })
})

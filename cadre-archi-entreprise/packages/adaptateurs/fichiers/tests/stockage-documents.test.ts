import { mkdtemp, readdir, rm, symlink, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ObjetId } from '@cadre/domaine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { StockageDocumentsFichiers } from '../src/index.ts'

const INI = 'INI-001' as ObjetId
let racine = ''
beforeEach(async () => {
  racine = await mkdtemp(join(tmpdir(), 'cadre-docs-'))
})
afterEach(async () => rm(racine, { recursive: true, force: true }))

describe('StockageDocumentsFichiers', () => {
  it('dépose sous documents/<ID>/ avec un nom régénéré, et relit', async () => {
    const s = new StockageDocumentsFichiers(racine)
    const chemin = await s.deposer(INI, '.pdf', new Uint8Array([1, 2, 3]))
    expect(chemin).toMatch(/^documents\/INI-001\/[0-9a-f-]{36}\.pdf$/)
    expect(await readdir(join(racine, 'documents', 'INI-001'))).toHaveLength(1)
    expect(await s.lire(chemin)).toEqual(new Uint8Array([1, 2, 3]))
  })

  it('refuse un ID ou une extension qui pourraient sortir du dossier', async () => {
    const s = new StockageDocumentsFichiers(racine)
    await expect(s.deposer('../x' as ObjetId, '.pdf', new Uint8Array([1]))).rejects.toThrow()
    await expect(s.deposer(INI, '/../../x', new Uint8Array([1]))).rejects.toThrow()
  })

  it('ne lit que les chemins qu\'il a produits', async () => {
    const s = new StockageDocumentsFichiers(racine)
    expect(await s.lire('../../etc/passwd')).toBeUndefined()
    expect(await s.lire('documents/INI-001/../../secret.pdf')).toBeUndefined()
    expect(await s.lire('documents/INI-001/inconnu.pdf')).toBeUndefined()
  })

  it('ne suit pas un lien symbolique', async () => {
    const s = new StockageDocumentsFichiers(racine)
    await writeFile(join(racine, 'secret.txt'), 'secret')
    await mkdir(join(racine, 'documents', 'INI-001'), { recursive: true })
    const nom = '00000000-0000-0000-0000-000000000000.pdf'
    await symlink(join(racine, 'secret.txt'), join(racine, 'documents', 'INI-001', nom))
    expect(await s.lire(`documents/INI-001/${nom}`)).toBeUndefined()
  })
})

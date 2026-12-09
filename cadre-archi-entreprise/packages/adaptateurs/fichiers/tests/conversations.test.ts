import { mkdir, mkdtemp, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { contratDepotConversations } from '@cadre/application/contrats'
import { afterEach, describe, expect, it } from 'vitest'
import { AleatoireSysteme, DepotConversationsFichiers } from '../src/index.ts'

const dossiers: string[] = []
const racine = async (): Promise<string> => {
  const d = await mkdtemp(join(tmpdir(), 'conv-'))
  dossiers.push(d)
  return d
}
afterEach(async () => {
  for (const d of dossiers.splice(0)) await rm(d, { recursive: true, force: true })
})

contratDepotConversations('fichiers', async () => {
  const d = await racine()
  return { depot: new DepotConversationsFichiers(d), nettoyer: () => rm(d, { recursive: true, force: true }) }
})

const T = '2026-11-30T10:00:00.000Z'

describe('DepotConversationsFichiers', () => {
  it('range chaque utilisateur dans son dossier (empreinte, jamais son identifiant) en mode 0600', async () => {
    const d = await racine()
    const depot = new DepotConversationsFichiers(d)
    const c = await depot.creer('a.durand', T)
    const dossiersUtilisateur = await readdir(d)
    expect(dossiersUtilisateur).toHaveLength(1)
    expect(dossiersUtilisateur[0]).toMatch(/^[0-9a-f]{32}$/)
    expect(dossiersUtilisateur[0]).not.toContain('durand')
    const chemin = join(d, dossiersUtilisateur[0] ?? '', `${c.id}.json`)
    expect(((await stat(chemin)).mode & 0o777).toString(8)).toBe('600')
  })

  it('écrit atomiquement : aucun fichier temporaire ne reste, la conversation est relue à l\'identique', async () => {
    const d = await racine()
    const depot = new DepotConversationsFichiers(d)
    const c = await depot.creer('a.durand', T)
    for (let i = 0; i < 5; i++) await depot.ecrire({ ...c, titre: `t${String(i)}` })
    const noms = await readdir(join(d, (await readdir(d))[0] ?? ''))
    expect(noms.filter((n) => n.endsWith('.tmp'))).toEqual([])
    expect((await depot.lire('a.durand', c.id))?.titre).toBe('t4')
  })

  it('ignore une conversation corrompue ou posée dans le dossier d\'un autre', async () => {
    const d = await racine()
    const depot = new DepotConversationsFichiers(d)
    const bonne = await depot.creer('a.durand', T)
    const dossier = join(d, (await readdir(d))[0] ?? '')
    await writeFile(join(dossier, 'CNV-aaaaaaaaaaaa.json'), '{pas du json')
    await writeFile(join(dossier, 'CNV-bbbbbbbbbbbb.json'), JSON.stringify({ ...bonne, id: 'CNV-bbbbbbbbbbbb', proprietaire: 'b.petit' }))
    expect((await depot.lister('a.durand')).map((c) => c.id)).toEqual([bonne.id])
    expect(await depot.lire('a.durand', 'CNV-aaaaaaaaaaaa')).toBeUndefined()
    expect(await depot.lire('a.durand', 'CNV-bbbbbbbbbbbb')).toBeUndefined()
    // Purge : le fichier corrompu part avec les vieux.
    expect(await depot.purger('2099-01-01T00:00:00.000Z')).toBe(3)
  })

  it('refuse un chemin qui sort de la racine, même par un lien symbolique', async () => {
    const d = await racine()
    const depot = new DepotConversationsFichiers(d)
    await depot.creer('a.durand', T)
    const dehors = await racine()
    await writeFile(join(dehors, 'secret.json'), 'x')
    await mkdir(join(d, 'x'), { recursive: true })
    await symlink(join(dehors, 'secret.json'), join(d, 'x', 'CNV-cccccccccccc.json')).catch(() => undefined)
    expect(await depot.lire('a.durand', '../x/CNV-cccccccccccc')).toBeUndefined()
    expect(await depot.lire('a.durand', 'CNV-cccccccccccc')).toBeUndefined()
    await expect(depot.ecrireFichier('a.durand', '../../etc', 'F1', new Uint8Array([1]))).rejects.toThrow()
    await expect(depot.ecrireFichier('a.durand', 'CNV-0123456789ab', '../F1' as never, new Uint8Array([1]))).rejects.toThrow()
    expect(await readFile(join(dehors, 'secret.json'), 'utf8')).toBe('x')
  })

  it('un fichier de conversation ne se lit pas sans la conversation de son propriétaire', async () => {
    const d = await racine()
    const depot = new DepotConversationsFichiers(d)
    const c = await depot.creer('a.durand', T)
    await depot.ecrireFichier('a.durand', c.id, 'F1', new Uint8Array([9]))
    expect(await depot.lireFichier('b.petit', c.id, 'F1')).toBeUndefined()
    expect([...((await depot.lireFichier('a.durand', c.id, 'F1')) ?? [])]).toEqual([9])
  })
})

describe('lecture tolérante : règles de dérogation d\'une ancienne proposition', () => {
  it('retire les entrées regles[] d\'action deroge d\'une proposition de création, garde les autres, et relit le reste', async () => {
    const d = await racine()
    const depot = new DepotConversationsFichiers(d)
    const c = await depot.creer('a.durand', T)
    const proposition = {
      id: 'PRO-1', jeton: 'a'.repeat(48), creeLe: T, expireLe: '2026-11-30T10:30:00.000Z', statut: 'en_attente', fondeeSurDonnees: false,
      objets: [{ cle: 'o1', type: 'decision', champs: { titre: 'Choix', regles: [{ regle: 'REG-SAAS-02', action: 'deroge' }, { regle: 'REG-DON-01', action: 'cree' }] }, liens: [], fichiers: [] }],
      synthese: [], resultat: [], erreur: null, collecte: null, modification: null, creation: null, prealables: [], masse: null,
    }
    const dossier = join(d, (await readdir(d))[0] ?? '')
    await writeFile(join(dossier, `${c.id}.json`), JSON.stringify({ ...c, propositions: [proposition] }))
    const relue = await depot.lire('a.durand', c.id)
    expect(relue?.propositions).toHaveLength(1)
    expect(relue?.propositions[0]?.objets[0]?.champs['regles']).toEqual([{ regle: 'REG-DON-01', action: 'cree' }])
    expect(relue?.propositions[0]?.objets[0]?.champs['titre']).toBe('Choix')
  })
})

describe('AleatoireSysteme', () => {
  it('rend un jeton hexadécimal de la bonne longueur, différent à chaque appel', () => {
    const a = new AleatoireSysteme()
    const [x, y] = [a.jeton(24), a.jeton(24)]
    expect(x).toMatch(/^[0-9a-f]{48}$/)
    expect(x).not.toBe(y)
  })
})

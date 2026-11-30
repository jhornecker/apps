import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, rattacherCapacite, supprimerCapacite } from '@cadre/application'
import { Objet, type CapId, type ObjetId } from '@cadre/domaine'
import { DepotFichiers } from '../src/index.ts'

const racines: string[] = []
afterEach(async () => {
  await Promise.all(racines.splice(0).map((r) => rm(r, { recursive: true, force: true })))
})

const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const capacite = (id: string, niveau: string, parent: string | null, titre: string) =>
  Objet.parse({ ...communs, id, type: 'capacite', statut: 'active', niveau, parent, titre })

describe('capacités orphelines sur l’adaptateur fichiers', () => {
  it('supprime sans cascade, garde la dernière version dans _historique et détache les enfants sur disque', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-'))
    racines.push(racine)
    const horloge = new HorlogeFixe()
    const depot = new DepotFichiers(racine, horloge)
    const index = new IndexMemoire()
    const deps = { depot, index, horloge, journal: new JournalAccesMemoire(), identite: IdentiteMemoire.avecRoles('a.durand', 'architecte') }
    for (const o of [capacite('CAP-01', 'zone', null, 'Zone'), capacite('CAP-02', 'quartier', 'CAP-01', 'Quartier'), capacite('CAP-03', 'ilot', 'CAP-02', 'Îlot'), capacite('CAP-04', 'zone', null, 'Autre zone'), capacite('CAP-05', 'quartier', 'CAP-04', 'Autre quartier')]) {
      await depot.ecrire(o, 'a.durand')
      await index.indexer(o)
    }
    const avant = await readFile(join(racine, 'capacites', 'CAP-02.md'), 'utf8')
    horloge.avancer()

    const r = await supprimerCapacite(deps)({ id: 'CAP-02' as CapId })
    expect(r).toEqual({ ok: true, valeur: { id: 'CAP-02', enfantsDetaches: ['CAP-03'] } })

    expect(await readdir(join(racine, 'capacites'))).toEqual(['CAP-01.md', 'CAP-03.md', 'CAP-04.md', 'CAP-05.md'])
    expect(await readFile(join(racine, 'capacites', 'CAP-03.md'), 'utf8')).not.toMatch(/^parent: CAP-/m)
    // L'ancienne version est conservée, à l'identique.
    const versions = await depot.versions('CAP-02' as ObjetId)
    expect(versions.length).toBeGreaterThanOrEqual(1)
    const derniere = await depot.lireVersion('CAP-02' as ObjetId, versions[versions.length - 1]?.ref ?? '')
    expect(derniere.ok && derniere.valeur).toMatchObject({ id: 'CAP-02', parent: 'CAP-01', titre: 'Quartier' })
    expect(avant).toContain('parent: CAP-01')
    // L'enfant détaché a aussi son ancienne version (avec parent) en historique.
    const vEnfant = await depot.versions('CAP-03' as ObjetId)
    const ancienne = await depot.lireVersion('CAP-03' as ObjetId, vEnfant[0]?.ref ?? '')
    expect(ancienne.ok && ancienne.valeur).toMatchObject({ parent: 'CAP-02' })

    // Rattachement de l'orpheline, relue depuis le disque.
    const rattache = await rattacherCapacite(deps)({ id: 'CAP-03' as CapId, parent: 'CAP-05' as CapId })
    expect(rattache.ok).toBe(true)
    const relu = await depot.lire('CAP-03' as ObjetId)
    expect(relu.ok && relu.valeur.type === 'capacite' && relu.valeur.parent).toBe('CAP-05')
  })
})

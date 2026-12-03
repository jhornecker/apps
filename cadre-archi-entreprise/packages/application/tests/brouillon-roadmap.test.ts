import { describe, expect, it } from 'vitest'
import { creerBrouillonRoadmap, DepotBrouillonRoadmapMemoire, jeterBrouillonRoadmap, lireBrouillonRoadmap } from '../src/index.ts'
import { monde } from './outils.ts'

const avec = (m: ReturnType<typeof monde>, depot = new DepotBrouillonRoadmapMemoire()) => ({ ...m.deps, brouillonRoadmap: depot })

describe('brouillon de roadmap (UX-E02-F01)', () => {
  it('l\'architecte ouvre un brouillon vide, relu à l\'identique', async () => {
    const m = monde(['architecte']); const d = avec(m)
    const r = await creerBrouillonRoadmap(d)({ nom: 'Codir de décembre' })
    expect(r).toMatchObject({ ok: true, valeur: { nom: 'Codir de décembre', version: 1, ecarts: [], journal: [], curseur: 0, postits: [] } })
    expect(await lireBrouillonRoadmap(d)()).toEqual({ ok: true, valeur: r.ok ? r.valeur : null })
  })
  it('un seul brouillon à la fois', async () => {
    const m = monde(['architecte']); const d = avec(m)
    await creerBrouillonRoadmap(d)({ nom: 'A' })
    expect(await creerBrouillonRoadmap(d)({ nom: 'B' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'brouillon_existant' } })
  })
  it('refuse un nom vide et un dépôt absent', async () => {
    const m = monde(['architecte'])
    expect(await creerBrouillonRoadmap(avec(m))({ nom: '  ' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await creerBrouillonRoadmap(m.deps)({ nom: 'A' })).toMatchObject({ ok: false, erreur: { detail: 'depot_absent' } })
  })
  it('sans brouillon la lecture rend null ; jeter le retire et le garde dans l\'historique', async () => {
    const m = monde(['architecte']); const depot = new DepotBrouillonRoadmapMemoire(); const d = avec(m, depot)
    expect(await lireBrouillonRoadmap(d)()).toEqual({ ok: true, valeur: null })
    expect(await jeterBrouillonRoadmap(d)()).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    await creerBrouillonRoadmap(d)({ nom: 'A' })
    expect(await jeterBrouillonRoadmap(d)()).toEqual({ ok: true, valeur: { jete: true } })
    expect(await lireBrouillonRoadmap(d)()).toEqual({ ok: true, valeur: null })
    expect(depot.historique).toHaveLength(1)
  })
  it('le lecteur lit mais n\'ouvre ni ne jette', async () => {
    const m = monde(['lecteur']); const d = avec(m)
    expect((await lireBrouillonRoadmap(d)()).ok).toBe(true)
    expect(await creerBrouillonRoadmap(d)({ nom: 'A' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await jeterBrouillonRoadmap(d)()).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('écriture concurrente : une version obsolète est refusée', async () => {
    const depot = new DepotBrouillonRoadmapMemoire(); const m = monde(['architecte'])
    const r = await creerBrouillonRoadmap(avec(m, depot))({ nom: 'A' })
    if (!r.ok) throw new Error('création')
    expect(await depot.ecrire({ ...r.valeur, version: 2 }, 0)).toEqual({ ok: false, erreur: { code: 'version_obsolete' } })
    expect((await depot.ecrire({ ...r.valeur, version: 2 }, 1)).ok).toBe(true)
  })
})

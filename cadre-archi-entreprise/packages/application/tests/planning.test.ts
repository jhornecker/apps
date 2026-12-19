import { describe, expect, it } from 'vitest'
import { dureeMaxDeSaisie, dureeDansLaBorne, PARAMETRAGE_PLANNING_PAR_DEFAUT, ParametragePlanning } from '@cadre/domaine'
import { definirPlanning, lirePlanning, ParametragePlanningMemoire } from '../src/index.ts'
import { monde } from './outils.ts'

const deps = (role: 'architecte' | 'lecteur') => monde([role]).deps

describe('borne de durée du planning (RG-LOT-04)', () => {
  it('vaut 8 par défaut, sans paramétrage branché', async () => {
    const r = await lirePlanning(deps('architecte'))()
    expect(r.ok && r.valeur).toMatchObject({ dureeMaxTrimestres: 8, seuilsEffectifs: { keur: null, pct: 10 }, erreur: null })
    expect(dureeMaxDeSaisie(PARAMETRAGE_PLANNING_PAR_DEFAUT)).toBe(8)
  })
  it('se règle de 1 à 40 par l’architecte ; au-delà, refus', async () => {
    const planning = new ParametragePlanningMemoire()
    const d = { ...deps('architecte'), planning }
    const ok10 = await definirPlanning(d)({ dureeMaxTrimestres: 10 })
    expect(ok10.ok && ok10.valeur.dureeMaxTrimestres).toBe(10)
    const lu = await lirePlanning(d)()
    expect(lu.ok && lu.valeur.dureeMaxTrimestres).toBe(10)
    expect((await definirPlanning(d)({ dureeMaxTrimestres: 41 })).ok).toBe(false)
    expect((await definirPlanning(d)({ dureeMaxTrimestres: 0 })).ok).toBe(false)
  })
  it('un fichier invalide garde la valeur par défaut et ne s’écrase pas', async () => {
    const d = { ...deps('architecte'), planning: new ParametragePlanningMemoire(undefined, true) }
    const lu = await lirePlanning(d)()
    expect(lu.ok && lu.valeur).toMatchObject({ dureeMaxTrimestres: 8, erreur: 'yaml_invalide' })
    expect((await definirPlanning(d)({ dureeMaxTrimestres: 9 })).ok).toBe(false)
  })
  it('seul l’architecte règle la borne', async () => {
    const r = await definirPlanning({ ...deps('lecteur'), planning: new ParametragePlanningMemoire() })({ dureeMaxTrimestres: 9 })
    expect(r.ok).toBe(false)
  })
  it('la borne s’applique aux saisies : 9 refusé à 8, accepté à 10', () => {
    expect(dureeDansLaBorne(9, 8)).toBe(false)
    expect(dureeDansLaBorne(8, 8)).toBe(true)
    expect(dureeDansLaBorne(9, 10)).toBe(true)
    expect(ParametragePlanning.safeParse({ duree_max_trimestres: 50 }).success).toBe(false)
  })
  it('les seuils de « Je dépasse » se règlent en k€ et en %, sans toucher à la borne ; null efface', async () => {
    const d = { ...deps('architecte'), planning: new ParametragePlanningMemoire() }
    await definirPlanning(d)({ dureeMaxTrimestres: 12 })
    const a = await definirPlanning(d)({ seuilDepassementKeur: 20, seuilDepassementPct: 10 })
    expect(a.ok && a.valeur).toMatchObject({ dureeMaxTrimestres: 12, seuilDepassementKeur: 20, seuilDepassementPct: 10, seuilsEffectifs: { keur: 20, pct: 10 } })
    const b = await definirPlanning(d)({ seuilDepassementPct: null })
    expect(b.ok && b.valeur).toMatchObject({ seuilDepassementKeur: 20, seuilDepassementPct: null, seuilsEffectifs: { keur: 20, pct: null } })
    const c = await definirPlanning(d)({ seuilDepassementKeur: null })
    expect(c.ok && c.valeur.seuilsEffectifs).toEqual({ keur: null, pct: 10 })
  })
})

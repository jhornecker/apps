import { describe, expect, it } from 'vitest'
import { annulerGesteBrouillon, creerBrouillonRoadmap, DepotBrouillonRoadmapMemoire, lireBrouillonRoadmap, lireImpactBrouillon, lireVueBrouillon, modifierEcartBrouillon, modifierParametresBrouillon } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// Brouillon identique à la roadmap (UX-E03-F07) : base figée, paramètres courants, filtres.
const ini = (id: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', ...surcharge })
const scn = (id: string, statut: 'elu' | 'brouillon', debut: string) => objets.scenario({ id, statut, portefeuille: 'digital', placements: [{ lot: 'INI-001', debut, duree: 2 }] })

const jeu = async () => {
  const m = monde(['architecte'])
  await m.poser(ini('INI-001'), ini('INI-002', { origine: 'reglementaire' }), scn('SCN-001', 'elu', '2027-T1'), scn('SCN-002', 'brouillon', '2028-T1'))
  const depot = new DepotBrouillonRoadmapMemoire()
  return { m, depot, d: { ...m.deps, brouillonRoadmap: depot } }
}
const BASE = { annee: 2027, exercice: 2027, origine: 'metier', priorite: 'p1' as const, vue: 'dependances' as const, mode: 'capacite' as const, selection: [{ portefeuille: 'digital', choix: 'SCN-002' }] }

describe('base du brouillon (UX-E03-F07)', () => {
  it('mémorise tous les paramètres de la vue affichée', async () => {
    const { d } = await jeu()
    const r = await creerBrouillonRoadmap(d)({ nom: 'Codir', base: BASE })
    expect(r).toMatchObject({ ok: true, valeur: { base: { ...BASE, composition: null, maturite: null } } })
    expect((await lireBrouillonRoadmap(d)()).ok).toBe(true)
  })
  it('sans base : fige la sélection du moment', async () => {
    const { d } = await jeu()
    const r = await creerBrouillonRoadmap(d)({ nom: 'Codir' })
    expect(r).toMatchObject({ ok: true, valeur: { base: { selection: [{ portefeuille: 'digital', choix: 'SCN-001' }], vue: 'simplifiee', mode: 'planning', annee: null } } })
  })
  it('refuse une composition inconnue, une base incohérente ou invalide', async () => {
    const { d } = await jeu()
    expect(await creerBrouillonRoadmap(d)({ nom: 'A', base: { composition: 'CMP-2026-01' } })).toMatchObject({ ok: false })
    expect(await creerBrouillonRoadmap(d)({ nom: 'A', base: { composition: 'CMP-2026-01', selection: BASE.selection } })).toMatchObject({ ok: false, erreur: { detail: 'selection_ou_composition' } })
    expect(await creerBrouillonRoadmap(d)({ nom: 'A', base: { annee: 1 } })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('changer de scénario avertit puis perd les gestes (défaisable), sans toucher à la base', async () => {
    const { d } = await jeu()
    await creerBrouillonRoadmap(d)({ nom: 'Codir', base: { selection: [{ portefeuille: 'digital', choix: 'SCN-001' }] } })
    await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2029-T1' })
    const refus = await modifierParametresBrouillon(d)({ parametres: { selection: [{ portefeuille: 'digital', choix: 'SCN-002' }] } })
    expect(refus).toMatchObject({ ok: false, erreur: { detail: 'gestes_perdus' } })
    const fait = await modifierParametresBrouillon(d)({ parametres: { selection: [{ portefeuille: 'digital', choix: 'SCN-002' }] }, confirmer: true })
    expect(fait).toMatchObject({ ok: true, valeur: { ecarts: [], base: { selection: [{ portefeuille: 'digital', choix: 'SCN-001' }] }, parametres: { selection: [{ portefeuille: 'digital', choix: 'SCN-002' }] } } })
    const vue = await lireVueBrouillon(d)()
    const ligne = vue.ok ? vue.valeur?.lignes.find((l) => l.initiative === 'INI-001') : undefined
    expect(ligne).toMatchObject({ vigueur: { debut: '2027-T1' }, brouillon: { debut: '2028-T1' }, modifiee: true })
    expect((await annulerGesteBrouillon(d)()).ok).toBe(true)
  })
  it('un autre paramètre se change sans avertissement', async () => {
    const { d } = await jeu()
    await creerBrouillonRoadmap(d)({ nom: 'Codir' })
    await modifierEcartBrouillon(d)({ initiative: 'INI-001', debut: '2029-T1' })
    const r = await modifierParametresBrouillon(d)({ parametres: { annee: 2028, origine: 'metier', vue: 'dependances' } })
    expect(r).toMatchObject({ ok: true, valeur: { ecarts: [{ initiative: 'INI-001' }], parametres: { annee: 2028 } } })
  })
  it('filtre les lignes comme la roadmap', async () => {
    const { d } = await jeu()
    await creerBrouillonRoadmap(d)({ nom: 'Codir' })
    const toutes = await lireVueBrouillon(d)()
    expect(toutes.ok && toutes.valeur?.lignes.length).toBe(1)
    const filtre = await lireVueBrouillon(d)({ origine: 'reglementaire' })
    expect(filtre.ok && filtre.valeur?.lignes.length).toBe(0)
    expect(await lireVueBrouillon(d)({ priorite: 'x' as never })).toMatchObject({ ok: false })
  })
  it('l\'impact se compare à la base', async () => {
    const { d } = await jeu()
    await creerBrouillonRoadmap(d)({ nom: 'Codir' })
    expect(await lireImpactBrouillon(d)()).toMatchObject({ ok: true, valeur: { nom: 'Codir' } })
  })
  it('un brouillon antérieur (sans base) se lit avec les défauts ; lecteur refusé ; sans brouillon : introuvable', async () => {
    const { m, d, depot } = await jeu()
    await depot.ecrire({ nom: 'Ancien', creePar: 'x', creeLe: '2026-12-03T10:00:00Z', modifieLe: '2026-12-03T10:00:00Z', version: 1, empreinteVigueur: 'x', ecarts: [], journal: [], curseur: 0, postits: [] }, 0)
    const vue = await lireVueBrouillon(d)()
    expect(vue.ok && vue.valeur?.lignes.length).toBe(1)
    expect(await modifierParametresBrouillon(d)({ parametres: { annee: 2028 } })).toMatchObject({ ok: true, valeur: { base: { vue: 'simplifiee' }, parametres: { annee: 2028 } } })
    const l = monde(['lecteur'])
    expect(await modifierParametresBrouillon({ ...l.deps, brouillonRoadmap: depot })({ parametres: {} })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await modifierParametresBrouillon({ ...m.deps, brouillonRoadmap: new DepotBrouillonRoadmapMemoire() })({ parametres: {} })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

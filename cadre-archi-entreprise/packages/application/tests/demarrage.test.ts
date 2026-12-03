import type { Composition, IniId, ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { definirDemarrage, DepotDocumentsFigesMemoire, IdentiteMemoire, listerObjets, lireRoadmapVues, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E03-F08 : démarrage décidé, colonnes de la liste des initiatives, trait plein / pointillé de la roadmap.
const I = (n: number): IniId => `INI-${String(n).padStart(3, '0')}` as IniId
const ini = (n: number, extra: object = {}) => objets.initiative({ id: I(n), titre: `Initiative ${String(n)}`, portefeuille: 'digital', statut: 'en_instruction', ...extra })
const demarrage = async (m: Monde, id: IniId) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok) throw new Error('absent')
  return (r.valeur as { demarrage: string | null }).demarrage
}

describe('definirDemarrage', () => {
  it('pose T2 en trimestre absolu sur plusieurs initiatives et rend l’avant pour annuler', async () => {
    const m = monde(); await m.poser(ini(1), ini(2, { demarrage: '2026-T4' }))
    const r = await definirDemarrage(m.deps)({ ids: [I(1), I(2)], demarrage: 'T2' })
    expect(r).toMatchObject({ ok: true, valeur: { resultats: [{ id: 'INI-001', issue: 'modifiee', avant: null }, { id: 'INI-002', issue: 'modifiee', avant: '2026-T4' }] } })
    expect(await demarrage(m, I(1))).toBe('2026-T2')
    await definirDemarrage(m.deps)({ ids: [I(2)], demarrage: '2026-T4' })
    expect(await demarrage(m, I(2))).toBe('2026-T4')
  })
  it('année suivante, effacement et valeur inchangée', async () => {
    const m = monde(); await m.poser(ini(1))
    await definirDemarrage(m.deps)({ ids: [I(1)], demarrage: 'annee_suivante' })
    expect(await demarrage(m, I(1))).toBe('annee_suivante')
    expect(await definirDemarrage(m.deps)({ ids: [I(1)], demarrage: 'annee_suivante' })).toMatchObject({ ok: true, valeur: { resultats: [{ issue: 'inchangee' }] } })
    await definirDemarrage(m.deps)({ ids: [I(1)], demarrage: null })
    expect(await demarrage(m, I(1))).toBeNull()
  })
  it('refuse une initiative en cours ou livrée, une par une, sans bloquer les autres', async () => {
    const m = monde(); await m.poser(ini(1), ini(2, { statut: 'en_realisation' }), ini(3, { statut: 'cloturee' }))
    const r = await definirDemarrage(m.deps)({ ids: [I(1), I(2), I(3)], demarrage: 'T1' })
    expect(r).toMatchObject({ ok: true, valeur: { resultats: [{ issue: 'modifiee' }, { issue: 'refusee', code: 'initiative_demarree' }, { issue: 'refusee', code: 'initiative_demarree' }] } })
    expect(await demarrage(m, I(2))).toBeNull()
  })
  it('valeur invalide ou liste vide : refus de validation', async () => {
    const m = monde(); await m.poser(ini(1))
    expect(await definirDemarrage(m.deps)({ ids: [I(1)], demarrage: 'T5' as never })).toMatchObject({ ok: false })
    expect(await definirDemarrage(m.deps)({ ids: [], demarrage: 'T1' })).toMatchObject({ ok: false })
  })
  it('un porteur ne décide que pour ses initiatives ; un lecteur est refusé', async () => {
    const m = monde(['porteur'], 'p.martin'); await m.poser(ini(1, { porteur: 'p.martin' }), ini(2, { porteur: 'autre' }))
    expect(await definirDemarrage(m.deps)({ ids: [I(1), I(2)], demarrage: 'T3' })).toMatchObject({ ok: true, valeur: { resultats: [{ issue: 'modifiee' }, { issue: 'refusee', code: 'role_insuffisant' }] } })
    const lecteur = { ...m.deps, identite: IdentiteMemoire.avecRoles('l.petit', 'lecteur') }
    expect(await definirDemarrage(lecteur)({ ids: [I(1)], demarrage: 'T3' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('liste des initiatives : colonnes de F08', () => {
  const ligne = async (m: Monde, extensions: readonly ('budget' | 'capacite')[]) => {
    const r = await listerObjets({ ...m.deps, extensions: ['architecture', ...extensions] })({ type: 'initiative' })
    if (!r.ok) throw new Error('liste attendue')
    return r.valeur
  }
  it('expose priorité, démarrage, dates souhaitées et ce qui est modifiable', async () => {
    const m = monde(); await m.poser(ini(1, { priorite: 'p1', demarrage: '2026-T3', dateSouhaitee: '2027-T1', dureeTrimestres: 2 }), ini(2, { statut: 'cloturee' }))
    const [a, b] = await ligne(m, [])
    expect(a?.extrait).toMatchObject({ priorite: 'p1', demarrage: '2026-T3', dateSouhaitee: '2027-T1', echeanceSouhaitee: '2027-T2' })
    expect(a?.modifiable).toEqual(expect.arrayContaining(['priorite', 'demarrage']))
    expect(b?.modifiable).not.toContain('priorite')
    expect(b?.modifiable).not.toContain('demarrage')
  })
  it('charge et budget n’existent que si leur extension est active ; non chiffré = null', async () => {
    const m = monde(); await m.poser(ini(1, { taille: 'M', valeur: { cout: { build: 100_000, runAnnuel: 20_000, devise: 'EUR' } } }), ini(2))
    const sans = await ligne(m, [])
    expect(Object.keys(sans[0]?.extrait ?? {})).not.toEqual(expect.arrayContaining(['chargeJh']))
    expect(sans[0]?.extrait).not.toHaveProperty('budgetBuild')
    const avec = await ligne(m, ['budget', 'capacite'])
    expect(avec[0]?.extrait).toMatchObject({ chargeJh: 150, budgetBuild: 100_000, budgetRun: 20_000, budgetDevise: 'EUR' })
    expect(avec[1]?.extrait).toMatchObject({ chargeJh: null, budgetBuild: null, budgetRun: null })
  })
})

describe('roadmap : démarrage décidé en trait plein, date souhaitée en pointillé', () => {
  it('place au démarrage ; « année suivante » au premier trimestre suivant, en pointillé', async () => {
    const m = monde()
    await m.poser(
      ini(1, { dateSouhaitee: '2027-T3', demarrage: '2026-T2' }), ini(2, { dateSouhaitee: '2027-T3' }), ini(3, { dateSouhaitee: '2026-T1', demarrage: 'annee_suivante' }),
    )
    const param = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }] })
    const r = await lireRoadmapVues({ ...m.deps, portefeuilles: param, compositions: new DepotDocumentsFigesMemoire<Composition>() })({ annee: 2026 })
    if (!r.ok) throw new Error('lecture attendue')
    const barres = r.valeur.bandes[0]?.barres.map((b) => [b.initiative, b.debut, b.pointille]) ?? []
    expect(barres).toEqual(expect.arrayContaining([['INI-001', '2026-T2', false], ['INI-002', '2027-T3', true], ['INI-003', '2027-T1', true]]))
  })
})

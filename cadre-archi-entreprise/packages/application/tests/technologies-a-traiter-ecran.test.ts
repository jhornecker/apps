import { describe, expect, it } from 'vitest'
import { Application, Objet } from '@cadre/domaine'
import { enregistrerVersion, IdentiteMemoire, JournalSynchronisationMemoire, lireEcranTechnologies, lireTechnologie, SourceCycleDeVieMemoire, synchroniserTechnologies } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E43 T4 : bloc « À traiter » de l'écran, suivi et origine du panneau, servis par le serveur ; données fictives.
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-20', modifiePar: 'a.durand' }
const tec = (id: string, titre: string, surcharge: object = {}) =>
  Objet.parse({ ...communs, id, type: 'technologie', statut: 'active', titre, categorie: 'base_de_donnees', versions: [], ...surcharge })
const app = (id: string, cible: string, version: string) =>
  Application.parse({ ...communs, id, type: 'application', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute', titre: id, liens: [{ type: 'utilise', cible, versions: [version] }] })

describe('lireEcranTechnologies : « À traiter » (UX-E43 R5)', () => {
  it('sert les entrées triées avec leurs gestes ; le lecteur voit la liste sans geste permis', async () => {
    const m = monde()
    await m.poser(
      tec('TEC-001', 'Node.js', { produitEndoflife: 'nodejs', versions: [{ cycle: '16', source: 'endoflife', finSecurite: '2023-09-11', position: 'decommission' }] }),
      tec('TEC-002', 'Progiciel RH'), app('APP-001', 'TEC-001', '16'),
    )
    const source = new SourceCycleDeVieMemoire({ nodejs: [{ cycle: '16', eol: '2023-09-11' }] }).produits(['nodejs'])
    const journaux = new JournalSynchronisationMemoire()
    const deps = { ...m.deps, sourceCycleDeVie: source, journalSynchronisation: journaux }
    await synchroniserTechnologies(deps)()
    const r = await lireEcranTechnologies(deps)({})
    if (!r.ok) throw new Error('refus')
    expect(r.valeur.aTraiter.entrees.map((e) => `${e.type}:${e.technologie}`)).toEqual(['hors_support:TEC-001', 'rattachement:TEC-002'])
    expect(r.valeur.aTraiter.entrees[0]?.applications.map((a) => a.id)).toEqual(['APP-001'])
    expect(r.valeur.aTraiter.entrees[1]?.gestes).toEqual({ choisirProduit: { permis: true, raison: null }, pasSuivi: { permis: true, raison: null } })
    expect(r.valeur.synchronisation.aJourLe).toBe('2026-11-29')
    const lecteur = await lireEcranTechnologies({ ...deps, identite: IdentiteMemoire.avecRoles('l', 'lecteur') })({})
    expect(lecteur.ok && lecteur.valeur.aTraiter.total).toBe(2)
    expect(lecteur.ok && lecteur.valeur.aTraiter.entrees[1]?.gestes.pasSuivi).toEqual({ permis: false, raison: 'role' })
  })
})

describe('lireTechnologie : suivi, origine et gestes (UX-E43)', () => {
  it('une version corrigée est « corrigée », jamais d\'après finModifieeLe ; une version de la source ne propose pas « Revenir »', async () => {
    const m = monde()
    await m.poser(tec('TEC-001', 'Node.js', {
      produitEndoflife: 'nodejs', versions: [
        { cycle: '18', source: 'manuelle', motif: 'contrat', finSecurite: '2026-12-31', valeurSource: { finSecurite: '2025-05-30' }, sourceChangeeLe: '2026-11-28' },
        { cycle: '20', source: 'endoflife', finSecurite: '2026-04-30', finModifieeLe: '2026-11-01', synchroniseeLe: '2026-11-28' },
        { cycle: '22', source: 'manuelle', finSecurite: '2027-04-30' },
      ],
    }))
    const r = await lireTechnologie(m.deps)({ id: 'TEC-001' })
    if (!r.ok) throw new Error('refus')
    const [v18, v20, v22] = r.valeur.versions
    expect([v18?.origine, v20?.origine, v22?.origine]).toEqual(['corrigee', 'source', 'manuelle'])
    expect(v18?.gestes.revenirALaSource.permis).toBe(true)
    expect(v18?.gestes.garderCorrection.permis).toBe(true)
    expect(v20?.gestes.revenirALaSource.permis).toBe(false)
    expect(v20?.gestes.garderCorrection.permis).toBe(false)
    expect(r.valeur.suivi).toEqual({ mode: 'endoflife', produit: 'nodejs', aJourLe: '2026-11-28' })
  })
  it('technologie retirée : aucun geste d\'écriture permis sur ses versions', async () => {
    const m = monde()
    await m.poser(tec('TEC-004', 'Node.js', {
      statut: 'retiree', produitEndoflife: 'nodejs',
      versions: [{ cycle: '18', source: 'manuelle', motif: 'contrat', finSecurite: '2026-12-31', valeurSource: { finSecurite: '2025-05-30' }, sourceChangeeLe: '2026-11-28' }],
    }))
    const r = await lireTechnologie(m.deps)({ id: 'TEC-004' })
    expect(r.ok && r.valeur.versions[0]?.gestes).toEqual({
      positionner: { permis: false, raison: 'sans_objet' }, revenirALaSource: { permis: false, raison: 'sans_objet' }, garderCorrection: { permis: false, raison: 'sans_objet' },
    })
  })
  it('suivie à la main et non rattachée', async () => {
    const m = monde()
    await m.poser(tec('TEC-002', 'Maison', { suiviEndoflife: 'manuel' }), tec('TEC-003', 'Autre'))
    expect((await lireTechnologie(m.deps)({ id: 'TEC-002' }))).toMatchObject({ ok: true, valeur: { suivi: { mode: 'manuel', produit: null, aJourLe: null } } })
    expect((await lireTechnologie(m.deps)({ id: 'TEC-003' }))).toMatchObject({ ok: true, valeur: { suivi: { mode: 'non_rattachee' } } })
  })
  it('version ajoutée sans date (source injoignable) : « dates en attente », levé dès que la source a répondu', async () => {
    const m = monde()
    await m.poser(tec('TEC-005', 'Redis', { produitEndoflife: 'redis', versions: [{ cycle: '7.2', source: 'endoflife', position: 'strategic', finSecurite: '2027-08-15' }] }))
    await enregistrerVersion(m.deps)({ id: 'TEC-005', cycle: '7.4', suivreSource: true })
    const r = await lireTechnologie(m.deps)({ id: 'TEC-005' })
    const attente = r.ok ? r.valeur.versions.map((v) => [v.cycle, v.datesEnAttente]) : []
    expect(attente).toEqual(expect.arrayContaining([['7.4', true], ['7.2', false]]))
  })
})

describe('synchroniserTechnologies : ligne par ligne et conversion en ligne (UX-E43 §6)', () => {
  const REDIS = [{ cycle: '7.2', releaseDate: '2023-08-15', eol: '2027-08-15' }, { cycle: '6', releaseDate: '2020-09-01', eol: '2024-01-31' }]
  const monter = async () => {
    const m = monde()
    await m.poser(
      tec('TEC-010', 'Redis', { produitEndoflife: 'redis', versions: [
        { cycle: '7.2', source: 'manuelle', finSecurite: '2027-08-15' },
        { cycle: '6', source: 'manuelle', finSecurite: '2025-01-01' },
      ] }),
      tec('TEC-011', 'Autre', { produitEndoflife: 'redis2', versions: [{ cycle: '1', source: 'manuelle', finSecurite: '2030-01-01' }] }),
    )
    const source = new SourceCycleDeVieMemoire({ redis: REDIS, redis2: [{ cycle: '1', eol: '2031-01-01' }] }).produits(['redis', 'redis2'])
    return { m, deps: { ...m.deps, sourceCycleDeVie: source, journalSynchronisation: new JournalSynchronisationMemoire() } }
  }
  it('une seule technologie : convertie (même date → source, date différente → corrigée), les autres intactes, passage général non daté', async () => {
    const { m, deps } = await monter()
    const r = await synchroniserTechnologies(deps)({ id: 'TEC-010' })
    expect(r.ok).toBe(true)
    const lu = await lireTechnologie(deps)({ id: 'TEC-010' })
    expect(lu.ok && lu.valeur.versions.map((v) => [v.cycle, v.origine]).toSorted()).toEqual([['6', 'corrigee'], ['7.2', 'source']])
    const autre = await lireTechnologie(deps)({ id: 'TEC-011' })
    expect(autre.ok && autre.valeur.versions[0]?.origine).toBe('manuelle')
    expect(await deps.journalSynchronisation.lire()).toMatchObject({ dernier: null })
    expect(m).toBeDefined()
  })
  it('toutes à la fois, rejouée : rien ne change la seconde fois ; non rattachée : refus', async () => {
    const { m, deps } = await monter()
    await m.poser(tec('TEC-012', 'Maison'))
    await synchroniserTechnologies(deps)()
    const avant = await lireTechnologie(deps)({ id: 'TEC-011' })
    await synchroniserTechnologies(deps)()
    expect(await lireTechnologie(deps)({ id: 'TEC-011' })).toEqual(avant)
    expect(avant.ok && avant.valeur.versions[0]?.origine).toBe('corrigee')
    expect(await synchroniserTechnologies(deps)({ id: 'TEC-012' })).toMatchObject({ ok: false, erreur: { detail: 'technologie_non_rattachee' } })
  })
})

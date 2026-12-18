import { describe, expect, it } from 'vitest'
import {
  Application, aTraiterTechnologies, DatesVersion, enregistrerVersionDans, garderCorrectionDans, marquerRelueDans, origineVersion, positionnerVersionDans, propositionProduit,
  synchroniserTechnologie, Technologie, versionPrecedente, type CycleSource, type Lien,
} from '../src/index.ts'

// UX-E43 : suivi automatique et bloc « À traiter » ; données fictives, date du jour : 18 décembre 2026.
const AUJ = '2026-12-18'
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const tech = (id: string, titre: string, versions: object[], surcharge: object = {}): Technologie =>
  Technologie.parse({ ...communs, id, type: 'technologie', statut: 'active', titre, categorie: 'base_de_donnees', versions, ...surcharge })
const utilise = (cible: string, ...versions: string[]): Lien => ({ type: 'utilise', cible, versions } as Lien)
const app = (id: string, liens: Lien[], surcharge: object = {}): Application =>
  Application.parse({ ...communs, id, type: 'application', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute', titre: id, liens, ...surcharge })

const REDIS = tech('TEC-007', 'Redis', [
  { cycle: '7.2', source: 'endoflife', position: 'strategic', sortie: '2023-08-15', finSecurite: '2027-08-15' },
], { produitEndoflife: 'redis' })
const rien = { erreursProduits: new Map<string, string>(), journalInvalide: false, propositions: new Map(), maxVersions: 100, aujourdhui: AUJ }

describe('UX-E43 : origine d\'une version', () => {
  it('source, corrigée (valeur de la source gardée) ou manuelle', () => {
    expect(origineVersion({ source: 'endoflife', valeurSource: null })).toBe('source')
    expect(origineVersion({ source: 'manuelle', valeurSource: DatesVersion.parse({}) })).toBe('corrigee')
    expect(origineVersion({ source: 'manuelle', valeurSource: null })).toBe('manuelle')
  })
})

describe('UX-E43 R1 : proposition exacte', () => {
  it('seul un nom présent tel quel dans la liste est exact', () => {
    expect(propositionProduit('Redis', ['redis'])?.exacte).toBe(true)
    expect(propositionProduit('PostgreSQ', ['postgresql'])).toMatchObject({ produit: 'postgresql', exacte: false })
    expect(propositionProduit('Redis', null)?.exacte).toBe(false)
  })
})

describe('UX-E43 R2 et R3 : ajout depuis la source, position héritée', () => {
  const source = DatesVersion.parse({ sortie: '2024-08-01', finSecurite: '2029-08-01' })
  it('lit les dates de la source, hérite la position à confirmer', () => {
    const r = enregistrerVersionDans(REDIS, { cycle: '7.4', suivreSource: true, datesSource: source, jour: AUJ })
    expect(r.ok && r.valeur.versions.find((v) => v.cycle === '7.4')).toMatchObject({ source: 'endoflife', finSecurite: '2029-08-01', synchroniseeLe: AUJ, position: 'strategic', positionAConfirmer: true })
  })
  it('sans version précédente positionnée : position nulle, rien à confirmer', () => {
    const r = enregistrerVersionDans(REDIS, { cycle: '6', suivreSource: true, datesSource: DatesVersion.parse({ sortie: '2020-01-01' }), jour: AUJ })
    expect(r.ok && r.valeur.versions.find((v) => v.cycle === '6')).toMatchObject({ position: null, positionAConfirmer: false })
  })
  it('source indisponible : ajoutée sans date, non datée', () => {
    const r = enregistrerVersionDans(REDIS, { cycle: '7.4', suivreSource: true })
    expect(r.ok && r.valeur.versions.find((v) => v.cycle === '7.4')).toMatchObject({ finSecurite: null, synchroniseeLe: null })
  })
  it('compare les cycles numériquement (7.10 après 7.2)', () => {
    const t = tech('TEC-009', 'X', [{ cycle: '7.2', position: 'invest' }, { cycle: '7.9', position: 'tolerate' }])
    expect(versionPrecedente(t, '7.10', null)?.cycle).toBe('7.9')
  })
  it('confirmer une position efface « à confirmer »', () => {
    const t = enregistrerVersionDans(REDIS, { cycle: '7.4', suivreSource: true, datesSource: source, jour: AUJ })
    if (!t.ok) throw new Error('refus')
    const p = positionnerVersionDans(t.valeur, '7.4', 'strategic')
    expect(p.ok && p.valeur.versions.find((v) => v.cycle === '7.4')?.positionAConfirmer).toBe(false)
  })
})

describe('UX-E43 R4 : source changée', () => {
  const corrigee = tech('TEC-005', 'Node.js', [
    { cycle: '18', source: 'manuelle', motif: 'contrat éditeur', finSecurite: '2026-12-31', valeurSource: { finSecurite: '2025-04-30' }, position: 'tolerate' },
  ], { produitEndoflife: 'nodejs' })
  const cycle = (finSecurite: string, derniereVersion: string | null = null): CycleSource => ({ cycle: '18', ...DatesVersion.parse({ finSecurite, derniereVersion }) })

  it('une date changée dans la source pose sourceChangeeLe, la dernière version seule non', () => {
    expect(synchroniserTechnologie(corrigee, [cycle('2025-05-30')], AUJ).technologie.versions[0]?.sourceChangeeLe).toBe(AUJ)
    expect(synchroniserTechnologie(corrigee, [cycle('2025-04-30', '18.20.0')], AUJ).technologie.versions[0]?.sourceChangeeLe).toBeNull()
  })
  it('« Garder ma correction » efface le signal, « revenir à la source » aussi', () => {
    const changee = synchroniserTechnologie(corrigee, [cycle('2025-05-30')], AUJ).technologie
    const garde = garderCorrectionDans(changee, '18')
    expect(garde.ok && garde.valeur.versions[0]).toMatchObject({ sourceChangeeLe: null, motif: 'contrat éditeur', finSecurite: '2026-12-31' })
    const retour = enregistrerVersionDans(changee, { cycle: '18', suivreSource: true })
    expect(retour.ok && retour.valeur.versions[0]).toMatchObject({ source: 'endoflife', sourceChangeeLe: null, finSecurite: '2025-05-30' })
    expect(garderCorrectionDans(corrigee, '18').ok).toBe(false)
  })
})

describe('UX-E43 R6 : relecture', () => {
  it('seule une technologie suivie à la main peut être relue', () => {
    expect(marquerRelueDans(REDIS, AUJ).ok).toBe(false)
    expect(marquerRelueDans(tech('TEC-011', 'Postgre', []), AUJ)).toMatchObject({ ok: false, erreur: { detail: 'technologie_non_rattachee' } })
    const manuelle = tech('TEC-010', 'Progiciel RH', [], { suiviEndoflife: 'manuel' })
    const r = marquerRelueDans(manuelle, AUJ)
    expect(r.ok && r.valeur.relueLe).toBe(AUJ)
  })
})

describe('UX-E43 R5 : « À traiter »', () => {
  const NODE16 = tech('TEC-001', 'Node.js', [{ cycle: '16', source: 'endoflife', finSecurite: '2023-09-11', position: 'decommission' }], { produitEndoflife: 'nodejs' })
  const MAISON = tech('TEC-010', 'Progiciel RH', [{ cycle: '3', source: 'manuelle', position: 'tolerate', finSecurite: '2030-01-01' }], { suiviEndoflife: 'manuel', creeLe: '2025-10-01' })
  const POSTGRE = tech('TEC-011', 'Postgre', [])
  const REDIS74 = tech('TEC-007', 'Redis', [
    { cycle: '7.2', source: 'endoflife', position: 'strategic', finSecurite: '2027-08-15' },
    { cycle: '7.4', source: 'endoflife', position: 'strategic', positionAConfirmer: true, finSecurite: '2029-08-01' },
    { cycle: '8', source: 'endoflife', finSecurite: '2031-01-01' },
  ], { produitEndoflife: 'redis' })
  const apps = [
    app('APP-002', [utilise('TEC-001', '16')]), app('APP-003', [utilise('TEC-001', '16')], { statut: 'decommissionnee', criticite: 'basse' }),
    app('APP-004', [utilise('TEC-007', '7.4', '8')], { criticite: 'moyenne' }), app('APP-005', [utilise('TEC-010', '3')]),
  ]
  const res = aTraiterTechnologies({
    ...rien, technologies: [NODE16, MAISON, POSTGRE, REDIS74], applications: apps,
    erreursProduits: new Map([['nodejs', 'produit_inconnu']]), propositions: new Map([['TEC-011', { produit: 'postgresql', verifie: true, exacte: false }]]),
  })
  const types = res.entrees.map((e) => `${e.type}:${e.technologie}:${e.cycle}`)

  it('trie par gravité puis nom ; une entrée par sujet', () => {
    expect(types).toEqual([
      'erreur_synchronisation:TEC-001:null', 'hors_support:TEC-001:16', 'position_a_confirmer:TEC-007:7.4', 'sans_position:TEC-007:8', 'rattachement:TEC-011:null', 'relecture:TEC-010:null',
    ])
    expect(res.total).toBe(6)
  })
  it('les applications décommissionnées sont écartées, le geste « Choisir… » suit l\'erreur produit inconnu', () => {
    expect(res.entrees[1]?.applications.map((a) => a.id)).toEqual(['APP-002'])
    expect(res.entrees[0]?.gestes).toEqual(['choisirProduit'])
    expect(res.entrees[4]?.proposition?.produit).toBe('postgresql')
  })
  it('position à confirmer ou sans position : seulement pour une version utilisée', () => {
    const t = tech('TEC-007', 'Redis', [{ cycle: '7.4', source: 'endoflife', positionAConfirmer: true, position: 'invest', finSecurite: '2029-01-01' }, { cycle: '8', source: 'endoflife', finSecurite: '2031-01-01' }], { produitEndoflife: 'redis' })
    expect(aTraiterTechnologies({ ...rien, technologies: [t], applications: [] }).total).toBe(0)
  })
  it('une version corrigée dont la source a changé, utilisée ou non', () => {
    const t = tech('TEC-005', 'Node.js', [{ cycle: '18', source: 'manuelle', motif: 'x', valeurSource: { finSecurite: '2025-05-30' }, sourceChangeeLe: AUJ, finSecurite: '2026-12-31', position: 'tolerate' }], { produitEndoflife: 'nodejs' })
    expect(aTraiterTechnologies({ ...rien, technologies: [t], applications: [] }).entrees.map((e) => e.type)).toEqual(['source_changee'])
  })
  it('une technologie retirée n\'apparaît jamais ; relecture non due pour une relecture récente', () => {
    const retiree = Technologie.parse({ ...NODE16, statut: 'retiree' })
    expect(aTraiterTechnologies({ ...rien, technologies: [retiree], applications: apps }).total).toBe(0)
    const relue = Technologie.parse({ ...MAISON, relueLe: '2026-06-01' })
    expect(aTraiterTechnologies({ ...rien, technologies: [relue], applications: apps }).total).toBe(0)
  })
  it('source injoignable (tous les produits indisponibles) : une seule entrée, pas une par technologie', () => {
    const autre = tech('TEC-002', 'Redis', [], { produitEndoflife: 'redis' })
    const r = aTraiterTechnologies({ ...rien, technologies: [NODE16, autre], applications: [], erreursProduits: new Map([['nodejs', 'indisponible'], ['redis', 'indisponible']]) })
    expect(r.entrees.filter((e) => e.type === 'erreur_synchronisation')).toEqual([expect.objectContaining({ technologie: null, raison: { code: 'indisponible', parametres: {} } })])
  })
  it('raisons sans date vide : fin atteinte sans date, source qui change une autre date que la fin', () => {
    const atteinte = tech('TEC-001', 'Node.js', [{ cycle: '12', source: 'endoflife', finAtteinte: true, position: 'decommission' }], { produitEndoflife: 'nodejs' })
    expect(aTraiterTechnologies({ ...rien, technologies: [atteinte], applications: [app('APP-002', [utilise('TEC-001', '12')])] }).entrees[0]?.raison).toEqual({ code: 'fin_atteinte', parametres: {} })
    const sortie = tech('TEC-005', 'Node.js', [{ cycle: '18', source: 'manuelle', motif: 'x', valeurSource: { sortie: '2022-04-20', finSecurite: '2026-12-31' }, sourceChangeeLe: AUJ, finSecurite: '2026-12-31', position: 'tolerate' }], { produitEndoflife: 'nodejs' })
    expect(aTraiterTechnologies({ ...rien, technologies: [sortie], applications: [] }).entrees[0]?.raison).toEqual({ code: 'source_changee_autre', parametres: { depuis: AUJ } })
    const fin = tech('TEC-005', 'Node.js', [{ cycle: '18', source: 'manuelle', motif: 'x', valeurSource: { finSecurite: '2025-05-30' }, sourceChangeeLe: AUJ, finSecurite: '2026-12-31', position: 'tolerate' }], { produitEndoflife: 'nodejs' })
    expect(aTraiterTechnologies({ ...rien, technologies: [fin], applications: [] }).entrees[0]?.raison).toEqual({ code: 'source_changee', parametres: { fin: '2026-12-31', finSource: '2025-05-30', depuis: AUJ } })
  })
  it('journal illisible : une entrée sans technologie', () => {
    const r = aTraiterTechnologies({ ...rien, technologies: [], applications: [], journalInvalide: true })
    expect(r.entrees[0]).toMatchObject({ type: 'erreur_synchronisation', technologie: null, raison: { code: 'journal_invalide' } })
  })
})

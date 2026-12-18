import { describe, expect, it } from 'vitest'
import { Objet, type ObjetId, type Technologie } from '@cadre/domaine'
import {
  creerTechnologie, enregistrerVersion, garderCorrection, lireCyclesSource, marquerRelue, positionnerVersion, SourceCycleDeVieMemoire,
} from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E43 T3 : création rattachée d'office, ajout qui lit la source, gestes de « À traiter » ; données fictives.
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-20', modifiePar: 'a.durand' }
const tec = (id: string, titre: string, surcharge: object = {}) =>
  Objet.parse({ ...communs, id, type: 'technologie', statut: 'active', titre, categorie: 'base_de_donnees', versions: [], ...surcharge })
const lire = async (m: ReturnType<typeof monde>, id: string): Promise<Technologie> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'technologie') throw new Error('technologie absente')
  return lu.valeur
}
const REDIS = [
  { cycle: '7.4', releaseDate: '2024-07-01', eol: '2029-08-01' }, { cycle: '7.2', releaseDate: '2023-08-15', eol: '2027-08-15' }, { cycle: '6', releaseDate: '2020-09-01', eol: '2024-01-31' },
]
const REDIS_AU_CATALOGUE = () => tec('TEC-001', 'Redis', { produitEndoflife: 'redis', versions: [{ cycle: '7.2', source: 'endoflife', position: 'strategic', sortie: '2023-08-15', finSecurite: '2027-08-15' }] })
const avec = (m: ReturnType<typeof monde>, source: SourceCycleDeVieMemoire) => ({ ...m.deps, sourceCycleDeVie: source })

describe('creerTechnologie : rattachement automatique (UX-E43 R1)', () => {
  it('rattache un nom exact, note `rattachementAutomatique` ; le proche, le manuel et la liste absente ne rattachent pas', async () => {
    const m = monde()
    const source = new SourceCycleDeVieMemoire().produits(['postgresql', 'redis'])
    expect(await creerTechnologie(avec(m, source))({ titre: 'Redis', categorie: 'base_de_donnees' })).toMatchObject({ ok: true, valeur: { produitEndoflife: 'redis' } })
    expect(await creerTechnologie(avec(m, source))({ titre: 'PostgreSQ', categorie: 'base_de_donnees' })).toMatchObject({ ok: true, valeur: { produitEndoflife: null } })
    expect(await creerTechnologie(avec(m, source))({ titre: 'Redis', categorie: 'base_de_donnees', suiviEndoflife: 'manuel' })).toMatchObject({ ok: true, valeur: { produitEndoflife: null, suiviEndoflife: 'manuel' } })
    expect(await creerTechnologie(avec(m, new SourceCycleDeVieMemoire().produits(null)))({ titre: 'Redis', categorie: 'base_de_donnees' })).toMatchObject({ ok: true, valeur: { produitEndoflife: null } })
  })
  it('deux créations simultanées du même nom : une seule est rattachée (décision prise sous le verrou)', async () => {
    const m = monde()
    const source = new SourceCycleDeVieMemoire().produits(['redis'])
    const [a, b] = await Promise.all([1, 2].map(() => creerTechnologie(avec(m, source))({ titre: 'Redis', categorie: 'base_de_donnees' })))
    expect([a, b].map((r) => r?.ok === true && r.valeur.produitEndoflife).toSorted()).toEqual([null, 'redis'])
  })
})

describe('enregistrerVersion : ajout qui lit la source (UX-E43 R2, R3)', () => {
  it('ajoute 7.4 avec les dates de la source, position héritée à confirmer', async () => {
    const m = monde()
    await m.poser(REDIS_AU_CATALOGUE())
    const r = await enregistrerVersion(avec(m, new SourceCycleDeVieMemoire({ redis: REDIS })))({ id: 'TEC-001', cycle: '7.4', suivreSource: true })
    expect(r.ok && r.valeur.versions.find((v) => v.cycle === '7.4')).toMatchObject({ source: 'endoflife', finSecurite: '2029-08-01', position: 'strategic', positionAConfirmer: true, synchroniseeLe: '2026-11-29' })
  })
  it('cycle absent de la source : refus `cycle_absent_source`, rien d\'écrit', async () => {
    const m = monde()
    await m.poser(REDIS_AU_CATALOGUE())
    const r = await enregistrerVersion(avec(m, new SourceCycleDeVieMemoire({ redis: REDIS })))({ id: 'TEC-001', cycle: '9', suivreSource: true })
    expect(r).toMatchObject({ ok: false, erreur: { detail: 'cycle_absent_source' } })
    expect((await lire(m, 'TEC-001')).versions).toHaveLength(1)
  })
  it('source indisponible ou désactivée : ajoutée sans date', async () => {
    const m = monde()
    await m.poser(REDIS_AU_CATALOGUE())
    expect((await enregistrerVersion(m.deps)({ id: 'TEC-001', cycle: '7.4', suivreSource: true })).ok).toBe(true)
    expect((await lire(m, 'TEC-001')).versions.find((v) => v.cycle === '7.4')).toMatchObject({ finSecurite: null, synchroniseeLe: null })
  })
  it('« Confirmer » la position reprise efface « à confirmer », même valeur', async () => {
    const m = monde()
    await m.poser(REDIS_AU_CATALOGUE())
    await enregistrerVersion(avec(m, new SourceCycleDeVieMemoire({ redis: REDIS })))({ id: 'TEC-001', cycle: '7.4', suivreSource: true })
    await positionnerVersion(m.deps)({ id: 'TEC-001', cycle: '7.4', position: 'strategic' })
    expect((await lire(m, 'TEC-001')).versions.find((v) => v.cycle === '7.4')?.positionAConfirmer).toBe(false)
  })
  it('une saisie sur une technologie suivie à la main date sa relecture', async () => {
    const m = monde()
    await m.poser(tec('TEC-002', 'Progiciel RH', { suiviEndoflife: 'manuel' }))
    await enregistrerVersion(m.deps)({ id: 'TEC-002', cycle: '3', dates: { finSecurite: '2030-01-01' } })
    expect((await lire(m, 'TEC-002')).relueLe).toBe('2026-11-29')
  })
})

describe('lireCyclesSource (UX-E43 R2)', () => {
  it('cycles du plus récent au plus ancien, ceux du catalogue marqués ; non rattachée, désactivée', async () => {
    const m = monde()
    await m.poser(REDIS_AU_CATALOGUE(), tec('TEC-002', 'Maison'))
    const r = await lireCyclesSource(avec(m, new SourceCycleDeVieMemoire({ redis: REDIS })))({ id: 'TEC-001' })
    expect(r.ok && r.valeur.etat).toBe('lu')
    expect(r.ok && r.valeur.cycles.map((c) => [c.cycle, c.auCatalogue])).toEqual([['7.4', false], ['7.2', true], ['6', false]])
    expect(await lireCyclesSource(avec(m, new SourceCycleDeVieMemoire({ redis: REDIS })))({ id: 'TEC-002' })).toMatchObject({ ok: true, valeur: { etat: 'non_rattachee', cycles: [] } })
    expect(await lireCyclesSource(m.deps)({ id: 'TEC-001' })).toMatchObject({ ok: true, valeur: { etat: 'desactive' } })
  })
})

describe('garderCorrection et marquerRelue (UX-E43 R4, R6)', () => {
  const CORRIGEE = () => tec('TEC-003', 'Node.js', { produitEndoflife: 'nodejs', versions: [{ cycle: '18', source: 'manuelle', motif: 'contrat', finSecurite: '2026-12-31', valeurSource: { finSecurite: '2025-05-30' }, sourceChangeeLe: '2026-11-29' }] })
  it('garde la correction : signal effacé, motif conservé ; rien à garder → refus', async () => {
    const m = monde()
    await m.poser(CORRIGEE())
    expect(await garderCorrection(m.deps)({ id: 'TEC-003', cycle: '18' })).toMatchObject({ ok: true, valeur: { versions: [{ sourceChangeeLe: null, motif: 'contrat', finSecurite: '2026-12-31' }] } })
    expect(await garderCorrection(m.deps)({ id: 'TEC-003', cycle: '18' })).toMatchObject({ ok: false, erreur: { detail: 'rien_a_garder' } })
  })
  it('« Revenir à la source » efface aussi le signal', async () => {
    const m = monde()
    await m.poser(CORRIGEE())
    await enregistrerVersion(m.deps)({ id: 'TEC-003', cycle: '18', suivreSource: true })
    expect((await lire(m, 'TEC-003')).versions[0]).toMatchObject({ source: 'endoflife', sourceChangeeLe: null, finSecurite: '2025-05-30' })
  })
  it('marque relue une technologie suivie à la main, refuse une technologie rattachée', async () => {
    const m = monde()
    await m.poser(tec('TEC-002', 'Maison', { suiviEndoflife: 'manuel' }), CORRIGEE())
    expect(await marquerRelue(m.deps)({ id: 'TEC-002' })).toMatchObject({ ok: true, valeur: { relueLe: '2026-11-29' } })
    expect(await marquerRelue(m.deps)({ id: 'TEC-003' })).toMatchObject({ ok: false })
    await m.poser(tec('TEC-004', 'Postgre'))
    expect(await marquerRelue(m.deps)({ id: 'TEC-004' })).toMatchObject({ ok: false, erreur: { detail: 'technologie_non_rattachee' } })
  })
})

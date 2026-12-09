import { describe, expect, it } from 'vitest'
import { AssistantFactice, lireMatriceAdherences, qualifierAdherence } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const touche = (app: string, nature = 'modifie') => ({ type: 'touche', cible: app, nature })
const ini = (id: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', ...surcharge })
const decor = async (m: Monde) =>
  m.poser(
    objets.application(), objets.application({ id: 'APP-002' }),
    ini('INI-001', { demarrage: '2027-T1', liens: [touche('APP-001', 'decommissionne')], lots: [{ id: 'INI-001-L1', titre: 'Socle', statut: 'a_planifier', dureeTrimestres: 2 }], compteurLots: 1 }),
    ini('INI-002', { liens: [touche('APP-001')], portefeuille: 'finance' }), ini('INI-003', { demarrage: '2027-T3', dureeTrimestres: 1, liens: [touche('APP-002')] }),
    ini('INI-004', { demarrage: '2027-T3', dureeTrimestres: 2, liens: [touche('APP-002')], origine: 'technique' }),
  )

describe('lireMatriceAdherences (L4-E03-F03)', () => {
  it('groupe les initiatives par portefeuille, rend lots, périodes, adhérences, bandeau et scores cumulés', async () => {
    const m = monde()
    await decor(m)
    const r = await lireMatriceAdherences(m.deps)()
    if (!r.ok) throw new Error('matrice attendue')
    expect(r.valeur.initiatives.map((i) => i.id)).toEqual(['INI-001', 'INI-003', 'INI-004', 'INI-002'])
    expect(r.valeur.initiatives[0]).toMatchObject({ portefeuille: 'digital', periode: { debut: '2027-T1', fin: '2027-T2' }, lots: [{ id: 'INI-001-L1' }], scoreCumule: 7 })
    expect(r.valeur.initiatives[3]?.periode).toBeNull()
    expect(r.valeur.adherences.map((a) => [a.a, a.b, a.score, a.etat])).toEqual([['INI-001', 'INI-002', 7, 'proposee'], ['INI-003', 'INI-004', 4, 'proposee']])
    expect(r.valeur.bandeau).toMatchObject({ nonQualifiees: 2, conflitsOuverts: 0, dependancesNonTenues: 0 })
    expect(r.valeur.bandeau.plusAdherentes).toEqual([{ id: 'INI-001', titre: 'Initiative INI-001', score: 7 }, { id: 'INI-002', titre: 'Initiative INI-002', score: 7 }, { id: 'INI-003', titre: 'Initiative INI-003', score: 4 }, { id: 'INI-004', titre: 'Initiative INI-004', score: 4 }])
    expect(r.valeur).toMatchObject({ filtreObligatoire: false, assistantActif: false, total: 4, seuil: 4, portefeuilles: ['digital', 'finance'], origines: ['metier', 'technique'] })
  })
  it('annonce si l\'assistant est actif (bloc « Assistant » de la popup), sans l\'appeler', async () => {
    const m = monde()
    await decor(m)
    const assistant = new AssistantFactice([])
    const r = await lireMatriceAdherences({ ...m.deps, assistant })()
    expect(r.ok && r.valeur.assistantActif).toBe(true)
    expect(assistant.demandes).toEqual([])
    const inactif = await lireMatriceAdherences({ ...m.deps, assistant: new AssistantFactice([], false) })()
    expect(inactif.ok && inactif.valeur.assistantActif).toBe(false)
  })
  it('ordonne par priorité et rang dans le portefeuille ; le filtre de priorités réduit la matrice (aux P1)', async () => {
    const m = monde()
    await decor(m)
    await m.poser(ini('INI-003', { liens: [touche('APP-002')], priorite: 'p1' }), ini('INI-004', { liens: [touche('APP-002')], origine: 'technique', priorite: 'p1' }))
    const r = await lireMatriceAdherences(m.deps)()
    expect(r.ok && r.valeur.initiatives.map((i) => [i.id, i.priorite])).toEqual([['INI-003', 'p1'], ['INI-004', 'p1'], ['INI-001', 'p3'], ['INI-002', 'p3']])
    const p1 = await lireMatriceAdherences(m.deps)({ priorites: ['p1'] })
    expect(p1.ok && p1.valeur.initiatives.map((i) => i.id)).toEqual(['INI-003', 'INI-004'])
    expect(p1.ok && p1.valeur.total).toBe(4)
  })
  it('un conflit qualifié est ouvert tant que sa décision n\'est pas tranchée', async () => {
    const m = monde()
    await decor(m)
    await qualifierAdherence(m.deps)({ a: 'INI-001', b: 'INI-002', qualification: 'conflit' })
    const r = await lireMatriceAdherences(m.deps)()
    expect(r.ok && r.valeur.adherences.find((a) => a.a === 'INI-001')).toMatchObject({ etat: 'qualifiee', conflitOuvert: true, statutDecision: 'brouillon' })
    expect(r.ok && r.valeur.bandeau).toMatchObject({ nonQualifiees: 1, conflitsOuverts: 1 })
  })
  it('montre les dépendances déclarées, et signale celles qui ne sont pas tenues dans les périodes', async () => {
    const m = monde()
    await decor(m)
    await m.poser(ini('INI-003', { demarrage: '2027-T3', dureeTrimestres: 1, liens: [touche('APP-002'), { type: 'depend_de', cible: 'INI-001', criticite: 'souhaitable' }] }))
    const r = await lireMatriceAdherences(m.deps)()
    expect(r.ok && r.valeur.dependances).toEqual([
      expect.objectContaining({ source: 'INI-003', sourceInitiative: 'INI-003', cible: 'INI-001', cibleInitiative: 'INI-001', criticite: 'souhaitable', nonTenue: false }),
    ])
    await m.poser(ini('INI-003', { demarrage: '2027-T3', dureeTrimestres: 1, liens: [touche('APP-002'), { type: 'depend_de', cible: 'INI-004', nature: 'fin_debut' }] }))
    const apres = await lireMatriceAdherences(m.deps)()
    expect(apres.ok && apres.valeur.dependances[0]).toMatchObject({ nonTenue: true, etat: 'non_tenue' })
    expect(apres.ok && apres.valeur.bandeau.dependancesNonTenues).toBe(1)
  })
  it('sert l\'intensité des scores et les conflits de priorité (rien à recalculer côté front)', async () => {
    const m = monde()
    await decor(m)
    const r0 = await lireMatriceAdherences(m.deps)()
    expect(r0.ok && r0.valeur.adherences.map((a) => [a.score, a.eleve])).toEqual([[7, false], [4, false]])
    expect(r0.ok && r0.valeur.adherences[0]?.parLots.every((p) => typeof p.eleve === 'boolean')).toBe(true)
    expect(r0.ok && r0.valeur.conflitsPriorite).toEqual([])
    // INI-003 (P1) dépend de façon obligatoire de INI-001 (P3) : conflit de priorité, une seule ligne.
    await m.poser(ini('INI-003', { priorite: 'p1', liens: [touche('APP-002'), { type: 'depend_de', cible: 'INI-001', criticite: 'bloquante' }] }))
    const r = await lireMatriceAdherences(m.deps)()
    expect(r.ok && r.valeur.conflitsPriorite).toEqual([{ source: 'INI-003', cible: 'INI-001', prioriteSource: 'p1', prioriteCible: 'p3' }])
    expect(r.ok && r.valeur.dependances[0]).toMatchObject({ criticite: 'bloquante', conflitPriorite: true })
    await m.poser(ini('INI-003', { priorite: 'p1', liens: [touche('APP-002'), { type: 'depend_de', cible: 'INI-001', criticite: 'souhaitable' }] }))
    const s = await lireMatriceAdherences(m.deps)()
    expect(s.ok && s.valeur.conflitsPriorite).toEqual([])
    expect(s.ok && s.valeur.dependances[0]?.conflitPriorite).toBe(false)
  })
  it('filtre par portefeuille, origine et statut : la matrice reste carrée', async () => {
    const m = monde()
    await decor(m)
    const f = async (e: object) => { const r = await lireMatriceAdherences(m.deps)(e); return r.ok ? r.valeur : undefined }
    expect((await f({ portefeuilles: ['finance'] }))?.initiatives.map((i) => i.id)).toEqual(['INI-002'])
    expect((await f({ portefeuilles: ['finance'] }))?.adherences).toEqual([])
    expect((await f({ origines: ['technique'] }))?.initiatives.map((i) => i.id)).toEqual(['INI-004'])
    expect((await f({ statuts: ['en_instruction'] }))?.initiatives).toEqual([])
    expect((await f({ portefeuilles: ['digital', 'finance'] }))?.adherences).toHaveLength(2)
  })
  it('réduit la matrice selon la portée : adhérentes, non qualifiées, en difficulté (le bandeau garde toute la situation)', async () => {
    const m = monde()
    await decor(m)
    await m.poser(ini('INI-005', { portefeuille: 'finance' }))
    const f = async (portee: 'toutes' | 'adherentes' | 'non_qualifiees' | 'en_difficulte') => { const r = await lireMatriceAdherences(m.deps)({ portee }); if (!r.ok) throw new Error('matrice attendue'); return r.valeur }
    expect((await f('toutes')).initiatives.map((i) => i.id)).toEqual(['INI-001', 'INI-003', 'INI-004', 'INI-002', 'INI-005'])
    expect((await f('adherentes')).initiatives.map((i) => i.id)).toEqual(['INI-001', 'INI-003', 'INI-004', 'INI-002'])
    expect((await f('en_difficulte')).initiatives).toEqual([])
    await qualifierAdherence(m.deps)({ a: 'INI-003', b: 'INI-004', qualification: 'doublon' })
    const nq = await f('non_qualifiees')
    expect(nq.initiatives.map((i) => i.id)).toEqual(['INI-001', 'INI-002'])
    expect(nq.adherences.map((a) => [a.a, a.b])).toEqual([['INI-001', 'INI-002']])
    expect(nq.bandeau.nonQualifiees).toBe(1)
    await qualifierAdherence(m.deps)({ a: 'INI-001', b: 'INI-002', qualification: 'conflit' })
    const difficile = await f('en_difficulte')
    expect(difficile.initiatives.map((i) => i.id)).toEqual(['INI-001', 'INI-002'])
    expect(difficile.bandeau).toMatchObject({ conflitsOuverts: 1 })
    expect((await lireMatriceAdherences(m.deps)({ portee: 'nimporte' as 'toutes' })).ok).toBe(false)
  })
  it('exige un filtre de portefeuille au-delà de 150 initiatives', async () => {
    const m = monde()
    await m.poser(...Array.from({ length: 151 }, (_, k) => ini(`INI-${String(k + 1).padStart(3, '0')}`, { portefeuille: k % 2 === 0 ? 'digital' : 'finance' })))
    const sans = await lireMatriceAdherences(m.deps)()
    expect(sans.ok && sans.valeur).toMatchObject({ filtreObligatoire: true, total: 151, limite: 150, initiatives: [], adherences: [] })
    const avec = await lireMatriceAdherences(m.deps)({ portefeuilles: ['digital'] })
    expect(avec.ok && avec.valeur).toMatchObject({ filtreObligatoire: false })
    expect(avec.ok && avec.valeur.initiatives.length).toBe(76)
  })
  it('refuse un filtre mal formé ; un lecteur peut lire', async () => {
    const m = monde(['lecteur'])
    expect(await lireMatriceAdherences(m.deps)({ portefeuilles: ['../x'] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect((await lireMatriceAdherences(m.deps)()).ok).toBe(true)
  })
})

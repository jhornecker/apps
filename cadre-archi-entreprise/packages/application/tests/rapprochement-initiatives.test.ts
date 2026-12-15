import { describe, expect, it } from 'vitest'
import type { Decision, Initiative, Role } from '@cadre/domaine'
import { composerUseCases, DepotPairesRapprochementMemoire, IdentiteMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const JOUR = 86_400

const ini = (id: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', statut: 'en_instruction', ...surcharge })
const sousEnveloppes = (montant: number) => [{ libelle: 'Réalisation', montant, nature: 'capex', source: 'interne' }]

const mondeInitiatives = async () => {
  const m = monde(['architecte'])
  const pairesRapprochement = new DepotPairesRapprochementMemoire()
  const cas = (id: string, ...roles: Role[]) => composerUseCases({ ...m.deps, pairesRapprochement, identite: IdentiteMemoire.avecRoles(id, ...roles) })
  return { ...m, pairesRapprochement, cas, admin: cas('a.durand', 'architecte'), jours: (n: number): void => m.horloge.avancer(n * JOUR) }
}
type Monde = Awaited<ReturnType<typeof mondeInitiatives>>

const ok = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(`refus inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const lue = async (m: Monde, id: string): Promise<Initiative> => {
  const r = await m.depot.lire(id as never)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error('initiative attendue')
  return r.valeur
}

describe('doublonsInitiatives', () => {
  it('propose le couple, exclut les paires décidées et celles reliées par une adhérence autre que doublon', async () => {
    const m = await mondeInitiatives()
    const liens = [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }, { type: 'touche', cible: 'APP-002', nature: 'modifie' }, { type: 'sert', cible: 'ENJ-02' }]
    await m.poser(objets.application(), objets.application({ id: 'APP-002', titre: 'Autre' }), objets.enjeu(),
      ini('INI-001', { liens, sponsor: 'Direction X' }), ini('INI-002', { liens, sponsor: 'Direction X' }), ini('INI-003', { liens }))
    const r = ok(await m.admin.doublonsInitiatives())
    expect(r.couples[0]).toMatchObject({ a: 'INI-001', b: 'INI-002', proximite: 'tres' })
    expect(r.couples.length).toBe(3)
    expect(r.libelles).toMatchObject({ 'INI-001': 'Initiative INI-001', 'APP-001': 'Gestion des contrats', 'ENJ-02': 'Distribution et partenaires' })
    ok(await m.admin.separerInitiatives({ a: 'INI-001', b: 'INI-002' }))
    ok(await m.admin.lierInitiatives({ a: 'INI-001', b: 'INI-003' }))
    const apres = ok(await m.admin.doublonsInitiatives())
    expect(apres.couples.map((c) => `${c.a}|${c.b}`)).toEqual(['INI-002|INI-003'])
  })
})

describe('droits et refus', () => {
  it('porteur et lecteur sont refusés ; la gouvernance agit', async () => {
    const m = await mondeInitiatives()
    await m.poser(ini('INI-001'), ini('INI-002'))
    for (const role of ['porteur', 'lecteur'] as const) {
      const c = m.cas('x.y', role)
      expect(await c.doublonsInitiatives()).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(await c.separerInitiatives({ a: 'INI-001', b: 'INI-002' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(await c.fusionnerInitiatives({ gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'gardee', datesDe: 'gardee' })).toMatchObject({ ok: false })
    }
    expect(ok(await m.cas('c.bernard', 'decideur').separerInitiatives({ a: 'INI-002', b: 'INI-001' }))).toEqual({ cle: 'INI-001|INI-002', decision: 'distinctes' })
  })

  it('refuse une initiative finale et une paire déjà décidée', async () => {
    const m = await mondeInitiatives()
    await m.poser(ini('INI-001'), ini('INI-002'), ini('INI-003', { statut: 'cloturee' }))
    expect(await m.admin.separerInitiatives({ a: 'INI-001', b: 'INI-003' })).toMatchObject({ ok: false, erreur: { detail: 'initiative_finale' } })
    ok(await m.admin.separerInitiatives({ a: 'INI-001', b: 'INI-002' }))
    expect(await m.admin.separerInitiatives({ a: 'INI-002', b: 'INI-001' })).toEqual({ ok: false, erreur: { code: 'paire_deja_decidee', cle: 'INI-001|INI-002' } })
    expect(await m.admin.fusionnerInitiatives({ gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'gardee', datesDe: 'gardee' })).toMatchObject({ ok: false, erreur: { code: 'paire_deja_decidee' } })
    expect(await m.admin.lierInitiatives({ a: 'INI-001', b: 'INI-001' })).toMatchObject({ ok: false })
  })
})

describe('lierInitiatives', () => {
  it('pose l’adhérence voisinage dans l’initiative de plus petit ID et décide la paire liees', async () => {
    const m = await mondeInitiatives()
    await m.poser(ini('INI-001'), ini('INI-002'))
    const r = ok(await m.admin.lierInitiatives({ a: 'INI-002', b: 'INI-001' }))
    expect(r.decision).toBe('liees')
    const petite = await lue(m, 'INI-001')
    expect(petite.liens).toContainEqual(expect.objectContaining({ type: 'adherence', cible: 'INI-002', qualification: 'voisinage', qualifiePar: 'a.durand' }))
    expect(await m.pairesRapprochement.lire()).toMatchObject({ ok: true, valeur: { 'INI-001|INI-002': { decision: 'liees' } } })
  })
})

const monter = async (m: Monde) => {
  const chemin = await m.documents.deposer('INI-002' as never, '.pdf', new Uint8Array([1, 2, 3]))
  await m.poser(
    objets.application(), objets.application({ id: 'APP-002', titre: 'Autre' }), objets.enjeu(), objets.enjeu({ id: 'ENJ-03', titre: 'Autre enjeu' }),
    ini('INI-001', {
      liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }, { type: 'sert', cible: 'ENJ-02' }], tags: ['Famille : a'],
      sousEnveloppes: sousEnveloppes(100_000), demarrage: '2027-T1', dureeTrimestres: 2,
    }),
    ini('INI-002', {
      liens: [{ type: 'touche', cible: 'APP-001', nature: 'cree' }, { type: 'touche', cible: 'APP-002', nature: 'modifie' }, { type: 'sert', cible: 'ENJ-03' }], tags: ['Famille : a', 'Famille : b'],
      sousEnveloppes: sousEnveloppes(250_000), demarrage: '2027-T3', dureeTrimestres: 4,
      piecesJointes: [{ nom: 'note.pdf', chemin, ajoutePar: 'a.durand', date: '2026-11-20' }],
    }),
    objets.adr({ id: 'DEC-001', typeDecision: 'arbitrage', statut: 'soumise', decideur: 'a.durand', titre: 'Arbitrage', liens: [{ type: 'decide_pour', cible: 'INI-002', bloquant: true, requisAvant: null }] }),
  )
}

describe('fusionnerInitiatives', () => {
  it('reprend sans doublon, prend budget et dates de l’autre, ajoute decide_pour, abandonne l’absorbée avec décision', async () => {
    const m = await mondeInitiatives()
    await monter(m)
    // le fichier déposé porte le chemin réel de la pièce jointe
    const chemin = (await lue(m, 'INI-002')).piecesJointes[0]?.chemin ?? ''
    expect(chemin).not.toBe('')
    const r = ok(await m.admin.fusionnerInitiatives({ gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'absorbee', datesDe: 'absorbee' }))
    expect(r).toMatchObject({ gardee: 'INI-001', absorbee: 'INI-002', lotsNonRepris: [], dependancesVersAbsorbee: [] })
    const gardee = await lue(m, 'INI-001')
    expect(gardee.liens.filter((l) => l.type === 'touche').map((l) => l.cible)).toEqual(['APP-001', 'APP-002'])
    expect(gardee.liens.find((l) => l.type === 'touche' && l.cible === 'APP-001')).toMatchObject({ nature: 'modifie' })
    expect(gardee.liens.filter((l) => l.type === 'sert').map((l) => l.cible).toSorted()).toEqual(['ENJ-02', 'ENJ-03'])
    expect(gardee.tags).toEqual(['Famille : a', 'Famille : b'])
    expect(gardee.sousEnveloppes[0]?.montant).toBe(250_000)
    expect(gardee).toMatchObject({ demarrage: '2027-T3', dureeTrimestres: 4 })
    expect(gardee.piecesJointes).toHaveLength(1)
    expect(gardee.piecesJointes[0]?.chemin).not.toBe(chemin)
    const decision = (await m.depot.lire('DEC-001' as never))
    expect(decision.ok && (decision.valeur as Decision).liens.filter((l) => l.type === 'decide_pour').map((l) => l.cible).toSorted()).toEqual(['INI-001', 'INI-002'])
    const absorbee = await lue(m, 'INI-002')
    expect(absorbee).toMatchObject({ statut: 'abandonnee', motifAbandon: 'Fusionnée dans INI-001' })
    expect(absorbee.fusion).toMatchObject({ dans: 'INI-001', decision: r.decision, reprise: { budgetAvant: { sousEnveloppes: [{ montant: 100_000 }] }, datesAvant: { demarrage: '2027-T1', dureeTrimestres: 2 }, decisions: ['DEC-001'] } })
    expect((await m.depot.lire(r.decision as never)).ok).toBe(true)
  })

  it('garde le budget et les dates de celle qui reste quand on le choisit', async () => {
    const m = await mondeInitiatives()
    await monter(m)
    ok(await m.admin.fusionnerInitiatives({ gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'gardee', datesDe: 'gardee' }))
    const gardee = await lue(m, 'INI-001')
    expect(gardee.sousEnveloppes[0]?.montant).toBe(100_000)
    expect(gardee.demarrage).toBe('2027-T1')
    expect((await lue(m, 'INI-002')).fusion?.reprise).toMatchObject({ budgetAvant: null, datesAvant: null })
    expect(await m.admin.fusionnerInitiatives({ gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'somme', datesDe: 'gardee' })).toMatchObject({ ok: false })
  })

  it('rend les lots non repris et les dépendances vers l’absorbée', async () => {
    const m = await mondeInitiatives()
    await m.poser(ini('INI-001'), ini('INI-002', { lots: [{ id: 'INI-002-L1', titre: 'Lot un', statut: 'a_planifier', liens: [] }], compteurLots: 1 }),
      ini('INI-003', { liens: [{ type: 'depend_de', cible: 'INI-002', nature: 'fin_debut' }] }))
    const r = await m.admin.fusionnerInitiatives({ gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'gardee', datesDe: 'gardee' })
    const v = ok(r)
    expect(v.lotsNonRepris).toMatchObject([{ id: 'INI-002-L1', titre: 'Lot un' }])
    expect(v.dependancesVersAbsorbee).toEqual([{ source: 'INI-003', cible: 'INI-002' }])
  })
})

describe('annulerFusionInitiative', () => {
  it('retire seulement ce qui est encore là, remet budget et dates, réactive l’absorbée, retire la paire', async () => {
    const m = await mondeInitiatives()
    await monter(m)
    ok(await m.admin.fusionnerInitiatives({ gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'absorbee', datesDe: 'absorbee' }))
    // la gardée a déjà perdu un lien repris entre-temps
    const g = await lue(m, 'INI-001')
    const copie = g.piecesJointes[0]?.chemin ?? ''
    await m.admin.gererLien({ id: 'INI-001', action: 'retirer', lien: { type: 'sert', cible: 'ENJ-03' } } as never)
    m.jours(10)
    const r = ok(await m.admin.annulerFusionInitiative({ id: 'INI-002' }))
    expect(r).toEqual({ gardee: 'INI-001', absorbee: 'INI-002' })
    const apres = await lue(m, 'INI-001')
    expect(apres.liens.filter((l) => l.type === 'touche').map((l) => l.cible)).toEqual(['APP-001'])
    expect(apres.liens.filter((l) => l.type === 'sert').map((l) => l.cible)).toEqual(['ENJ-02'])
    expect(apres.tags).toEqual(['Famille : a'])
    expect(apres.piecesJointes).toHaveLength(0)
    expect(await m.documents.lire(copie)).toBeUndefined()
    expect(apres.sousEnveloppes[0]?.montant).toBe(100_000)
    expect(apres).toMatchObject({ demarrage: '2027-T1', dureeTrimestres: 2 })
    const decision = await m.depot.lire('DEC-001' as never)
    expect(decision.ok && (decision.valeur as Decision).liens.filter((l) => l.type === 'decide_pour').map((l) => l.cible)).toEqual(['INI-002'])
    expect(await lue(m, 'INI-002')).toMatchObject({ statut: 'en_instruction', motifAbandon: null, fusion: null })
    expect(await m.pairesRapprochement.lire()).toMatchObject({ ok: true, valeur: {} })
    expect(await m.admin.annulerFusionInitiative({ id: 'INI-002' })).toMatchObject({ ok: false })
  })

  it('refuse après 30 jours et quand celle qui reste est finale', async () => {
    const m = await mondeInitiatives()
    await m.poser(ini('INI-001'), ini('INI-002'), ini('INI-003'), ini('INI-004'))
    ok(await m.admin.fusionnerInitiatives({ gardee: 'INI-001', absorbee: 'INI-002', budgetDe: 'gardee', datesDe: 'gardee' }))
    ok(await m.admin.fusionnerInitiatives({ gardee: 'INI-003', absorbee: 'INI-004', budgetDe: 'gardee', datesDe: 'gardee' }))
    const g = await lue(m, 'INI-003')
    await m.depot.ecrire({ ...g, statut: 'cloturee' } as never, 'a.durand')
    expect(await m.admin.annulerFusionInitiative({ id: 'INI-004' })).toMatchObject({ ok: false, erreur: { detail: 'fusion_non_annulable' } })
    m.jours(31)
    expect(await m.admin.annulerFusionInitiative({ id: 'INI-002' })).toMatchObject({ ok: false, erreur: { detail: 'delai_depasse' } })
    expect(await m.cas('x', 'porteur').annulerFusionInitiative({ id: 'INI-002' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

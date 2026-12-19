/* eslint-disable @typescript-eslint/no-explicit-any -- objets lus du dépôt */
import { describe, expect, it } from 'vitest'
import type { IniId, ObjetId, Result } from '@cadre/domaine'
import { lirePlanningBudgetInitiative, declarerDepassement, definirPlanning, ParametragePlanningMemoire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// « Je dépasse » (UX-E40, W8) : montants fictifs, un lot à 100 k€, coût accordé 100 k€.
const I = 'INI-009' as IniId
const L1 = 'INI-009-L1'
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'finance', libelle: 'Finance' }] })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const ini = (surcharge: object = {}) =>
  objets.initiative({
    id: I, portefeuille: 'finance', statut: 'en_instruction', statutBudget: 'engagee', titre: 'INI-009', demarrage: '2026-T3', dureeTrimestres: 4,
    lots: [{ id: L1, titre: 'Réalisation', statut: 'a_planifier', dureeTrimestres: 4, parDefaut: true }], compteurLots: 1,
    sousEnveloppes: [{ libelle: null, montant: 100_000, nature: 'capex', source: 'interne', lot: L1 }], campagneRetenue: 'EXE-2027-A', coutTotalAlloue: 100_000, ...surcharge,
  })
const monter = async (roles: Parameters<typeof monde>[0] = ['architecte', 'decideur'], planning?: ParametragePlanningMemoire) => {
  const m = monde(roles, 'a.durand')
  await m.poser(objets.exercice({ portefeuilles: [{ portefeuille: 'finance', enveloppe: 2_400_000 }] }), ini() as never)
  return { m, deps: { ...m.deps, extensions: ['architecture', 'budget'] as const, portefeuilles: PTF, planning: planning ?? new ParametragePlanningMemoire() } }
}
const lu = async (m: Monde): Promise<any> => ((await m.depot.lire(I as ObjetId)) as any).valeur

describe('declarerDepassement', () => {
  it('sous le seuil par défaut (10 %), applique en direct sans toucher au coût accordé', async () => {
    const { m, deps } = await monter()
    const v = ok(await declarerDepassement(deps)({ id: I, motif: 'Lot plus lourd', ajustements: [{ lot: L1, delta: 8_000 }] }))
    expect(v).toMatchObject({ decision: 'direct', appliquee: true, demande: null, accorde: 100_000, controle: { ecart: 8_000, direct: true }, avant: { demande: 100_000 }, apres: { demande: 108_000 } })
    const i = await lu(m)
    expect(i.sousEnveloppes[0].montant).toBe(108_000)
    expect(i.coutTotalAlloue).toBe(100_000)
  })
  it('l’écart se cumule au coût accordé : un second petit pas qui dépasse part au comité', async () => {
    const { m, deps } = await monter()
    ok(await declarerDepassement(deps)({ id: I, motif: 'a', ajustements: [{ lot: L1, delta: 8_000 }] }))
    const v = ok(await declarerDepassement(deps)({ id: I, motif: 'b', ajustements: [{ lot: L1, delta: 8_000 }] }))
    expect(v).toMatchObject({ decision: 'comite', appliquee: false, controle: { ecart: 16_000, bloquant: 'pct' } })
    expect(v.demande).toMatch(/^DEC-/)
    const encore = ok(await declarerDepassement(deps)({ id: I, motif: 'c', simuler: true, ajustements: [{ lot: L1, delta: 8_000 }] }))
    expect(encore).toMatchObject({ decision: 'comite', demandeEnCours: true })
    expect((await lu(m)).sousEnveloppes[0].montant).toBe(108_000)
  })
  it('retenue sans coût alloué saisi : l’accordé est figé avant l’ajustement', async () => {
    const m = monde(['architecte', 'decideur'], 'a.durand')
    await m.poser(objets.exercice(), ini({ coutTotalAlloue: null }) as never)
    const deps = { ...m.deps, extensions: ['budget'] as const, portefeuilles: PTF, planning: new ParametragePlanningMemoire() }
    ok(await declarerDepassement(deps)({ id: I, motif: 'a', ajustements: [{ lot: L1, delta: 8_000 }] }))
    expect((await lu(m)).coutTotalAlloue).toBe(100_000)
    expect(ok(await declarerDepassement(deps)({ id: I, motif: 'b', simuler: true, ajustements: [{ lot: L1, delta: 8_000 }] }))).toMatchObject({ decision: 'comite', accorde: 100_000 })
  })
  it('la simulation n’écrit rien ; les deux seuils réglés : le plus défavorable décide', async () => {
    const planning = new ParametragePlanningMemoire()
    const { m, deps } = await monter(['architecte', 'decideur'], planning)
    ok(await definirPlanning(deps)({ seuilDepassementKeur: 20, seuilDepassementPct: 5 }))
    const v = ok(await declarerDepassement(deps)({ id: I, motif: 'x', simuler: true, ajustements: [{ lot: L1, delta: 8_000 }] }))
    expect(v).toMatchObject({ decision: 'comite', appliquee: false, demande: null, controle: { bloquant: 'pct', plafondKeur: 20_000, plafondPct: 5_000 } })
    expect((await lu(m)).sousEnveloppes[0].montant).toBe(100_000)
  })
  it('une baisse est directe ; refuse un lot inconnu, une baisse au-delà du budget, et l’absence de coût accordé', async () => {
    const { deps } = await monter()
    expect(ok(await declarerDepassement(deps)({ id: I, motif: 'moins', ajustements: [{ lot: L1, delta: -30_000 }] }))).toMatchObject({ decision: 'direct', appliquee: true, apres: { demande: 70_000 } })
    expect(await declarerDepassement(deps)({ id: I, motif: 'x', ajustements: [{ lot: 'INI-009-L9', delta: 1 }] })).toMatchObject({ ok: false })
    expect(await declarerDepassement(deps)({ id: I, motif: 'x', ajustements: [{ lot: L1, delta: -200_000 }] })).toMatchObject({ ok: false, erreur: { detail: 'baisse_superieure_au_budget' } })
    const sans = monde(['architecte'], 'a.durand')
    await sans.poser(objets.exercice(), ini({ campagneRetenue: null, coutTotalAlloue: null }) as never)
    expect(await declarerDepassement({ ...sans.deps, extensions: ['budget'], portefeuilles: PTF })({ id: I, motif: 'x', ajustements: [{ lot: L1, delta: 1 }] })).toMatchObject({ ok: false, erreur: { detail: 'pas_de_cout_accorde' } })
  })
  it('un lecteur ne déclare rien', async () => {
    const { deps } = await monter(['lecteur'])
    expect((await declarerDepassement(deps)({ id: I, motif: 'x', ajustements: [{ lot: L1, delta: 1 }] })).ok).toBe(false)
  })
})

describe('declarerDepassement : les quatre causes', () => {
  it('délais : le lot glisse, l’équipe prolongée coûte (budget interne par trimestre × trimestres), la fin recule', async () => {
    const { deps } = await monter()
    const v = ok(await declarerDepassement(deps)({ id: I, motif: 'Retard fournisseur', simuler: true, delais: [{ lot: L1, trimestres: 1 }] }))
    expect(v.deduit).toEqual([{ cause: 'delai', lot: L1, montant: 25_000 }])
    expect(v).toMatchObject({ decalageFin: 1, decision: 'comite', apres: { demande: 125_000, periode: { duree: 5 } }, avant: { periode: { duree: 4 } } })
  })
  it('charge : un renfort coûte personnes × jours par trimestre × TJ × durée du lot', async () => {
    const { deps } = await monter()
    const v = ok(await declarerDepassement(deps)({ id: I, motif: 'Renfort', simuler: true, renforts: [{ lot: L1, personnes: 1 }] }))
    expect(v.deduit).toHaveLength(1)
    expect(v.deduit[0]).toMatchObject({ cause: 'charge', lot: L1 })
    expect(v.deduit[0]?.montant).toBeGreaterThan(0)
    expect(v.apres.demande).toBe(100_000 + (v.deduit[0]?.montant ?? 0))
  })
  it('périmètre : coût estimé par le porteur ; une nouvelle application appelle l’avis d’un architecte', async () => {
    const { m, deps } = await monter()
    const v = ok(await declarerDepassement(deps)({ id: I, motif: 'Site Est', perimetre: { description: 'Ajout du site Est', cout: 5_000, nouvelleApplication: true } }))
    expect(v).toMatchObject({ decision: 'direct', appliquee: true, avisArchitecte: true, deduit: [{ cause: 'perimetre', lot: L1, montant: 5_000 }] })
    expect((await lu(m)).sousEnveloppes[0].montant).toBe(105_000)
  })
  it('plusieurs causes se cumulent ; sans aucune cause, refus', async () => {
    const { deps } = await monter()
    const v = ok(await declarerDepassement(deps)({ id: I, motif: 'x', simuler: true, ajustements: [{ lot: L1, delta: 1_000 }], perimetre: { description: 'x', cout: 2_000 } }))
    expect(v.apres.demande).toBe(103_000)
    expect(await declarerDepassement(deps)({ id: I, motif: 'x' })).toMatchObject({ ok: false, erreur: { detail: 'aucune_cause' } })
  })
})

describe('TJ de l’époque à la clôture (RG-TJM)', () => {
  it('exercice ouvert : jamais de photo ; exercice clos avec TJ figés : leur jour est rappelé et ils servent au calcul', async () => {
    const lire = async (exercice: object) => {
      const m = monde(['architecte'], 'a.durand')
      await m.poser(exercice as never, ini({ equipe: null, sousEnveloppes: [{ libelle: null, montant: 90_000, nature: 'capex', source: 'interne', lot: L1 }] }) as never)
      return ok(await lirePlanningBudgetInitiative({ ...m.deps, extensions: ['budget'], portefeuilles: PTF, planning: new ParametragePlanningMemoire() })({ id: I }))
    }
    const ouvert = await lire(objets.exercice())
    expect(ouvert.tjmFigeLe).toBeNull()
    const fige = await lire(objets.exercice({ statut: 'clos', tjmFige: { global: { interne: 900, externe: 1000 }, portefeuilles: {}, equipes: {}, le: '2027-12-31T10:00:00.000Z', raison: 'cloture' } }))
    expect(fige.tjmFigeLe).toBe('2027-12-31T10:00:00.000Z')
    expect(fige.charge[0]?.tj).toBe(900)
  })
})

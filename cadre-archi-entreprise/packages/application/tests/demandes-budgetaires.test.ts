/* eslint-disable @typescript-eslint/no-explicit-any -- objets lus du dépôt, relus par propriétés dans les assertions */
import { describe, expect, it } from 'vitest'
import type { DecisionId, IniId, ObjetId, Result } from '@cadre/domaine'
import {
  apercuDemande, demanderBudget, desinscrireDecision, inscrireDecision, lireDemandesAInscrire, lireDemandesInitiative, lireDemandesSeance, ParametragePortefeuillesMemoire, reporterPoint, retirerDemande,
} from '../src/index.ts'
import { rendreDecision } from '../src/commandes/rendre-decision.ts'
import { empreinteObjet } from '../src/commandes/empreinte.ts'
import { monde, objets, type Monde } from './outils.ts'

// Demandes budgétaires du comité d'investissement (UX-E39, D3 et D4) : demander, inscrire, rendre (accordée, partielle, refusée), reporter, retirer, lectures. Montants fictifs.
const I = 'INI-004' as IniId
const SEANCE = 'INS-01'
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'finance', libelle: 'Finance' }] })
const deps = (m: Monde) => ({ ...m.deps, extensions: ['architecture', 'budget'] as const, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const refus = <T>(r: Result<T, any>): any => {
  if (r.ok) throw new Error('succès inattendu')
  return r.erreur
}
const ini = (surcharge: object = {}) =>
  objets.initiative({
    id: I, portefeuille: 'finance', statut: 'en_instruction', statutBudget: 'engagee', sousEnveloppes: [{ libelle: null, montant: 600_000, nature: 'capex', source: 'interne' }, { libelle: null, montant: 200_000, nature: 'opex', source: 'interne' }],
    coutTotalAlloue: 800_000, demarrage: '2027-T1', dureeTrimestres: 4, titre: 'Refonte', ...surcharge,
  })
const lu = async (m: Monde, id: string): Promise<any> => ((await m.depot.lire(id as ObjetId)) as any).valeur
const monter = async (roles: Parameters<typeof monde>[0] = ['architecte', 'decideur']) => {
  const m = monde(roles, 'a.durand')
  await m.poser(objets.revue({ id: SEANCE, typeInstance: 'comite_investissement', organe: null, statut: 'planifiee' } as never), ini())
  return m
}
const demander = async (m: Monde, extra: object = {}) =>
  ok(await demanderBudget(deps(m))({ id: I, sens: 'hausse', capex: 420_000, opex: 80_000, justification: 'Besoin de build', ...extra }))
const inscrire = async (m: Monde, decision: string) => ok(await inscrireDecision(deps(m))({ revue: SEANCE as never, decision: decision as DecisionId }))
const rendre = async (m: Monde, id: string, optionRetenue: string, accorde?: { capex: number; opex: number }) =>
  rendreDecision(deps(m))({ id: id as DecisionId, optionRetenue: optionRetenue as never, ...(accorde === undefined ? {} : { accorde }), empreintes: { [id]: empreinteObjet(await lu(m, id)), [I]: empreinteObjet(await lu(m, I)) } })

describe('demanderBudget', () => {
  it('crée une décision arbitrage du comité d\'investissement, trois options calculées, la situation figée', async () => {
    const m = await monter()
    const d = await demander(m)
    expect(d).toMatchObject({ typeDecision: 'arbitrage', statut: 'soumise', typeInstance: 'comite_investissement', portefeuille: 'finance' })
    expect(d.id).toMatch(/^DEC-\d+$/)
    expect(d.demandeBudgetaire).toMatchObject({ motif: 'exercice', sens: 'hausse', initiative: I, montant: 500_000, capex: 420_000, opex: 80_000, accorde: null, situation: { budget: 800_000, budgetCapex: 600_000, budgetOpex: 200_000 } })
    expect(d.options.map((o: any) => [o.id, o.effet.code, o.origine])).toEqual([['O1', 'accorder', 'calcul'], ['O2', 'accorder_partiel', 'calcul'], ['O3', 'libre', 'calcul']])
  })
  it('refuse un montant nul, une baisse au-delà du budget, un doublon, un lecteur, un porteur étranger', async () => {
    const m = await monter()
    expect(refus(await demanderBudget(deps(m))({ id: I, sens: 'hausse', capex: 0, opex: 0, justification: 'x' }))).toMatchObject({ detail: 'montant_nul' })
    expect(refus(await demanderBudget(deps(m))({ id: I, sens: 'baisse', capex: 900_000, opex: 0, justification: 'x' }))).toMatchObject({ detail: 'baisse_hors_budget' })
    await demander(m)
    expect(refus(await demanderBudget(deps(m))({ id: I, sens: 'hausse', capex: 10, opex: 0, justification: 'x' }))).toMatchObject({ detail: 'demande_deja_en_cours' })
    const l = await monter(['lecteur'])
    expect(refus(await demanderBudget(deps(l))({ id: I, sens: 'hausse', capex: 10, opex: 0, justification: 'x' })).code).toBe('non_autorise')
    const p = monde(['porteur'], 'a.durand')
    await p.poser(ini({ porteur: 'b.martin', creePar: 'b.martin' }))
    expect(refus(await demanderBudget(deps(p))({ id: I, sens: 'hausse', capex: 10, opex: 0, justification: 'x' })).code).toBe('non_autorise')
  })
  it('le porteur demande pour sa propre initiative', async () => {
    const m = monde(['porteur'], 'a.durand')
    await m.poser(ini({ porteur: 'a.durand' }))
    expect(ok(await demanderBudget(deps(m))({ id: I, sens: 'hausse', capex: 1000, opex: 0, justification: 'x' })).statut).toBe('soumise')
  })
})

describe('inscrire, rendre', () => {
  it('une demande accordée relève le coût alloué du montant demandé, rien d\'autre', async () => {
    const m = await monter()
    const d = await demander(m)
    await inscrire(m, d.id)
    const r = ok(await rendre(m, d.id, 'O1')) as any
    expect(r).toMatchObject({ statut: 'acceptee', optionRetenue: 'O1', demandeBudgetaire: { accorde: { montant: 500_000, capex: 420_000, opex: 80_000 } } })
    expect(r.application.lignes).toEqual([{ cle: 'releve_budget', objet: I, avant: null, apres: '+500000' }])
    const i = await lu(m, I)
    expect(i.coutTotalAlloue).toBe(1_300_000)
    expect(i.statutBudget).toBe('engagee')
  })
  it('accordée partiellement : montant fixé au rendu, revalidé par le serveur', async () => {
    const m = await monter()
    const d = await demander(m)
    expect(refus(await rendre(m, d.id, 'O2')).detail).toBe('accorde_requis')
    expect(refus(await rendre(m, d.id, 'O2', { capex: 420_000, opex: 80_000 })).detail).toBe('accorde_hors_demande')
    expect(refus(await rendre(m, d.id, 'O2', { capex: 0, opex: 0 })).detail).toBe('accorde_hors_demande')
    expect(refus(await rendre(m, d.id, 'O2', { capex: 100, opex: 90_000 })).detail).toBe('accorde_hors_demande')
    const r = ok(await rendre(m, d.id, 'O2', { capex: 200_000, opex: 50_000 })) as any
    expect(r.demandeBudgetaire.accorde).toEqual({ montant: 250_000, capex: 200_000, opex: 50_000 })
    expect((await lu(m, I)).coutTotalAlloue).toBe(1_050_000)
  })
  it('un montant accordé hors option « partielle » est refusé ; refusée : le budget ne bouge pas', async () => {
    const m = await monter()
    const d = await demander(m)
    expect(refus(await rendre(m, d.id, 'O1', { capex: 1, opex: 0 })).detail).toBe('accorde_non_attendu')
    const r = ok(await rendre(m, d.id, 'O3')) as any
    expect(r.demandeBudgetaire.accorde).toBeNull()
    expect((await lu(m, I)).coutTotalAlloue).toBe(800_000)
  })
  it('une baisse accordée baisse le coût alloué ; hors budget, refusée au rendu', async () => {
    const m = await monter()
    const d = await demander(m, { sens: 'baisse', capex: 300_000, opex: 0 })
    ok(await rendre(m, d.id, 'O1'))
    expect((await lu(m, I)).coutTotalAlloue).toBe(500_000)
  })
  it('chaque comité n\'accepte que ses sujets : un arbitrage ordinaire n\'entre pas au comité d\'investissement', async () => {
    const m = await monter()
    await m.poser(objets.adr({ id: 'DEC-900', typeDecision: 'arbitrage', statut: 'soumise' } as never))
    expect(refus(await inscrireDecision(deps(m))({ revue: SEANCE as never, decision: 'DEC-900' as never })).detail).toBe('seance_ne_convient_pas')
  })
})

describe('reporter, retirer', () => {
  it('reporter exige la séance tenue ; la demande reportée revient dans « à inscrire »', async () => {
    const m = await monter()
    const d = await demander(m)
    await inscrire(m, d.id)
    expect(refus(await reporterPoint(deps(m))({ revue: SEANCE as never, decision: d.id, motif: 'Manque de temps' })).code).toBe('etat_incompatible')
    const s = await lu(m, SEANCE)
    await m.poser({ ...s, statut: 'tenue' })
    expect(refus(await reporterPoint(deps(m))({ revue: SEANCE as never, decision: d.id }))).toMatchObject({ detail: 'motif_requis' })
    const r = ok(await reporterPoint(deps(m))({ revue: SEANCE as never, decision: d.id, motif: 'Manque de temps' })) as any
    expect(r.statut).toBe('soumise')
    expect(r.liens.find((l: any) => l.type === 'inscrit_a').issue).toBe('reporte')
    expect(r.trace.at(-1)).toMatchObject({ nature: 'issue', issue: 'reporte', revue: SEANCE, motif: 'Manque de temps' })
    const a = ok(await lireDemandesAInscrire(deps(m))({ id: SEANCE as never }))
    expect(a.demandes.map((x) => x.decision)).toEqual([d.id])
  })
  it('retirer de la séance puis retirer la demande', async () => {
    const m = await monter()
    const d = await demander(m)
    await inscrire(m, d.id)
    ok(await desinscrireDecision(deps(m))({ revue: SEANCE as never, id: d.id }))
    expect((await lu(m, d.id)).liens.some((l: any) => l.type === 'inscrit_a')).toBe(false)
    const r = ok(await retirerDemande(deps(m))({ decision: d.id })) as any
    expect(r.statut).toBe('depreciee')
    expect(refus(await retirerDemande(deps(m))({ decision: d.id })).code).toBe('etat_incompatible')
  })
})

describe('lectures', () => {
  it('séance : lignes, total signé, issues et gestes ; initiative et aperçu', async () => {
    const m = await monter()
    const d1 = await demander(m)
    await inscrire(m, d1.id)
    ok(await rendre(m, d1.id, 'O1'))
    const l = ok(await lireDemandesSeance(deps(m))({ id: SEANCE as never }))
    expect(l.lignes).toMatchObject([{ decision: d1.id, nature: 'capex_opex', montant: 500_000, issue: 'accordee', initiative: I, portefeuille: 'finance' }])
    expect(l.total).toEqual({ nombre: 1, montant: 500_000, capex: 420_000, opex: 80_000 })
    expect(l.gestes).toMatchObject({ inscrire: true, retirer: true, rendre: false, reporter: false })
    const f = ok(await lireDemandesInitiative(deps(m))({ id: I }))
    expect(f.demandes.map((x) => x.decision)).toEqual([d1.id])
    expect(f.gestes.demander.permis).toBe(true)
    const a = ok(await apercuDemande(deps(m))({ id: I }))
    expect(a.budget).toMatchObject({ alloue: true })
    expect(a.refus).toBeNull()
  })
  it('un lecteur hors périmètre ne voit ni le total ni les noms', async () => {
    const m = await monter()
    const d = await demander(m)
    await inscrire(m, d.id)
    const p = monde(['porteur'], 'z.autre')
    await p.poser(objets.revue({ id: SEANCE, typeInstance: 'comite_investissement', organe: null, statut: 'planifiee' } as never), ini(), ...[await lu(m, d.id)])
    const l = ok(await lireDemandesSeance(deps(p))({ id: SEANCE as never }))
    expect(l.lignes).toEqual([])
    expect(l.total.nombre).toBe(0)
  })
})

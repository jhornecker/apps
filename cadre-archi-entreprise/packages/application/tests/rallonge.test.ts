/* eslint-disable @typescript-eslint/no-explicit-any -- objets lus du dépôt, relus par propriétés dans les assertions */
import { describe, expect, it } from 'vitest'
import type { DecisionId, IniId, ObjetId, Result } from '@cadre/domaine'
import { demanderRallonge, lireMontantsInitiative, ParametragePortefeuillesMemoire, releverConsomme, retirerDemande } from '../src/index.ts'
import { rendreDecision } from '../src/commandes/rendre-decision.ts'
import { empreinteObjet } from '../src/commandes/empreinte.ts'
import { definirOptionsDecision } from '../src/commandes/revues-options.ts'
import { rouvrirDecision } from '../src/commandes/rouvrir-decision.ts'
import { IdentiteMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Rallonge (UX-E36, étape C3) : demande, accord (l'enveloppe monte, le trimestre en dépassement reste figé), refus, retrait. Montants fictifs.
const I = 'INI-009' as IniId
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'finance', libelle: 'Finance' }] })
const deps = (m: Monde, extensions: readonly ('architecture' | 'budget')[] = ['architecture', 'budget']) => ({ ...m.deps, extensions, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const ini = (surcharge: object = {}) =>
  objets.initiative({
    id: I, portefeuille: 'finance', statut: 'en_instruction', statutBudget: 'engagee', sousEnveloppes: [{ libelle: null, montant: 100_000, nature: 'capex', source: 'interne' }],
    demarrage: '2026-T3', dureeTrimestres: 4, titre: 'INI-009', ...surcharge,
  })
const lu = async (m: Monde, id: string): Promise<any> => ((await m.depot.lire(id as ObjetId)) as any).valeur
const monter = async (roles: Parameters<typeof monde>[0] = ['architecte', 'decideur'], inis: object[] = [ini()]) => {
  const m = monde(roles, 'a.durand')
  await m.poser(objets.exercice({ portefeuilles: [{ portefeuille: 'finance', enveloppe: 2_400_000 }] }), ...(inis as never[]))
  return m
}
const lecture = async (m: Monde) => ok(await lireMontantsInitiative(deps(m))({ id: I, exercice: 'EXE-2027' as never })).complements.atterrissage
const enDepassement = async (m: Monde) => ok(await releverConsomme(deps(m))({ id: I, trimestre: '2026-T3', euros: 40_000 }))
const rendre = async (m: Monde, id: string, optionRetenue: 'O1' | 'O2') =>
  rendreDecision(deps(m))({ id: id as DecisionId, optionRetenue, empreintes: { [id]: empreinteObjet(await lu(m, id)), [I]: empreinteObjet(await lu(m, I)) } })

describe('demanderRallonge', () => {
  it('crée une décision arbitrage soumise au comité d\'investissement, avec deux options calculées et la situation figée', async () => {
    const m = await monter()
    await enDepassement(m)
    const d = ok(await demanderRallonge(deps(m))({ id: I, montant: 15_000, capex: 10_000, justification: 'Lot 2 plus lourd' }))
    expect(d).toMatchObject({ typeDecision: 'arbitrage', statut: 'soumise', typeInstance: 'comite_investissement' })
    expect(d.demandeBudgetaire).toMatchObject({ motif: 'rallonge', sens: 'hausse', initiative: I, montant: 15_000, capex: 10_000, opex: 5_000, situation: { budget: 100_000, atterrissage: 115_000, ecart: 15_000 } })
    expect(d.options.map((o) => [o.id, o.effet?.code, o.origine])).toEqual([['O1', 'accorder', 'calcul'], ['O2', 'libre', 'calcul']])
    expect(d.liens).toMatchObject([{ type: 'decide_pour', cible: I, bloquant: false }])
    const l = await lecture(m)
    expect(l.rallonge).toMatchObject({ decision: d.id, statut: 'soumise', montant: 15_000, budgetSiAccordee: 115_000 })
    expect(l.gestes.demanderRallonge).toEqual({ permis: false, raison: 'rallonge_deja_demandee' })
    expect(l.gestes.retirerRallonge.permis).toBe(true)
  })

  it('refuse sans dépassement, une seconde demande ouverte, une initiative étrangère', async () => {
    const m = await monter()
    expect(await demanderRallonge(deps(m))({ id: I, montant: 5, capex: 5, justification: 'x' })).toMatchObject({ ok: false, erreur: { detail: 'sans_depassement' } })
    await enDepassement(m)
    ok(await demanderRallonge(deps(m))({ id: I, montant: 15_000, capex: 15_000, justification: 'x' }))
    expect(await demanderRallonge(deps(m))({ id: I, montant: 1_000, capex: 0, justification: 'y' })).toMatchObject({ ok: false, erreur: { detail: 'rallonge_deja_demandee' } })
    const autre = await monter(['porteur'], [ini()])
    await enDepassement(await monter())
    expect(await demanderRallonge(deps(autre))({ id: I, montant: 1, capex: 0, justification: 'x' })).toMatchObject({ ok: false })
  })
})

describe('rallonge accordée', () => {
  it('relève l\'enveloppe (100 → 115) sans réécrire le trimestre en dépassement : atterrissage 115, écart 0, restants inchangés', async () => {
    const m = await monter()
    await enDepassement(m)
    const d = ok(await demanderRallonge(deps(m))({ id: I, montant: 15_000, capex: 10_000, justification: 'Lot 2 plus lourd' }))
    ok(await rendre(m, d.id, 'O1'))
    const i = await lu(m, I)
    expect(i.sousEnveloppes.filter((s: any) => s.rallonge === d.id).map((s: any) => [s.nature, s.montant, s.couvre])).toEqual([['capex', 10_000, ['2026-T3']], ['opex', 5_000, ['2026-T3']]])
    const l = await lecture(m)
    expect(l).toMatchObject({ budget: 115_000, atterrissage: 115_000, ecart: 0 })
    expect(l.trimestres.map((t) => [t.trimestre, t.prevu])).toEqual([['2026-T3', 25_000], ['2026-T4', 25_000], ['2027-T1', 25_000], ['2027-T2', 25_000]])
    expect((await lu(m, d.id)).application.lignes).toMatchObject([{ cle: 'releve_budget', objet: I, apres: '+15000' }])
    expect(l.etaler).toBeNull()
  })

  it('avec un coût alloué posé, il monte du montant accordé (règle d\'ajustement)', async () => {
    const m = await monter(undefined, [ini({ coutTotalAlloue: 90_000 })])
    ok(await releverConsomme(deps(m))({ id: I, trimestre: '2026-T3', euros: 40_000 }))
    const d = ok(await demanderRallonge(deps(m))({ id: I, montant: 20_000, capex: 20_000, justification: 'x' }))
    ok(await rendre(m, d.id, 'O1'))
    expect((await lu(m, I)).coutTotalAlloue).toBe(110_000)
  })

  it('refus du comité (O2) : rien n\'est écrit sur l\'initiative', async () => {
    const m = await monter()
    await enDepassement(m)
    const d = ok(await demanderRallonge(deps(m))({ id: I, montant: 15_000, capex: 15_000, justification: 'x' }))
    const avant = empreinteObjet(await lu(m, I))
    ok(await rendre(m, d.id, 'O2'))
    expect(empreinteObjet(await lu(m, I))).toBe(avant)
    expect((await lu(m, d.id)).statut).toBe('acceptee')
  })

  it('sans exercice budgétaire : la rallonge relève directement l\'enveloppe (sous-enveloppes et coût alloué), atterrissage 115 écart 0', async () => {
    const m = monde(['architecte', 'decideur'], 'a.durand')
    await m.poser(ini({ coutTotalAlloue: 100_000 }))
    ok(await releverConsomme(deps(m))({ id: I, trimestre: '2026-T3', euros: 40_000 }))
    const d = ok(await demanderRallonge(deps(m))({ id: I, montant: 15_000, capex: 15_000, justification: 'x' }))
    expect(d.demandeBudgetaire?.situation).toMatchObject({ budget: 100_000, atterrissage: 115_000, ecart: 15_000 })
    ok(await rendre(m, d.id, 'O1'))
    const i = await lu(m, I)
    expect(i.coutTotalAlloue).toBe(115_000)
    expect(i.sousEnveloppes.some((s: any) => s.rallonge === d.id && s.montant === 15_000)).toBe(true)
  })
})

describe('retirerDemande', () => {
  it('une demande non rendue passe dépréciée avec le motif « Demande retirée »', async () => {
    const m = await monter()
    await enDepassement(m)
    const d = ok(await demanderRallonge(deps(m))({ id: I, montant: 15_000, capex: 15_000, justification: 'x' }))
    ok(await retirerDemande(deps(m))({ decision: d.id }))
    expect((await lu(m, d.id)).statut).toBe('depreciee')
    expect((await lecture(m)).gestes.demanderRallonge.permis).toBe(true)
  })
})

describe('garde-fous de la relecture (UX-E36)', () => {
  const comme = (m: Monde, id: string, ...roles: string[]) => ({ ...deps(m), identite: IdentiteMemoire.avecRoles(id, ...(roles as never[])) })

  it('un porteur étranger ne retire pas la rallonge d\'une autre initiative ; le porteur de la sienne, oui, même en cours', async () => {
    const m = await monter(['architecte', 'decideur'], [ini({ porteur: { annuaire: 'm.martin' }, statut: 'en_realisation' })])
    await enDepassement(m)
    const d = ok(await demanderRallonge(deps(m))({ id: I, montant: 15_000, capex: 15_000, justification: 'x' }))
    expect(await retirerDemande(comme(m, 'x.etranger', 'porteur'))({ decision: d.id })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    ok(await retirerDemande(comme(m, 'm.martin', 'porteur'))({ decision: d.id }))
    expect((await lu(m, d.id)).statut).toBe('depreciee')
  })

  it('un porteur d\'initiative en cours relève et demande une rallonge (même règle que les gestes de lecture)', async () => {
    const m = await monter(['architecte', 'decideur'], [ini({ porteur: { annuaire: 'm.martin' }, statut: 'en_realisation' })])
    const porteur = comme(m, 'm.martin', 'porteur')
    ok(await releverConsomme(porteur)({ id: I, trimestre: '2026-T3', euros: 40_000 }))
    ok(await demanderRallonge(porteur)({ id: I, montant: 15_000, capex: 15_000, justification: 'x' }))
  })

  it('l\'effet « rallonge » ne se pose pas sur un autre arbitrage, et les options d\'une rallonge sont figées', async () => {
    const m = await monter()
    await enDepassement(m)
    const d = ok(await demanderRallonge(deps(m))({ id: I, montant: 15_000, capex: 15_000, justification: 'x' }))
    const options = [{ id: 'O1', titre: 'a', effet: { code: 'accorder', initiative: I, jours: null, trimestres: null, montant: 999_999, capex: 0 } }, { titre: 'b' }]
    expect(await definirOptionsDecision(deps(m) as never)({ decision: d.id, options } as never)).toMatchObject({ ok: false, erreur: { detail: 'options_de_demande_figees' } })
  })

  it('une rallonge accordée ne se rouvre pas (l\'enveloppe monterait deux fois)', async () => {
    const m = await monter()
    await enDepassement(m)
    const d = ok(await demanderRallonge(deps(m))({ id: I, montant: 15_000, capex: 15_000, justification: 'x' }))
    ok(await rendre(m, d.id, 'O1'))
    expect(await rouvrirDecision(deps(m))({ decision: d.id, motif: 'Encore' })).toMatchObject({ ok: false, erreur: { detail: 'demande_non_reouvrable' } })
  })
})

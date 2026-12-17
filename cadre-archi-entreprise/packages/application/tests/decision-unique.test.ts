import type { DecisionId, ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { rouvrirDecision } from '../src/commandes/rouvrir-decision.ts'
import { definirCriteresDecision, definirOptionsDecision } from '../src/commandes/revues-options.ts'
import { redigerBrouillonDecision, soumettreDecision } from '../src/index.ts'
import { rattacherDecisionRevue } from '../src/commandes/rattacher-decision-revue.ts'
import { monde, objets } from './outils.ts'

// UX-E36 étape 4 : décision unique (critères libres, deux options au moins, figée, rouvrir).

const ADR = 'ADR-001' as DecisionId
const DEUX = [{ id: 'O1', titre: 'Option 1', recommandee: false, effet: null }, { id: 'O2', titre: 'Option 2', recommandee: false, effet: null }]
interface Relue { statut: string; criteres: { valeurs: Record<string, string> }[]; compteurCriteres: number }
const relu = async (m: ReturnType<typeof monde>, id = ADR) => ((await m.depot.lire(id as unknown as ObjetId)) as unknown as { valeur: Relue }).valeur
const deps = (m: ReturnType<typeof monde>) => m.deps as never

describe('critères libres d\'une décision', () => {
  it('crée, renomme, retire et borne à 12', async () => {
    const m = monde(['architecte']); await m.poser(objets.adr({ typeDecision: 'arbitrage', statut: 'brouillon', options: DEUX, compteurOptions: 2 }))
    const r = await definirCriteresDecision(deps(m))({ decision: ADR, criteres: [{ libelle: 'Coût', valeurs: { O1: '10 k€', O2: '20 k€' } }, { libelle: 'Délai' }] })
    expect(r.ok).toBe(true)
    expect((await relu(m)).criteres).toMatchObject([{ id: 'C1', libelle: 'Coût', origine: 'personne', valeurs: { O1: '10 k€' } }, { id: 'C2', libelle: 'Délai' }])
    const renomme = await definirCriteresDecision(deps(m))({ decision: ADR, criteres: [{ id: 'C2', libelle: 'Délai de mise en œuvre' }] })
    expect(renomme.ok).toBe(true)
    expect((await relu(m)).criteres).toHaveLength(1)
    expect((await relu(m)).compteurCriteres).toBe(2)
    const trop = Array.from({ length: 13 }, (_, k) => ({ libelle: `Critère ${String(k)}` }))
    expect(await definirCriteresDecision(deps(m))({ decision: ADR, criteres: trop })).toMatchObject({ ok: false })
  })
  it('refuse deux critères du même libellé et une valeur sur une option inconnue', async () => {
    const m = monde(['architecte']); await m.poser(objets.adr({ typeDecision: 'adr', statut: 'brouillon', options: DEUX, compteurOptions: 2 }))
    expect(await definirCriteresDecision(deps(m))({ decision: ADR, criteres: [{ libelle: 'Coût' }, { libelle: 'coût' }] })).toMatchObject({ ok: false, erreur: { code: 'critere_libelle_double' } })
    expect(await definirCriteresDecision(deps(m))({ decision: ADR, criteres: [{ libelle: 'Coût', valeurs: { O9: 'x' } }] })).toMatchObject({ ok: false, erreur: { detail: 'option_inconnue' } })
  })
  it('la colonne « Aujourd\'hui » (AUJ) se saisit, les retours à la ligne sont gardés, et AUJ survit au retrait d\'une option', async () => {
    const m = monde(['architecte']); await m.poser(objets.adr({ typeDecision: 'adr', statut: 'brouillon', options: [...DEUX, { id: 'O3', titre: 'Option 3', recommandee: false, effet: null }], compteurOptions: 3 }))
    const r = await definirCriteresDecision(deps(m))({ decision: ADR, criteres: [{ libelle: 'Coût', valeurs: { AUJ: 'Rien\r\nà la main', O1: 'a', O3: 'c' } }] })
    expect(r.ok).toBe(true)
    expect((await relu(m)).criteres[0]?.valeurs).toEqual({ AUJ: 'Rien\nà la main', O1: 'a', O3: 'c' })
    await definirOptionsDecision(deps(m))({ decision: ADR, options: [{ id: 'O1' as never, titre: 'Option 1' }, { id: 'O2' as never, titre: 'Option 2' }] })
    expect((await relu(m)).criteres[0]?.valeurs).toEqual({ AUJ: 'Rien\nà la main', O1: 'a' })
    expect(await definirCriteresDecision(deps(m))({ decision: ADR, criteres: [{ libelle: 'Coût', valeurs: { O1: 'x'.repeat(601) } }] })).toMatchObject({ ok: false })
  })
  it('retirer une option retire ses valeurs', async () => {
    const m = monde(['architecte']); await m.poser(objets.adr({ typeDecision: 'arbitrage', statut: 'brouillon', options: [...DEUX, { id: 'O3', titre: 'Option 3', recommandee: false, effet: null }], compteurOptions: 3 }))
    await definirCriteresDecision(deps(m))({ decision: ADR, criteres: [{ libelle: 'Coût', valeurs: { O1: 'a', O3: 'c' } }] })
    const r = await definirOptionsDecision(deps(m))({ decision: ADR, options: [{ id: 'O1' as never, titre: 'Option 1' }, { id: 'O2' as never, titre: 'Option 2' }] })
    expect(r.ok).toBe(true)
    expect((await relu(m)).criteres[0]?.valeurs).toEqual({ O1: 'a' })
  })
  it('refusés sur une porte', async () => {
    const m = monde(['architecte']); await m.poser(objets.adr({ typeDecision: 'porte', statut: 'brouillon', options: DEUX, compteurOptions: 2 }))
    expect(await definirCriteresDecision(deps(m))({ decision: ADR, criteres: [{ libelle: 'Coût' }] })).toMatchObject({ ok: false })
  })
})

describe('deux options au moins et décision figée', () => {
  it('proposer refuse sous deux options ; accepte à deux', async () => {
    const m = monde(['architecte']); await m.poser(objets.adr({ typeDecision: 'adr', statut: 'brouillon', corps: 'x', options: [DEUX[0]], compteurOptions: 1 }))
    expect(await soumettreDecision(m.deps)({ id: ADR })).toMatchObject({ ok: false, erreur: { detail: 'options_insuffisantes' } })
    await definirOptionsDecision(deps(m))({ decision: ADR, options: [{ id: 'O1' as never, titre: 'Option 1' }, { titre: 'Option 2' }] })
    expect((await soumettreDecision(m.deps)({ id: ADR })).ok).toBe(true)
  })
  it('une fois proposée, on ne descend pas sous deux options', async () => {
    const m = monde(['architecte']); await m.poser(objets.adr({ typeDecision: 'arbitrage', statut: 'soumise', corps: 'x', options: DEUX, compteurOptions: 2 }))
    expect(await definirOptionsDecision(deps(m))({ decision: ADR, options: [{ id: 'O1' as never, titre: 'Option 1' }] })).toMatchObject({ ok: false, erreur: { detail: 'options_insuffisantes' } })
  })
  it.each(['acceptee', 'rejetee', 'remplacee', 'depreciee'] as const)('figée (%s) : options et critères refusés', async (statut) => {
    const m = monde(['architecte']); await m.poser(objets.adr({ typeDecision: 'adr', statut, corps: 'x', options: DEUX, compteurOptions: 2 }))
    expect(await definirCriteresDecision(deps(m))({ decision: ADR, criteres: [{ libelle: 'Coût' }] })).toMatchObject({ ok: false, erreur: { code: 'decision_figee' } })
    expect(await definirOptionsDecision(deps(m))({ decision: ADR, options: [{ id: 'O1' as never, titre: 'Option 1' }, { id: 'O2' as never, titre: 'Option 2' }, { titre: 'Option 3' }] })).toMatchObject({ ok: false, erreur: { code: 'decision_figee' } })
  })
})

describe('rouvrir une décision rendue', () => {
  it('crée un brouillon lié par « remplace », avec options et critères repris', async () => {
    const m = monde(['architecte']); await m.poser(objets.adr({ typeDecision: 'adr', statut: 'acceptee', corps: 'x', options: DEUX, compteurOptions: 2, optionRetenue: 'O1', criteres: [{ id: 'C1', libelle: 'Coût', origine: 'personne', valeurs: {} }], compteurCriteres: 1 }))
    const r = await rouvrirDecision(m.deps)({ decision: ADR, motif: 'Fait nouveau' })
    expect(r.ok).toBe(true)
    const nouvelle = r.ok ? r.valeur : null
    expect(nouvelle).toMatchObject({ statut: 'brouillon', optionRetenue: null, compteurCriteres: 1 })
    expect(nouvelle?.liens).toContainEqual({ type: 'remplace', cible: ADR })
    expect((await relu(m)).statut).toBe('acceptee')
    expect(await rouvrirDecision(m.deps)({ decision: ADR, motif: 'Encore' })).toMatchObject({ ok: false, erreur: { detail: 'reouverture_deja_ouverte' } })
  })
  it('refuse une décision non rendue et une porte', async () => {
    const m = monde(['architecte']); await m.poser(objets.adr({ typeDecision: 'adr', statut: 'soumise', corps: 'x' }))
    expect(await rouvrirDecision(m.deps)({ decision: ADR, motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('rattacher une décision de porte à une revue (UX-E36 étape 6)', () => {
  const porteLibre = (extra: object = {}) => objets.adr({ typeDecision: 'porte', statut: 'brouillon', corps: 'x', options: [], compteurOptions: 0, liens: [], ...extra })
  const iniAvecRevue = (extra: object = {}) => objets.initiative({ revues: [{ id: 'INI-001-E1', type: 'a', creeLe: '2026-11-20', creePar: 'a.durand' }], compteurRevues: 1, ...extra })
  it('pose le lien « franchit » et l\'option O1, sans toucher au reste', async () => {
    const m = monde(['architecte']); await m.poser(porteLibre(), iniAvecRevue())
    const r = await rattacherDecisionRevue(deps(m))({ decision: ADR, revue: 'INI-001-E1' as never })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    expect((await relu(m)).statut).toBe('brouillon')
    expect(r.ok && r.valeur.liens).toContainEqual({ type: 'franchit', cible: 'INI-001', revue: 'INI-001-E1', issue: null })
    expect(r.ok && r.valeur.options.map((o) => o.id)).toEqual(['O1'])
  })
  it('refuse une porte rendue, une revue déjà servie par une décision ouverte, et un ADR', async () => {
    const m = monde(['architecte']); await m.poser(porteLibre({ statut: 'acceptee', optionRetenue: 'O1' }), iniAvecRevue())
    expect(await rattacherDecisionRevue(deps(m))({ decision: ADR, revue: 'INI-001-E1' as never })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const m2 = monde(['architecte'])
    await m2.poser(porteLibre(), porteLibre({ id: 'DEC-090', liens: [{ type: 'franchit', cible: 'INI-001', revue: 'INI-001-E1', issue: null }] }), iniAvecRevue())
    expect(await rattacherDecisionRevue(deps(m2))({ decision: ADR, revue: 'INI-001-E1' as never })).toMatchObject({ ok: false, erreur: { detail: 'decision_deja_proposee' } })
    const m3 = monde(['architecte']); await m3.poser(objets.adr({ typeDecision: 'adr', statut: 'brouillon' }), iniAvecRevue())
    expect(await rattacherDecisionRevue(deps(m3))({ decision: ADR, revue: 'INI-001-E1' as never })).toMatchObject({ ok: false, erreur: { detail: 'rattachement_porte_seulement' } })
  })
  it('un porteur ne rattache que la porte qui vise déjà son initiative', async () => {
    const lien = [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }]
    const m = monde(['porteur'], 'm.martin'); await m.poser(porteLibre({ liens: [{ ...lien[0], cible: 'INI-002' }] }), iniAvecRevue({ porteur: { annuaire: 'm.martin' } }))
    expect(await rattacherDecisionRevue(deps(m))({ decision: ADR, revue: 'INI-001-E1' as never })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const m2 = monde(['porteur'], 'm.martin'); await m2.poser(porteLibre({ liens: lien }), iniAvecRevue({ porteur: { annuaire: 'm.martin' } }))
    expect((await rattacherDecisionRevue(deps(m2))({ decision: ADR, revue: 'INI-001-E1' as never })).ok).toBe(true)
  })
  it('plus de création d\'une porte sans revue', async () => {
    const m = monde(['architecte'])
    expect(await redigerBrouillonDecision(m.deps)({ typeDecision: 'porte', titre: 'x', decideur: 'DSI' })).toMatchObject({ ok: false, erreur: { detail: 'porte_sans_revue' } })
  })
})

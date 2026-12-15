import type { DecisionId, ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { rouvrirDecision } from '../src/commandes/rouvrir-decision.ts'
import { definirCriteresDecision, definirOptionsDecision } from '../src/commandes/revues-options.ts'
import { soumettreDecision } from '../src/index.ts'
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

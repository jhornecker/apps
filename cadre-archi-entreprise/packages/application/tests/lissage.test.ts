import { describe, expect, it } from 'vitest'
import type { Objet, ScnId } from '@cadre/domaine'
import { AssistantFactice, lireLissage, ParametragePortefeuillesMemoire, proposerDecisionLissage, proposerPlacementLisse } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const SCN = 'SCN-001' as ScnId
const ACTIVE = ['architecture', 'capacite'] as const
const PARAM = { portefeuilles: [{ code: 'digital', libelle: 'Digital', enveloppeSquads: 1, gabarits: [{ code: 'sq', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 880000 }] }] }
const JH_DEV_TRIM = 44 // un dev pendant un trimestre

const ini = (n: number, dev: number, extra: object = {}): Objet =>
  objets.initiative({ id: `INI-00${String(n)}`, portefeuille: 'digital', statut: 'en_instruction', priorite: 'p2', chargeJh: dev * JH_DEV_TRIM * 2, ...extra })

const base = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  // Quatre initiatives de 6 dev pendant 2 trimestres, toutes placées au même trimestre : le pic dépasse l'extension d'une squad (7).
  await m.poser(
    ini(1, 6, { priorite: 'p1', rang: 1, dateSouhaitee: '2027-T1' }), ini(2, 6, { dateSouhaitee: '2027-T1' }), ini(3, 6, { dateSouhaitee: '2027-T1' }), ini(4, 6),
    objets.scenario({ titre: 'Départ simultané', placements: ['INI-001', 'INI-002', 'INI-003', 'INI-004'].map((lot) => ({ lot, debut: '2027-T1', duree: 2 })) }),
  )
  return { m, deps: { ...m.deps, portefeuilles: new ParametragePortefeuillesMemoire(PARAM), extensions: ACTIVE } }
}

describe('lireLissage (F04)', () => {
  it('lisse le portefeuille sur les squads fixes et calcule le dimensionnement stable, sans rien écrire', async () => {
    const { m, deps } = await base(['lecteur'])
    const r = await lireLissage(deps)({ scenario: SCN })
    expect(r.ok && r.valeur.squads).toBe(1)
    expect(r.ok && r.valeur.stats).toMatchObject({ squadsAuPicSimultane: 5, horsTolerance: expect.any(Number) })
    expect(r.ok && r.valeur.lots.map((l) => l.cle)).toEqual(['INI-001', 'INI-002', 'INI-003', 'INI-004'])
    // la P1 d'abord, jamais avant sa date souhaitée
    expect(r.ok && r.valeur.lots.find((l) => l.cle === 'INI-001')?.retard).toBe(0)
    expect(r.ok && r.valeur.stable.squads).toBeLessThan(5)
    expect(r.ok && r.valeur.stable.squads).toBeGreaterThanOrEqual(1)
    expect((await m.depot.lister('scenario')).length).toBe(1)
  })
  it('un nombre de squads plus grand réduit les retards ; la tolérance se règle', async () => {
    const { deps } = await base(['lecteur'])
    const un = await lireLissage(deps)({ scenario: SCN, squads: 1 })
    const quatre = await lireLissage(deps)({ scenario: SCN, squads: 4 })
    expect(un.ok && quatre.ok && quatre.valeur.stats.retardMax).toBeLessThan(un.ok ? un.valeur.stats.retardMax : 0)
    const large = await lireLissage(deps)({ scenario: SCN, tolerance: 8 })
    expect(large.ok && large.valeur.stable.squads).toBe(1)
    expect(await lireLissage(deps)({ scenario: SCN, squads: 0 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lireLissage(deps)({ scenario: 'SCN-404' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('extension inactive : refusé', async () => {
    const { deps } = await base()
    expect(await lireLissage({ ...deps, extensions: ['architecture'] })({ scenario: SCN })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'capacite' } })
  })
  it('respecte les dépendances déclarées entre lots du portefeuille', async () => {
    const m = monde()
    await m.poser(
      ini(1, 2, { lots: [{ id: 'INI-001-L1', titre: 'a', statut: 'a_planifier', chargeJh: 2 * 44 * 2 }, { id: 'INI-001-L2', titre: 'b', statut: 'a_planifier', chargeJh: 2 * 44 * 2, liens: [{ type: 'depend_de', cible: 'INI-001-L1', nature: 'fin_debut', criticite: 'bloquante' }] }], compteurLots: 2, chargeJh: null }),
      objets.scenario({ placements: [{ lot: 'INI-001-L1', debut: '2027-T1', duree: 2 }, { lot: 'INI-001-L2', debut: '2027-T1', duree: 2 }] }),
    )
    const deps = { ...m.deps, portefeuilles: new ParametragePortefeuillesMemoire(PARAM), extensions: ACTIVE }
    const r = await lireLissage(deps)({ scenario: SCN, squads: 3 })
    const debuts = Object.fromEntries((r.ok ? r.valeur.lots : []).map((l) => [l.cle, l.debut]))
    // l'horloge de test est au 29 novembre 2026 : le premier trimestre possible est 2026-T4 ; L1 dure deux trimestres, L2 démarre après
    expect(debuts['INI-001-L1']).toBe('2026-T4')
    expect(debuts['INI-001-L2']).toBe('2027-T2')
  })
})

describe('proposerPlacementLisse (F04)', () => {
  it('crée un nouveau scénario « Lissé » en brouillon et ne touche jamais le scénario source', async () => {
    const { m, deps } = await base()
    const avant = JSON.stringify(await m.depot.lire(SCN))
    const r = await proposerPlacementLisse(deps)({ scenario: SCN, squads: 2 })
    expect(r.ok && r.valeur.scenario).toMatchObject({ statut: 'brouillon', portefeuille: 'digital', eluPar: null })
    expect(r.ok && r.valeur.scenario.titre).toBe('Lissé · Départ simultané')
    expect(r.ok && r.valeur.scenario.placements).toHaveLength(4)
    expect(r.ok && r.valeur.scenario.squads).toHaveLength(1) // 2 squads : l'enveloppe en a 1, une est engagée
    expect(r.ok && r.valeur.scenario.squads[0]).toMatchObject({ code: 'L1', pretePar: null })
    expect(JSON.stringify(await m.depot.lire(SCN))).toBe(avant)
    expect((await m.depot.lister('scenario')).length).toBe(2)
    // comparable aux autres : lisible comme tout scénario
    const lissage = await lireLissage(deps)({ scenario: r.ok ? r.valeur.scenario.id : SCN, squads: 2 })
    expect(lissage.ok && lissage.valeur.stats.horsTolerance).toBe(r.ok ? r.valeur.stats.horsTolerance : -1)
  })
  it('déterministe : deux demandes identiques donnent les mêmes placements', async () => {
    const { deps } = await base()
    const a = await proposerPlacementLisse(deps)({ scenario: SCN })
    const b = await proposerPlacementLisse(deps)({ scenario: SCN })
    expect(a.ok && b.ok && JSON.stringify(a.valeur.scenario.placements)).toBe(b.ok ? JSON.stringify(b.valeur.scenario.placements) : '')
  })
  it('nomme les lots hors tolérance sans les refuser', async () => {
    const { deps } = await base()
    const r = await proposerPlacementLisse(deps)({ scenario: SCN, squads: 1, tolerance: 0 })
    expect(r.ok && r.valeur.horsTolerance.length).toBeGreaterThan(0)
    expect(r.ok && r.valeur.scenario.placements).toHaveLength(4)
  })
  it('réservé à l\'architecte, extension requise', async () => {
    const { deps } = await base(['porteur'])
    expect(await proposerPlacementLisse(deps)({ scenario: SCN })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'proposerPlacementLisse' } })
  })
})

describe('proposerDecisionLissage (F04, L\'IA rédige la décision)', () => {
  it('crée la décision de planification en brouillon avec les faits calculés ; sans assistant, mode indisponible', async () => {
    const { deps } = await base()
    const lisse = await proposerPlacementLisse(deps)({ scenario: SCN, squads: 1 })
    const id = lisse.ok ? lisse.valeur.scenario.id : SCN
    const r = await proposerDecisionLissage(deps)({ scenario: id })
    expect(r.ok && r.valeur).toMatchObject({ mode: 'indisponible', decision: { typeDecision: 'planification', statut: 'brouillon', portefeuille: 'digital' } })
    expect(r.ok && r.valeur.decision.corps).toContain('## Faits calculés')
    expect(r.ok && r.valeur.decision.corps).toMatch(/INI-00\d · .* : souhaité 2027-T1, placé 2027-T\d/)
    expect(r.ok && r.valeur.decision.corps).not.toContain('Explication des décalages')
  })
  it('avec un assistant : l\'explication est un brouillon tracé (generePar assistant), les faits restent ceux du code', async () => {
    const { deps } = await base()
    const assistant = new AssistantFactice([JSON.stringify({ explication: 'Les lots P2 démarrent plus tard : brouillon à relire.' })])
    const lisse = await proposerPlacementLisse(deps)({ scenario: SCN, squads: 1 })
    const r = await proposerDecisionLissage({ ...deps, assistant })({ scenario: lisse.ok ? lisse.valeur.scenario.id : SCN })
    expect(r.ok && r.valeur).toMatchObject({ mode: 'propose', decision: { generePar: 'assistant' } })
    expect(r.ok && r.valeur.decision.corps).toContain('## Explication des décalages')
    expect(r.ok && r.valeur.decision.corps).toContain('brouillon à relire')
    expect(r.ok && r.valeur.decision.corps).toContain('## Faits calculés')
  })
  it('une sortie invalide de l\'assistant est refusée, une proposition déjà ouverte n\'est pas doublée', async () => {
    const { deps } = await base()
    const mauvais = new AssistantFactice(['pas du JSON'])
    expect(await proposerDecisionLissage({ ...deps, assistant: mauvais })({ scenario: SCN })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await proposerDecisionLissage(deps)({ scenario: SCN })).toMatchObject({ ok: true })
    expect(await proposerDecisionLissage(deps)({ scenario: SCN })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'election_deja_proposee' } })
  })
})

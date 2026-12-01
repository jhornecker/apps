import { describe, expect, it } from 'vitest'
import { chargerLots, GabaritSquad, PARAMETRES_CAF_PAR_DEFAUT, repartirParSquad, suiteDeTrimestres, type EntreeRepartition, type InitiativeCapacite } from '../src/index.ts'

const P = PARAMETRES_CAF_PAR_DEFAUT
const DIGITAL = GabaritSquad.parse({ code: 'squad_digital', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 880000, coutExtensionPersonneAn: 100000 })
const T = suiteDeTrimestres('2027-T1', 8)
// 44 jh = 1 dev sur un trimestre ; une squad compte 5 personnes (nominal) à 7 (étendue).
const ini = (id: string, charge: number | null, extra: Partial<InitiativeCapacite> = {}): InitiativeCapacite => ({
  id, titre: `Initiative ${id}`, statut: 'en_instruction', priorite: 'p2', rang: null, taille: null, chargeJh: charge, confiance: 'moyenne', accompagnementPct: null, lots: [], ...extra,
})
const entree = (initiatives: InitiativeCapacite[], placements: EntreeRepartition['placements'], extra: Partial<EntreeRepartition> = {}): EntreeRepartition => ({
  trimestres: T, parametres: P, gabarits: [DIGITAL], enveloppe: 2, squads: [], prets: [], lots: chargerLots(initiatives, P, null), placements, scenarioElu: false, liens: [], ...extra,
})
const sur = (ids: readonly string[], debut = '2027-T1', duree = 4): EntreeRepartition['placements'] => Object.fromEntries(ids.map((i) => [i, { debut, duree }]))

describe('repartirParSquad (L5-E01b)', () => {
  it('une ligne par squad de l’enveloppe ; chaque lot va à une squad', () => {
    const r = repartirParSquad(entree([ini('INI-001', 880), ini('INI-002', 440)], { 'INI-001': { debut: '2027-T1', duree: 4 }, 'INI-002': { debut: '2027-T2', duree: 2 } }))
    expect(r.lignes.map((l) => l.code)).toEqual(['S1', 'S2'])
    expect(r.lignes[0]?.blocs.map((b) => b.cle)).toEqual(['INI-001'])
    expect(r.lignes[1]?.blocs.map((b) => b.cle)).toEqual(['INI-002'])
    expect(r.horsCapacite).toEqual([])
  })
  it('l’occupation est la charge sur la capacité nominale de la fenêtre', () => {
    const r = repartirParSquad(entree([ini('INI-001', 880)], sur(['INI-001'])))
    // 880 jh sur 4 trimestres = 5 dev ; fenêtre de 8 trimestres : 4 × 5 / (8 × 5).
    expect(r.lignes[0]?.occupation).toBe(0.5)
    expect(r.lignes[0]?.parTrimestre[0]).toMatchObject({ charge: 5, nominal: 5, etat: 'nominal' })
    expect(r.lignes[1]?.occupation).toBe(0)
  })
  it('au-delà du nominal une squad s’étend ; au-delà de l’extension, le lot est hors capacité', () => {
    const etendu = repartirParSquad(entree([ini('INI-001', 1056)], sur(['INI-001']), { enveloppe: 1 }))
    expect(etendu.lignes[0]?.parTrimestre[0]?.etat).toBe('etendu')
    expect(etendu.horsCapacite).toEqual([])
    const trop = repartirParSquad(entree([ini('INI-001', 1500)], sur(['INI-001']), { enveloppe: 1 }))
    expect(trop.lignes[0]?.blocs).toEqual([])
    expect(trop.horsCapacite.map((b) => [b.cle, b.cause])).toEqual([['INI-001', 'capacite']])
  })
  it('les moins prioritaires sortent en premier ; une P1 classée passe avant', () => {
    const r = repartirParSquad(entree([ini('INI-001', 1056, { priorite: 'p3' }), ini('INI-002', 1056, { priorite: 'p1', rang: 1 })], sur(['INI-001', 'INI-002']), { enveloppe: 1 }))
    expect(r.lignes[0]?.blocs.map((b) => b.cle)).toEqual(['INI-002'])
    expect(r.horsCapacite.map((b) => b.cle)).toEqual(['INI-001'])
  })
  it('cause « capacité » quand le total dépasse l’extension, « fragmentation » quand il tient mais qu’aucune squad seule n’a la place', () => {
    // 2 squads étendues = 14. Trois lots de 6 = 18 : la capacité manque.
    expect(repartirParSquad(entree([ini('INI-001', 1056), ini('INI-002', 1056), ini('INI-003', 1056)], sur(['INI-001', 'INI-002', 'INI-003']))).horsCapacite.map((b) => b.cause)).toEqual(['capacite'])
    // 3 squads étendues = 21. Quatre lots de 5 = 20 ≤ 21 mais chaque squad n’accueille qu’un lot (5 + 5 > 7) : le quatrième est fragmenté.
    const h = repartirParSquad(entree([1, 2, 3, 4].map((n) => ini(`INI-00${String(n)}`, 880)), sur(['INI-001', 'INI-002', 'INI-003', 'INI-004']), { enveloppe: 3 }))
    expect(h.horsCapacite.map((b) => b.cause)).toEqual(['fragmentation'])
  })
  it('relais : un lot qui dépend d’un lot porté par une autre squad porte « relais ← lot » ; sur la même squad, aucun', () => {
    const r = repartirParSquad(entree([ini('INI-001', 880), ini('INI-002', 440)], { 'INI-001': { debut: '2027-T1', duree: 4 }, 'INI-002': { debut: '2027-T1', duree: 2 } }, { liens: [{ source: 'INI-002', cible: 'INI-001' }] }))
    expect(r.lignes[1]?.blocs[0]?.relais).toEqual(['INI-001'])
    expect(r.relais).toBe(1)
    const meme = repartirParSquad(entree([ini('INI-001', 440), ini('INI-002', 220)], { 'INI-001': { debut: '2027-T1', duree: 4 }, 'INI-002': { debut: '2028-T1', duree: 2 } }, { liens: [{ source: 'INI-002', cible: 'INI-001' }] }))
    expect(meme.lignes[0]?.blocs.map((b) => b.relais)).toEqual([[], []])
    expect(meme.relais).toBe(0)
  })
  it('voies : deux lots simultanés d’une même squad se rangent sur deux voies, un lot qui suit reprend la première', () => {
    const r = repartirParSquad(entree([ini('INI-001', 220), ini('INI-002', 220), ini('INI-003', 220)], { 'INI-001': { debut: '2027-T1', duree: 2 }, 'INI-002': { debut: '2027-T1', duree: 2 }, 'INI-003': { debut: '2027-T3', duree: 2 } }, { enveloppe: 1 }))
    expect(r.lignes[0]?.blocs.map((b) => [b.cle, b.voie])).toEqual([['INI-001', 0], ['INI-002', 1], ['INI-003', 0]])
    expect(r.lignes[0]?.voies).toBe(2)
    expect(r.voiesHorsCapacite).toBe(1)
  })
  it('lots non chiffrés, à placer et hors fenêtre : comptés à part, aucune charge', () => {
    const r = repartirParSquad(entree([ini('INI-001', null), ini('INI-002', 100), ini('INI-003', 100)], { 'INI-001': { debut: '2027-T1', duree: 1 }, 'INI-003': { debut: '2031-T1', duree: 1 } }))
    expect(r.nonChiffres).toEqual(['INI-001'])
    expect(r.aPlacer).toEqual(['INI-002'])
    expect(r.horsFenetre).toEqual(['INI-003'])
    expect(r.alertes.map((a) => a.code)).toEqual(['non_chiffres', 'a_placer', 'hors_fenetre'])
    expect(r.lignes.flatMap((l) => l.blocs)).toEqual([])
  })
  it('squads du scénario : proposée tant que le scénario n’est pas élu, engagée ensuite ; capacité au prorata des mois', () => {
    const squads = [{ code: 'D3', debut: '2027-07', fin: '2028-06', gabarit: null, pretePar: null, decision: null }]
    const brouillon = repartirParSquad(entree([], {}, { squads }))
    expect(brouillon.lignes.map((l) => [l.code, l.origine, l.etat])).toEqual([['S1', 'enveloppe', null], ['S2', 'enveloppe', null], ['D3', 'scenario', 'proposee']])
    expect(brouillon.lignes[2]?.parTrimestre.map((t) => t.etat)).toEqual(['absente', 'absente', 'nominal', 'nominal', 'nominal', 'nominal', 'absente', 'absente'])
    expect(repartirParSquad(entree([], {}, { squads, scenarioElu: true })).lignes[2]?.etat).toBe('engagee')
  })
  it('squad prêtée à un autre portefeuille : se retranche de la dernière squad de l’enveloppe', () => {
    const r = repartirParSquad(entree([], {}, { prets: [{ debut: '2027-01', fin: '2027-12' }] }))
    expect(r.lignes[1]?.parTrimestre.map((t) => t.nominal)).toEqual([0, 0, 0, 0, 5, 5, 5, 5])
    expect(r.lignes[0]?.parTrimestre[0]?.nominal).toBe(5)
  })
  it('sans enveloppe ni squad : alerte « aucune squad », tout est hors capacité', () => {
    const r = repartirParSquad(entree([ini('INI-001', 100)], sur(['INI-001'], '2027-T1', 1), { enveloppe: null }))
    expect(r.lignes).toEqual([])
    expect(r.alertes.map((a) => a.code)).toContain('aucune_squad')
    expect(r.horsCapacite.map((b) => b.cle)).toEqual(['INI-001'])
  })
  it('déterministe : l’ordre des lots en entrée est sans effet', () => {
    const inis = [ini('INI-003', 300), ini('INI-001', 300), ini('INI-002', 300)]
    const pl = sur(['INI-001', 'INI-002', 'INI-003'], '2027-T1', 2)
    expect(JSON.stringify(repartirParSquad(entree(inis, pl)))).toBe(JSON.stringify(repartirParSquad(entree([...inis].reverse(), pl))))
  })
  it('conservation : chaque lot chiffré et placé dans la fenêtre est porté par une squad ou hors capacité, jamais les deux ni aucun', () => {
    const inis = Array.from({ length: 9 }, (_, i) => ini(`INI-${String(i + 1).padStart(3, '0')}`, 200 + i * 90, { priorite: i % 3 === 0 ? 'p1' : 'p2' }))
    const pl = Object.fromEntries(inis.map((x, i) => [x.id, { debut: T[i % 6] ?? '2027-T1', duree: 1 + (i % 3) }]))
    const r = repartirParSquad(entree(inis, pl))
    const portes = [...r.lignes.flatMap((l) => l.blocs.map((b) => b.cle)), ...r.horsCapacite.map((b) => b.cle)].toSorted()
    expect(portes).toEqual(inis.map((x) => x.id).toSorted())
    expect(new Set(portes).size).toBe(portes.length)
  })
})

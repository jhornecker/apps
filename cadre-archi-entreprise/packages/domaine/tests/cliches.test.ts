import { describe, expect, it } from 'vitest'
import {
  Cliche, ClicheId, comparerCliche, composerRoadmap, construireCliche, type InitiativeAFiger, type IniId, type LotIniId, type ScnId,
} from '../src/index.ts'

const lot = (id: string, statut: 'a_planifier' | 'livre' = 'a_planifier', liens: unknown[] = []) => ({ id: id as LotIniId, titre: `Lot ${id}`, statut, livrables: null, dureeTrimestres: null, liens: liens as never, taille: null, chargeJh: null, confiance: null, livreLe: null, demarrage: null, equipe: null })
const INITIATIVES: InitiativeAFiger[] = [
  { id: 'INI-001' as IniId, statut: 'en_instruction', portefeuille: 'digital', lots: [lot('INI-001-L1', 'livre'), lot('INI-001-L2', 'a_planifier', [{ type: 'depend_de', cible: 'INI-001-L1', nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null }, { type: 'touche', cible: 'APP-001', nature: 'modifie' }])] },
  { id: 'INI-002' as IniId, statut: 'en_instruction', portefeuille: 'finance', lots: [] },
]
const scenario = (id: string, portefeuille: string, statut: 'elu' | 'brouillon', placements: { lot: string; debut: string; duree: number }[]) => ({ id: id as ScnId, titre: `Titre ${id}`, portefeuille, statut, placements: placements as never })
// UX-E12-F01 : la composition par défaut lit les dates des initiatives ; ces tests figent des placements de scénario, choisis explicitement.
const CHOIX_SCENARIOS = [{ portefeuille: 'digital', choix: 'SCN-001' }, { portefeuille: 'finance', choix: 'souhaite' }]
const roadmap = (selection?: { portefeuille: string; choix: string }[]) =>
  composerRoadmap({
    portefeuilles: ['digital', 'finance'], initiatives: INITIATIVES.map((i) => ({ ...i, dateSouhaitee: '2027-T4' })), selection: (selection ?? CHOIX_SCENARIOS) as never,
    scenarios: [
      scenario('SCN-001', 'digital', 'elu', [{ lot: 'INI-001-L1', debut: '2027-T1', duree: 1 }, { lot: 'INI-001-L2', debut: '2027-T2', duree: 2 }]),
      scenario('SCN-002', 'digital', 'brouillon', [{ lot: 'INI-001-L1', debut: '2027-T3', duree: 1 }]),
    ],
  })
const figer = (r = roadmap()) => construireCliche({ id: 'CLI-2026-01' as never, date: '2026-12-01', auteur: 'a.durand', motif: 'Comité DSI de décembre', roadmap: r, initiatives: INITIATIVES })

const BUDGET = {
  exercice: 'EXE-2027', enveloppe: 3_000_000, fraisStructure: null, runExistant: null, portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000 }], initiatives: [], buildExercice: 0,
}

describe('Cliche élargi (UX-E04-F04) : contraintes croisées et défauts', () => {
  it('un cliché d\'avant (sans les champs nouveaux) reste valide, avec les défauts', () => {
    const { horodatage, nature, officiel, restaure, budget, ...avant } = figer()
    void [horodatage, nature, officiel, restaure, budget]
    const lu = Cliche.parse(avant)
    expect(lu).toMatchObject({ horodatage: null, nature: 'manuel', officiel: false, restaure: null, budget: null })
  })
  it('officiel exige la nature ouverture_exercice', () => {
    const base = { ...figer(), budget: BUDGET }
    expect(Cliche.safeParse({ ...base, nature: 'ouverture_exercice', officiel: true }).success).toBe(true)
    expect(Cliche.safeParse({ ...base, nature: 'manuel', officiel: true }).success).toBe(false)
  })
  it('restaure non nul ⇔ nature avant_restauration', () => {
    const base = { ...figer(), budget: BUDGET }
    expect(Cliche.safeParse({ ...base, nature: 'avant_restauration', restaure: 'CLI-2026-02' }).success).toBe(true)
    expect(Cliche.safeParse({ ...base, nature: 'avant_restauration', restaure: null }).success).toBe(false)
    expect(Cliche.safeParse({ ...base, nature: 'manuel', restaure: 'CLI-2026-02' }).success).toBe(false)
  })
  it('nature autre que manuel ⇒ budget non nul', () => {
    expect(Cliche.safeParse({ ...figer(), nature: 'ouverture_exercice', budget: null }).success).toBe(false)
    expect(Cliche.safeParse({ ...figer(), budget: BUDGET, horodatage: '2026-12-04T09:00:00.000Z' }).success).toBe(true)
  })
  it('ClicheId est réexporté par cliches.ts et vit dans id.ts', () => {
    expect(ClicheId.safeParse('CLI-2026-01').success).toBe(true)
    expect(ClicheId.safeParse('CLI-26-1').success).toBe(false)
  })
})

describe('construireCliche (RG-SCN-04)', () => {
  it('copie complète : composition, état, placements avec période, dépendances, consolidation, rubriques futures vides', () => {
    const c = figer()
    expect(Cliche.safeParse(c).success).toBe(true)
    expect(c).toMatchObject({
      id: 'CLI-2026-01', motif: 'Comité DSI de décembre', etat: 'simulee', nonArbitres: ['digital', 'finance'], simules: ['digital', 'finance'], verdicts: [],
      composition: [{ portefeuille: 'digital', choix: 'SCN-001' }, { portefeuille: 'finance', choix: 'souhaite' }],
    })
    expect(c.portefeuilles[0]).toMatchObject({ portefeuille: 'digital', source: 'scenario', scenario: 'SCN-001', titreScenario: 'Titre SCN-001', statutScenario: 'elu', elu: 'SCN-001' })
    expect(c.portefeuilles[0]?.lots).toEqual([
      { lot: 'INI-001-L1', initiative: 'INI-001', debut: '2027-T1', duree: 1, fin: '2027-T1', dependances: [] },
      { lot: 'INI-001-L2', initiative: 'INI-001', debut: '2027-T2', duree: 2, fin: '2027-T3', dependances: [{ cible: 'INI-001-L1', nature: 'fin_debut', criticite: 'bloquante' }] },
    ])
    expect(c.portefeuilles[1]).toMatchObject({ source: 'souhaite', scenario: null, statutScenario: null, lots: [{ lot: 'INI-002', debut: '2027-T4', fin: '2027-T4' }] })
    expect(c.initiatives[0]).toMatchObject({ id: 'INI-001', priorite: null, rang: null, periode: { debut: '2027-T1', fin: '2027-T3' }, avancement: { livres: 1, total: 2 }, etatExecution: 'en_cours' })
  })
  it('cliché d\'une composition simulée : état simulée et portefeuilles concernés', () => {
    const c = figer(roadmap([{ portefeuille: 'digital', choix: 'SCN-002' }]))
    expect(c.etat).toBe('simulee')
    expect(c.simules).toEqual(['digital'])
    expect(c.composition[0]).toEqual({ portefeuille: 'digital', choix: 'SCN-002' })
  })
  it('un placement dont le lot a disparu est figé tel qu\'affiché, sans dépendance', () => {
    const r = composerRoadmap({ portefeuilles: ['digital'], initiatives: [], scenarios: [scenario('SCN-001', 'digital', 'elu', [{ lot: 'INI-009-L3', debut: '2027-T1', duree: 1 }])], selection: [{ portefeuille: 'digital', choix: 'SCN-001' as ScnId }] })
    const c = construireCliche({ id: 'CLI-2026-02' as never, date: '2026-12-01', auteur: 'a', motif: 'x', roadmap: r, initiatives: [] })
    expect(c.portefeuilles[0]?.lots).toEqual([{ lot: 'INI-009-L3', initiative: 'INI-009', debut: '2027-T1', duree: 1, fin: '2027-T1', dependances: [] }])
    expect(Cliche.safeParse(c).success).toBe(true)
  })
  it('déterministe : deux constructions identiques donnent le même cliché', () => {
    expect(figer()).toEqual(figer())
  })
  it('le schéma refuse un champ en trop, un motif vide, un ID mal formé', () => {
    const c = figer()
    for (const faux of [{ extra: 1 }, { motif: '  ' }, { id: 'CLI-26-1' }, { etat: 'inconnu' }, { motif: 'x'.repeat(501) }]) expect(Cliche.safeParse({ ...c, ...faux }).success, JSON.stringify(faux)).toBe(false)
    expect(ClicheId.safeParse('CLI-2026-1/../x').success).toBe(false)
  })
})

describe('comparerCliche : glissé, apparu, disparu', () => {
  const cliche = figer()
  const courant = (digital: { lot: string; debut: string; duree: number }[], finance: { lot: string; debut: string; duree: number }[] = [{ lot: 'INI-002', debut: '2027-T4', duree: 1 }]) => [{ portefeuille: 'digital', placements: digital }, { portefeuille: 'finance', placements: finance }]

  it('identique : rien n\'a bougé', () => {
    const c = comparerCliche(cliche, courant([{ lot: 'INI-001-L1', debut: '2027-T1', duree: 1 }, { lot: 'INI-001-L2', debut: '2027-T2', duree: 2 }]), 'simulee')
    expect(c).toEqual({ apparus: [], disparus: [], glisses: [], inchanges: 3, etat: { avant: 'simulee', apres: 'simulee' } })
  })
  it('glissé (début ou durée), apparu, disparu ; écarts en trimestres signés ; ordre par lot', () => {
    const c = comparerCliche(
      cliche,
      courant([{ lot: 'INI-001-L1', debut: '2027-T3', duree: 1 }, { lot: 'INI-001-L3', debut: '2028-T1', duree: 1 }], []),
      'officielle',
    )
    expect(c.glisses).toEqual([{ lot: 'INI-001-L1', avant: { portefeuille: 'digital', debut: '2027-T1', duree: 1, fin: '2027-T1' }, apres: { portefeuille: 'digital', debut: '2027-T3', duree: 1, fin: '2027-T3' }, ecartDebut: 2, ecartFin: 2 }])
    expect(c.apparus.map((l) => l.lot)).toEqual(['INI-001-L3'])
    expect(c.disparus.map((l) => l.lot)).toEqual(['INI-001-L2', 'INI-002'])
    expect(c.etat).toEqual({ avant: 'simulee', apres: 'officielle' })
  })
  it('une avance donne un écart négatif ; une durée qui change décale la fin seulement', () => {
    const c = comparerCliche(cliche, courant([{ lot: 'INI-001-L1', debut: '2026-T4', duree: 1 }, { lot: 'INI-001-L2', debut: '2027-T2', duree: 3 }]), 'simulee')
    expect(c.glisses.map((g) => [g.lot, g.ecartDebut, g.ecartFin])).toEqual([['INI-001-L1', -1, -1], ['INI-001-L2', 0, 1]])
  })
  it('un lot qui change de portefeuille est un glissement, pas un apparu et un disparu', () => {
    const c = comparerCliche(cliche, courant([{ lot: 'INI-001-L1', debut: '2027-T1', duree: 1 }], [{ lot: 'INI-001-L2', debut: '2027-T2', duree: 2 }, { lot: 'INI-002', debut: '2027-T4', duree: 1 }]), 'simulee')
    expect(c.glisses.map((g) => [g.lot, g.avant.portefeuille, g.apres.portefeuille])).toEqual([['INI-001-L2', 'digital', 'finance']])
    expect(c.apparus).toEqual([])
    expect(c.disparus).toEqual([])
  })
  it('ne modifie jamais le cliché', () => {
    const avant = JSON.stringify(cliche)
    comparerCliche(cliche, courant([]), 'officielle')
    expect(JSON.stringify(cliche)).toBe(avant)
  })
})

describe('construireCliche : priorité et rang figés (L4-E05)', () => {
  it('copie la priorité et le rang en vigueur ; un objet sans priorité reste nul', () => {
    const roadmap = composerRoadmap({ portefeuilles: ['digital'], scenarios: [], initiatives: [{ id: 'INI-001' as never, statut: 'en_instruction', portefeuille: 'digital', dateSouhaitee: '2027-T1', lots: [] }], selection: [] })
    const c = construireCliche({ id: 'CLI-2026-01' as never, date: '2026-11-29' as never, auteur: 'a.durand', motif: 'Comité', roadmap, initiatives: [
      { id: 'INI-001' as never, statut: 'en_instruction', portefeuille: 'digital', priorite: 'p1', rang: 2, lots: [] },
      { id: 'INI-002' as never, statut: 'en_instruction', portefeuille: 'digital', lots: [] },
    ] })
    expect(c.initiatives.map((i) => [i.id, i.priorite, i.rang])).toEqual([['INI-001', 'p1', 2], ['INI-002', null, null]])
  })
})

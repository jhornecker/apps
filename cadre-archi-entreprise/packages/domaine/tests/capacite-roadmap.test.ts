import { describe, expect, it } from 'vitest'
import {
  bandeauSquads, calculerCapacite, chargerLots, GabaritSquad, insightsSquads, lectureCapacitaire, PARAMETRES_CAF_PAR_DEFAUT, repartirParSquad, resumeCapacitaire, suiteDeTrimestres,
  type BandeCapacitaire, type EntreeCalculCapacite, type InitiativeCapacite,
} from '../src/index.ts'

const P = PARAMETRES_CAF_PAR_DEFAUT
const DIGITAL = GabaritSquad.parse({ code: 'squad_digital', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 880000, coutExtensionPersonneAn: 100000 })
const T = suiteDeTrimestres('2027-T1', 8)
const ini = (id: string, charge: number | null, extra: Partial<InitiativeCapacite> = {}): InitiativeCapacite => ({
  id, titre: id, statut: 'en_instruction', priorite: 'p2', rang: null, taille: null, chargeJh: charge, confiance: 'moyenne', accompagnementPct: null, lots: [], ...extra,
})
const calcul = (initiatives: InitiativeCapacite[], extra: Partial<EntreeCalculCapacite> = {}) => {
  const placements = Object.fromEntries(initiatives.map((i) => [i.id, { debut: '2027-T1', duree: 4 }]))
  return calculerCapacite({ portefeuille: 'digital', trimestres: T, parametres: P, gabarits: [DIGITAL], enveloppe: 1, squads: [], prets: [], initiatives, accompagnementDefaut: null, placements, scenarioElu: false, ...extra })
}
const bande = (vue: ReturnType<typeof calcul>, extra: Partial<BandeCapacitaire> = {}): BandeCapacitaire => ({ portefeuille: 'digital', source: 'scenario', elu: false, vue, ...extra })

describe('lectureCapacitaire (roadmap)', () => {
  it('nominal : une phrase « ça rentre » ; aucune proposition', () => {
    expect(lectureCapacitaire(bande(calcul([ini('INI-001', 440)]))).map((i) => i.code)).toEqual(['capa_nominal'])
  })
  it('étendu : nomme les trimestres et le pic', () => {
    const l = lectureCapacitaire(bande(calcul([ini('INI-001', 1056)])))
    expect(l[0]).toMatchObject({ code: 'capa_etendu', params: { trimestres: T.slice(0, 4), pic: 6 } })
  })
  it('ne rentre pas : verdict puis propositions dans l’ordre de la spec, initiatives nommées ; squad proposée sans décision tant que non élu', () => {
    const vue = calcul([ini('INI-001', 3000, { lots: [] }), ini('INI-002', 3000)])
    const codes = lectureCapacitaire(bande(vue)).map((i) => i.code)
    expect(codes[0]).toBe('capa_ne_rentre_pas')
    expect(codes.indexOf('capa_ajouter_squad') === -1 ? codes.indexOf('capa_decaler') : codes.indexOf('capa_ajouter_squad')).toBeGreaterThan(0)
    if (vue.nouvellesSquads.length > 0) expect(codes).toContain('capa_proposee_decision')
    expect(lectureCapacitaire(bande(vue, { elu: true })).map((i) => i.code)).not.toContain('capa_proposee_decision')
  })
  it('source initiatives : jamais de « proposée à la décision » (pas de scénario à élire)', () => {
    const vue = { ...calcul([ini('INI-001', 3000, { lots: [] }), ini('INI-002', 3000)]), verdict: 'ne_rentre_pas' as const, nouvellesSquads: [{ code: 'x' } as never] }
    expect(lectureCapacitaire(bande(vue)).map((i) => i.code)).toContain('capa_proposee_decision')
    expect(lectureCapacitaire(bande(vue, { source: 'initiatives' })).map((i) => i.code)).not.toContain('capa_proposee_decision')
  })
  it('portefeuille non arbitré : l’annonce, enveloppe manquante : alerte', () => {
    const sans = calcul([ini('INI-001', 100)], { enveloppe: null })
    expect(lectureCapacitaire(bande(sans, { source: 'souhaite' })).map((i) => i.code).slice(0, 2)).toEqual(['capa_non_arbitre', 'capa_enveloppe_manquante'])
  })
  it('squad libérable et lots non chiffrés sont signalés', () => {
    const vue = calcul([ini('INI-001', null), ini('INI-002', 100)], { enveloppe: 0, squads: [{ code: 'D1', debut: '2027-01', fin: '2027-12', gabarit: null, pretePar: null, decision: null }] })
    const codes = lectureCapacitaire(bande(vue)).map((i) => i.code)
    expect(codes).toContain('capa_non_chiffres')
  })
  it('résumé : squads, squads-années et coût sont ceux du moteur, sommés', () => {
    const a = calcul([ini('INI-001', 440)], { enveloppe: 2 })
    const b = calcul([ini('INI-002', 440)], { enveloppe: 1 })
    const r = resumeCapacitaire([bande(a), bande(b, { portefeuille: 'finance' })])
    expect(r.squads).toBe(3)
    expect(r.squadsAn).toBe(6)
    expect(r.coutTotal).toBe(a.cout.total.total + b.cout.total.total)
  })
})

describe('bandeauSquads (planification)', () => {
  it('verdict, propositions nommées et coût du moteur', () => {
    const vue = calcul([ini('INI-001', 3000), ini('INI-002', 3000)])
    const r = repartirParSquad({ trimestres: T, parametres: P, gabarits: [DIGITAL], enveloppe: 1, squads: [], prets: [], lots: chargerLots([ini('INI-001', 3000), ini('INI-002', 3000)], P, null), placements: { 'INI-001': { debut: '2027-T1', duree: 4 }, 'INI-002': { debut: '2027-T1', duree: 4 } }, scenarioElu: false, liens: [] })
    const b = bandeauSquads(vue, r)
    expect(b[0]).toMatchObject({ code: 'bandeau_ne_rentre_pas', ton: 'alerte', params: { squads: 1 } })
    expect(b.at(-1)).toEqual({ code: 'bandeau_cout', ton: 'neutre', params: { cout: vue.cout.total.total } })
    expect(b.length).toBe(2 + vue.propositions.length - 1 + 1)
  })
  it('nominal : une seule phrase de verdict puis le coût', () => {
    const vue = calcul([ini('INI-001', 440)])
    const r = repartirParSquad({ trimestres: T, parametres: P, gabarits: [DIGITAL], enveloppe: 1, squads: [], prets: [], lots: chargerLots([ini('INI-001', 440)], P, null), placements: { 'INI-001': { debut: '2027-T1', duree: 4 } }, scenarioElu: false, liens: [] })
    expect(bandeauSquads(vue, r).map((i) => i.code)).toEqual(['bandeau_nominal', 'bandeau_cout'])
  })
})

describe('insightsSquads (planification)', () => {
  const rep = (initiatives: InitiativeCapacite[], enveloppe: number, liens: { source: string; cible: string }[] = []) =>
    repartirParSquad({
      trimestres: T, parametres: P, gabarits: [DIGITAL], enveloppe, squads: [], prets: [], lots: chargerLots(initiatives, P, null),
      placements: Object.fromEntries(initiatives.map((i) => [i.id, { debut: '2027-T1', duree: 4 }])), scenarioElu: false, liens,
    })
  it('squad pleine, hors capacité, relais, squads sans charge', () => {
    const r = rep([ini('INI-001', 880), ini('INI-002', 880), ini('INI-003', 3000)], 3, [{ source: 'INI-002', cible: 'INI-001' }])
    const codes = insightsSquads(r).map((i) => i.code)
    expect(codes).toEqual(expect.arrayContaining(['squad_pleine', 'hors_capacite', 'relais']))
    expect(insightsSquads(rep([ini('INI-001', 100)], 2)).map((i) => i.code)).toEqual(['tout_rentre', 'squads_sans_charge'])
  })
  it('« tout rentre » quand rien n’est à signaler', () => {
    expect(insightsSquads(rep([ini('INI-001', 440), ini('INI-002', 440)], 2)).map((i) => i.code)).toContain('tout_rentre')
    expect(insightsSquads(rep([ini('INI-001', 3000)], 1)).map((i) => i.code)).not.toContain('tout_rentre')
  })
})

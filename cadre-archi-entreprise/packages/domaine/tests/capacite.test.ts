import { describe, expect, it } from 'vitest'
import {
  cafSquadJh, chargeJhDe, devDeJh, effectifEtendu, effectifNominal, finEffective, GabaritSquad, masquerCapacite, Initiative, Scenario, ParametragePortefeuilles,
  PARAMETRES_CAF_PAR_DEFAUT, parametresDuGabarit, ParametresCaf, SquadScenario, EXTENSIONS, EXTENSIONS_PAR_DEFAUT, CHAMPS_MODIFIABLES,
} from '../src/index.ts'
import { SCENARIO } from './fixtures/exemples.ts'

const P = PARAMETRES_CAF_PAR_DEFAUT

describe('paramètres de dimensionnement (F01)', () => {
  it('reprennent les valeurs de la spec par défaut', () => {
    expect(P).toMatchObject({ devNominal: 3, devMax: 5, engagementMinMois: 12, seuilOccupationNouvelleSquad: 0.7, joursProductifsTrimestre: 55, focalisation: 0.8, taillesJh: { XS: 20, S: 60, M: 150, L: 400, XL: 1000 } })
  })
  it('refusent un plafond d’extension inférieur au nominal et une focalisation nulle', () => {
    expect(ParametresCaf.safeParse({ devNominal: 4, devMax: 3 }).success).toBe(false)
    expect(ParametresCaf.safeParse({ focalisation: 0 }).success).toBe(false)
    expect(ParametresCaf.safeParse({ seuilOccupationNouvelleSquad: 1.2 }).success).toBe(false)
  })
  it('se surchargent par gabarit, champ à champ, sans écraser le reste', () => {
    const g = GabaritSquad.parse({ code: 'squad_data', parametres: { devMax: 4, taillesJh: { S: 80 } } })
    const p = parametresDuGabarit(P, g)
    expect(p).toMatchObject({ devNominal: 3, devMax: 4, focalisation: 0.8, taillesJh: { XS: 20, S: 80, M: 150 } })
    expect(parametresDuGabarit(P, null)).toBe(P)
    expect(parametresDuGabarit(P, GabaritSquad.parse({ code: 'x' }))).toBe(P)
  })
  it('un gabarit sans composition retombe sur dev_nominal ; avec, il somme les profils', () => {
    expect(effectifNominal(GabaritSquad.parse({ code: 'x' }), P)).toBe(3)
    const g = GabaritSquad.parse({ code: 'squad_digital', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 900000, coutExtensionPersonneAn: 110000 })
    expect(effectifNominal(g, P)).toBe(5)
    expect(effectifEtendu(g, P)).toBe(7)
  })
})

describe('conversions (F02)', () => {
  it('reproduisent les chiffres de la spec : 5 personnes ≈ 220 j/h, 7 ≈ 310 j/h par trimestre', () => {
    expect(cafSquadJh(5, P)).toBeCloseTo(220)
    expect(cafSquadJh(7, P)).toBeCloseTo(308)
  })
  it('convertissent une charge en dev : jours productifs × focalisation', () => {
    expect(devDeJh(44, P)).toBeCloseTo(1)
    expect(devDeJh(220, P)).toBeCloseTo(5)
  })
  it('la charge directe l’emporte sur la taille ; sans l’une ni l’autre, non chiffré', () => {
    expect(chargeJhDe({ taille: 'M', chargeJh: null }, P)).toBe(150)
    expect(chargeJhDe({ taille: 'M', chargeJh: 90 }, P)).toBe(90)
    expect(chargeJhDe({ taille: null, chargeJh: 0 }, P)).toBe(0)
    expect(chargeJhDe({ taille: null, chargeJh: null }, P)).toBeNull()
  })
  it('un engagement dure au moins l’engagement minimum (RG-CAP-02)', () => {
    expect(finEffective({ debut: '2027-07', fin: '2027-09' }, 12)).toBe('2028-06')
    expect(finEffective({ debut: '2027-07', fin: '2029-01' }, 12)).toBe('2029-01')
    expect(finEffective({ debut: '2027-07', fin: '2027-01' }, 12)).toBe('2028-06')
  })
})

describe('schémas du modèle (ADR Capacité)', () => {
  it('un squad de scénario a un code, des mois valides ; un mois 13 est refusé', () => {
    expect(SquadScenario.parse({ code: 'D3', debut: '2027-07', fin: '2028-06' })).toMatchObject({ pretePar: null, decision: null, gabarit: null })
    expect(SquadScenario.safeParse({ code: 'D3', debut: '2027-13', fin: '2028-06' }).success).toBe(false)
    expect(SquadScenario.safeParse({ code: '../x', debut: '2027-07', fin: '2028-06' }).success).toBe(false)
  })
  it('le scénario porte ses squads (liste vide par défaut, fichier d’avant lu tel quel)', () => {
    expect(Scenario.parse(SCENARIO).squads).toEqual([])
    expect(Scenario.parse({ ...SCENARIO, squads: [{ code: 'D3', debut: '2027-07', fin: '2028-06' }] }).squads).toHaveLength(1)
  })
  it('l’initiative porte taille, charge, confiance, accompagnement ; défauts nuls', () => {
    const base = { id: 'INI-001', type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'x', creeLe: '2026-11-20', creePar: 'a', modifieLe: '2026-11-20', modifiePar: 'a' }
    expect(Initiative.parse(base)).toMatchObject({ taille: null, chargeJh: null, confiance: null, accompagnementPct: null, chargeTransverse: [] })
    expect(Initiative.safeParse({ ...base, taille: 'XXL' }).success).toBe(false)
    expect(Initiative.safeParse({ ...base, accompagnementPct: 120 }).success).toBe(false)
    expect(Initiative.parse({ ...base, taille: 'L', confiance: 'haute', accompagnementPct: 30 })).toMatchObject({ taille: 'L', accompagnementPct: 30 })
  })
  it('le paramétrage lit gabarits, enveloppe et paramètres ; défauts sans eux', () => {
    const p = ParametragePortefeuilles.parse({
      parametresCaf: { devNominal: 4, devMax: 6 },
      equipesTransverses: [{ code: 'archi', capaciteJTrimestre: 110, mode: 'pourcentage', valeurs: { simple: 10 } }],
      portefeuilles: [{ code: 'digital', libelle: 'Digital', enveloppeSquads: 3, accompagnementPct: 20, gabarits: [{ code: 'squad_digital', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 900000 }] }],
    })
    expect(p.parametresCaf.devNominal).toBe(4)
    expect(p.portefeuilles[0]).toMatchObject({ enveloppeSquads: 3, accompagnementPct: 20 })
    expect(p.portefeuilles[0]?.gabarits[0]?.coutExtensionPersonneAn).toBe(0)
    expect(ParametragePortefeuilles.parse({}).parametresCaf).toEqual(P)
    expect(ParametragePortefeuilles.parse({}).equipesTransverses).toEqual([])
  })
  it('l’extension Capacité existe mais n’est pas active par défaut', () => {
    expect(EXTENSIONS).toContain('capacite')
    expect(EXTENSIONS_PAR_DEFAUT).not.toContain('capacite')
    expect(CHAMPS_MODIFIABLES.initiative).toEqual(expect.arrayContaining(['taille', 'chargeJh', 'confiance', 'accompagnementPct']))
  })
})

describe('masquerCapacite : aucune trace', () => {
  it('retire les champs de l’initiative, de ses lots et les squads d’un scénario, sans toucher à l’entrée', () => {
    const entree = {
      objet: { type: 'initiative', id: 'INI-001', titre: 'x', taille: 'M', chargeJh: 1, confiance: 'haute', accompagnementPct: 10, chargeTransverse: [], lots: [{ id: 'INI-001-L1', statut: 'planifie', titre: 'l', taille: 'S', chargeJh: null, confiance: null }] },
      scenario: { type: 'scenario', id: 'SCN-001', squads: [{ code: 'D3' }], placements: [] },
      liste: [{ id: 'INI-001-L2', statut: 'a_planifier', titre: 'l', taille: 'XL' }],
    }
    const copie = JSON.stringify(entree)
    const sortie = JSON.stringify(masquerCapacite(entree))
    expect(JSON.stringify(entree)).toBe(copie)
    expect(sortie).not.toMatch(/taille|chargeJh|confiance|accompagnement|chargeTransverse|squads/)
    expect(sortie).toContain('INI-001-L1')
    expect(sortie).toContain('placements')
  })
})

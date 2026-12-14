import { describe, expect, it } from 'vitest'
import {
  masquerCapacite, Initiative, ParametragePortefeuilles,
  PARAMETRES_CAF_PAR_DEFAUT, ParametresCaf, EXTENSIONS, EXTENSIONS_PAR_DEFAUT, CHAMPS_MODIFIABLES,
} from '../src/index.ts'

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
})

describe('schémas du modèle (ADR Capacité)', () => {
  it('l’initiative porte la confiance et les surcharges transverses ; taille, charge et accompagnement sont calculés (UX-E20-F07) ; défauts nuls', () => {
    const base = { id: 'INI-001', type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'x', creeLe: '2026-11-20', creePar: 'a', modifieLe: '2026-11-20', modifiePar: 'a' }
    expect(Initiative.parse(base)).toMatchObject({ confiance: null, chargeTransverse: [] })
    for (const retire of [{ taille: 'L' }, { chargeJh: 10 }, { accompagnementPct: 30 }]) expect(Initiative.safeParse({ ...base, ...retire }).success).toBe(false)
    expect(Initiative.parse({ ...base, confiance: 'haute' })).toMatchObject({ confiance: 'haute' })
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
    expect(CHAMPS_MODIFIABLES.initiative).toContain('confiance')
    for (const retire of ['taille', 'chargeJh', 'accompagnementPct', 'echeance', 'dateSouhaitee', 'dureeTrimestres']) expect(CHAMPS_MODIFIABLES.initiative).not.toContain(retire)
  })
})

describe('masquerCapacite : aucune trace', () => {
  it('retire les champs de l’initiative, et de ses lots, sans toucher à l’entrée', () => {
    const entree = {
      objet: { type: 'initiative', id: 'INI-001', titre: 'x', taille: 'M', chargeJh: 1, confiance: 'haute', accompagnementPct: 10, chargeTransverse: [], lots: [{ id: 'INI-001-L1', statut: 'planifie', titre: 'l', taille: 'S', chargeJh: null, confiance: null }] },
      annexe: { type: 'decision', id: 'DEC-001', placements: [] },
      liste: [{ id: 'INI-001-L2', statut: 'a_planifier', titre: 'l', taille: 'XL' }],
    }
    const copie = JSON.stringify(entree)
    const sortie = JSON.stringify(masquerCapacite(entree))
    expect(JSON.stringify(entree)).toBe(copie)
    expect(sortie).not.toMatch(/taille|chargeJh|confiance|accompagnement|chargeTransverse/)
    expect(sortie).toContain('INI-001-L1')
    expect(sortie).toContain('placements')
  })
})

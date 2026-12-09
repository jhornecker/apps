import { describe, expect, it } from 'vitest'
import {
  consoliderInitiative, ETATS_EXECUTION, trimestreDeDate, trimestresDepuis, LotInitiative, periodeDe, pireAlerte, Placement, type StatutLot,
} from '../src/index.ts'

const INI = 'INI-009' as never
const lot = (n: number, statut: StatutLot): LotInitiative => LotInitiative.parse({ id: `INI-009-L${String(n)}`, titre: `Lot ${String(n)}`, statut })
const ini = (statuts: StatutLot[], statut = 'en_instruction') => ({ id: INI, statut, lots: statuts.map((s, i) => lot(i + 1, s)) })

describe('période d\'un placement', () => {
  it.each([
    [{ debut: '2027-T3', duree: 1 }, { debut: '2027-T3', fin: '2027-T3' }],
    [{ debut: '2027-T3', duree: 2 }, { debut: '2027-T3', fin: '2027-T4' }],
    [{ debut: '2027-T3', duree: 3 }, { debut: '2027-T3', fin: '2028-T1' }],
    [{ debut: '2027-T1', duree: 4 }, { debut: '2027-T1', fin: '2027-T4' }],
    [{ debut: '2027-T4', duree: 5 }, { debut: '2027-T4', fin: '2028-T4' }],
  ])('%j', (p, attendu) => expect(periodeDe(p)).toEqual(attendu))
  it('refuse une durée nulle, un trimestre invalide, un champ en trop', () => {
    expect(Placement.safeParse({ debut: '2027-T3', duree: 0 }).success).toBe(false)
    expect(Placement.safeParse({ debut: '2027-T5', duree: 1 }).success).toBe(false)
    expect(Placement.safeParse({ debut: '2027-T3', duree: 1, fin: '2027-T4' }).success).toBe(false)
  })
})

describe('pire alerte', () => {
  it('rouge avant orange, null sans alerte', () => {
    expect(pireAlerte([])).toBeNull()
    expect(pireAlerte([null, undefined])).toBeNull()
    expect(pireAlerte(['orange', null])).toBe('orange')
    expect(pireAlerte(['orange', 'rouge', 'orange'])).toBe('rouge')
    expect(pireAlerte(['rouge', 'orange'])).toBe('rouge')
  })
})

describe('état d\'exécution (RG-LOT-04)', () => {
  const etat = (statuts: StatutLot[]) => consoliderInitiative(ini(statuts)).etat
  it('non_demarree si aucun lot n\'est en cours ou livré', () => {
    expect(etat(['a_planifier'])).toBe('non_demarree')
    expect(etat(['a_planifier', 'planifie', 'planifie'])).toBe('non_demarree')
    expect(etat(['abandonne', 'planifie'])).toBe('non_demarree')
  })
  it('en_cours dès qu\'un lot est en cours ou livré sans que tous le soient', () => {
    expect(etat(['en_cours'])).toBe('en_cours')
    expect(etat(['livre', 'a_planifier'])).toBe('en_cours')
    expect(etat(['livre', 'en_cours', 'abandonne'])).toBe('en_cours')
  })
  it('livree si tous les lots non abandonnés sont livrés', () => {
    expect(etat(['livre'])).toBe('livree')
    expect(etat(['livre', 'livre'])).toBe('livree')
    expect(etat(['livre', 'abandonne'])).toBe('livree')
  })
  it('tous les lots abandonnés : rien à livrer, non démarrée, avancement 0 sur 0', () => {
    const c = consoliderInitiative(ini(['abandonne', 'abandonne']))
    expect(c.etat).toBe('non_demarree')
    expect(c.avancement).toEqual({ livres: 0, total: 0 })
  })
  it('les trois états sont les seuls possibles', () => {
    for (const s of [['a_planifier'], ['en_cours'], ['livre'], ['abandonne']] as StatutLot[][]) expect(ETATS_EXECUTION).toContain(etat(s))
  })
})

describe('avancement', () => {
  it('lots livrés sur lots non abandonnés', () => {
    expect(consoliderInitiative(ini(['livre', 'en_cours', 'a_planifier', 'abandonne'])).avancement).toEqual({ livres: 1, total: 3 })
    expect(consoliderInitiative(ini(['livre', 'livre'])).avancement).toEqual({ livres: 2, total: 2 })
  })
})

describe('période consolidée', () => {
  const placements = {
    'INI-009-L1': { debut: '2027-T3', duree: 2 },
    'INI-009-L2': { debut: '2028-T1', duree: 1 },
    'INI-009-L3': { debut: '2026-T4', duree: 1 },
  }
  it('du début le plus tôt à la fin la plus tardive des lots non abandonnés', () => {
    expect(consoliderInitiative(ini(['planifie', 'planifie']), { placements }).periode).toEqual({ debut: '2027-T3', fin: '2028-T1' })
  })
  it('un lot abandonné ne compte pas dans la période', () => {
    expect(consoliderInitiative(ini(['planifie', 'planifie', 'abandonne']), { placements }).periode).toEqual({ debut: '2027-T3', fin: '2028-T1' })
    expect(consoliderInitiative(ini(['planifie', 'abandonne']), { placements }).periode).toEqual({ debut: '2027-T3', fin: '2027-T4' })
  })
  it('un lot sans placement est ignoré ; sans aucun placement, aucune période (jamais inventée)', () => {
    expect(consoliderInitiative(ini(['planifie', 'a_planifier']), { placements: { 'INI-009-L1': { debut: '2027-T1', duree: 4 } } }).periode).toEqual({ debut: '2027-T1', fin: '2027-T4' })
    expect(consoliderInitiative(ini(['planifie'])).periode).toBeNull()
    expect(consoliderInitiative(ini(['planifie']), { placements: {} }).periode).toBeNull()
  })
  it('chaque lot porte sa propre période', () => {
    const c = consoliderInitiative(ini(['planifie', 'planifie']), { placements })
    expect(c.lots.map((l) => l.periode)).toEqual([{ debut: '2027-T3', fin: '2027-T4' }, { debut: '2028-T1', fin: '2028-T1' }])
  })
})

describe('alerte consolidée', () => {
  it('la pire alerte des lots non abandonnés', () => {
    const alertes = { 'INI-009-L1': 'orange', 'INI-009-L2': 'rouge', 'INI-009-L3': 'rouge' } as const
    expect(consoliderInitiative(ini(['planifie', 'planifie', 'abandonne']), { alertes }).alerte).toBe('rouge')
    expect(consoliderInitiative(ini(['planifie', 'abandonne', 'abandonne']), { alertes }).alerte).toBe('orange')
    expect(consoliderInitiative(ini(['abandonne', 'abandonne', 'planifie']), { alertes: { 'INI-009-L1': 'rouge' } }).alerte).toBeNull()
    expect(consoliderInitiative(ini(['planifie'])).alerte).toBeNull()
  })
})

describe('lot implicite (RG-LOT-02)', () => {
  it('une initiative sans lot est un lot implicite unique dont l\'état suit l\'étape', () => {
    const c = consoliderInitiative({ id: INI, statut: 'en_realisation', lots: [] })
    expect(c).toMatchObject({ implicite: true, etat: 'en_cours', avancement: { livres: 0, total: 1 } })
    expect(c.lots).toEqual([{ id: null, statut: 'en_cours', implicite: true, periode: null, alerte: null }])
    expect(consoliderInitiative({ id: INI, statut: 'brouillon', lots: [] }).etat).toBe('non_demarree')
    expect(consoliderInitiative({ id: INI, statut: 'cloturee', lots: [] })).toMatchObject({ etat: 'livree', avancement: { livres: 1, total: 1 } })
    expect(consoliderInitiative({ id: INI, statut: 'abandonnee', lots: [] })).toMatchObject({ etat: 'non_demarree', avancement: { livres: 0, total: 0 } })
  })
  it('sa période et son alerte viennent de l\'ID de l\'initiative', () => {
    const c = consoliderInitiative({ id: INI, statut: 'en_instruction', lots: [] }, { placements: { 'INI-009': { debut: '2027-T2', duree: 2 } }, alertes: { 'INI-009': 'rouge' } })
    expect(c.periode).toEqual({ debut: '2027-T2', fin: '2027-T3' })
    expect(c.alerte).toBe('rouge')
  })
  it('créer le premier lot transforme le lot implicite en L1 : même période d\'initiative, état conservé', () => {
    const avant = consoliderInitiative({ id: INI, statut: 'en_realisation', lots: [] })
    const apres = consoliderInitiative(ini(['en_cours'], 'en_realisation'))
    expect(apres.etat).toBe(avant.etat)
    expect(apres.implicite).toBe(false)
  })
})

describe('déterminisme', () => {
  it('même entrée, même sortie, sans modifier l\'entrée', () => {
    const entree = ini(['livre', 'en_cours'])
    const copie = JSON.stringify(entree)
    expect(consoliderInitiative(entree)).toEqual(consoliderInitiative(entree))
    expect(JSON.stringify(entree)).toBe(copie)
  })
})

describe('trimestreDeDate et trimestresDepuis (déplacées, UX-E12-L3)', () => {
  it('trimestre d\'une date ISO', () => {
    expect(trimestreDeDate('2026-11-30')).toBe('2026-T4')
    expect(trimestreDeDate('2027-01-01')).toBe('2027-T1')
  })
  it('trimestres consécutifs, à cheval sur deux années', () => {
    expect(trimestresDepuis('2026-T4', 3)).toEqual(['2026-T4', '2027-T1', '2027-T2'])
    expect(trimestresDepuis('2026-T4', 0)).toEqual([])
  })
})

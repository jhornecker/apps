import { describe, expect, it } from 'vitest'
import {
  alertesLot, erreursCoherence, erreursLots, idLotSuivant, Initiative, LotIniId, LotInitiative, STATUTS_LOT, statutInitialLot, statutLotImplicite,
  statutsLotAtteignables, suppressionLotPermise, verifierTransitionLot, type StatutLot,
} from '../src/index.ts'
import { INITIATIVE } from './fixtures/exemples.ts'

const lot = (n: number, surcharge: Record<string, unknown> = {}) => ({ id: `INI-009-L${n}`, titre: `Lot ${n}`, statut: 'a_planifier', ...surcharge })
const initiative = (surcharge: Record<string, unknown> = {}): Initiative => Initiative.parse({ ...INITIATIVE, liens: [], ...surcharge })

describe('ID de lot (RG-LOT-01)', () => {
  it.each(['INI-009-L1', 'INI-1234-L12'])('accepte %s', (v) => expect(LotIniId.safeParse(v).success).toBe(true))
  it.each(['INI-009', 'INI-009-L0', 'INI-009-L', 'INI-09-L1', 'INI-009-l1', 'IMP-2026-001', 'INI-009-L1/..', 'INI-009-L10000'])('refuse %s', (v) => expect(LotIniId.safeParse(v).success).toBe(false))

  it('le suivant vient du compteur, pas du nombre de lots présents', () => {
    expect(idLotSuivant(initiative())).toBe('INI-009-L1')
    expect(idLotSuivant(initiative({ lots: [lot(1)], compteurLots: 1 }))).toBe('INI-009-L2')
    // L2 a été supprimé : le compteur reste à 2, le prochain est L3 (jamais de réutilisation).
    expect(idLotSuivant(initiative({ lots: [lot(1)], compteurLots: 2 }))).toBe('INI-009-L3')
  })
})

describe('cycle de vie du lot', () => {
  const ok: [StatutLot, StatutLot][] = [['a_planifier', 'planifie'], ['planifie', 'en_cours'], ['en_cours', 'livre'], ['a_planifier', 'abandonne'], ['planifie', 'abandonne'], ['en_cours', 'abandonne']]
  it.each(ok)('autorise %s → %s', (de, vers) => {
    expect(verifierTransitionLot({ id: LotIniId.parse('INI-009-L1'), statut: de }, vers)).toEqual({ ok: true, valeur: vers })
  })
  it('refuse toute autre transition (toutes les paires)', () => {
    for (const de of STATUTS_LOT) for (const vers of STATUTS_LOT) {
      if (ok.some(([a, b]) => a === de && b === vers)) continue
      const r = verifierTransitionLot({ id: LotIniId.parse('INI-009-L1'), statut: de }, vers)
      expect(r, `${de} → ${vers}`).toEqual({ ok: false, erreur: { code: 'transition_lot_interdite', lot: 'INI-009-L1', de, vers } })
    }
  })
  it('livre et abandonne sont finals ; on n\'abandonne pas un lot livré', () => {
    expect(statutsLotAtteignables('livre')).toEqual([])
    expect(statutsLotAtteignables('abandonne')).toEqual([])
    expect(verifierTransitionLot({ id: LotIniId.parse('INI-009-L1'), statut: 'livre' }, 'abandonne').ok).toBe(false)
  })
  it('seuls a_planifier et abandonne se suppriment', () => {
    expect(STATUTS_LOT.filter((s) => suppressionLotPermise({ statut: s }))).toEqual(['a_planifier', 'abandonne'])
  })
})

describe('lot implicite (RG-LOT-02)', () => {
  it('dérive son statut de l\'étape de l\'initiative', () => {
    expect(statutLotImplicite('en_realisation')).toBe('en_cours')
    expect(statutLotImplicite('cloturee')).toBe('livre')
    expect(statutLotImplicite('abandonnee')).toBe('abandonne')
    expect(statutLotImplicite('brouillon')).toBe('a_planifier')
    expect(statutLotImplicite('en_arbitrage')).toBe('a_planifier')
  })
  it('le premier lot reprend l\'état d\'exécution du lot implicite', () => {
    expect(statutInitialLot({ statut: 'en_realisation', lots: [] })).toBe('en_cours')
    expect(statutInitialLot({ statut: 'brouillon', lots: [] })).toBe('a_planifier')
    expect(statutInitialLot(initiative({ statut: 'en_realisation', lots: [lot(1)], compteurLots: 1 }))).toBe('a_planifier')
  })
})

describe('alerte RG-REV-27 (remplace RG-LOT-03, jamais bloquante)', () => {
  it('inactive tant que les lots couverts sont inconnus', () => {
    expect(alertesLot({ statut: 'en_cours' }, { horsPerimetre: null })).toEqual([])
  })
  it('levée seulement pour un lot en cours hors des lots couverts', () => {
    expect(alertesLot({ statut: 'en_cours' }, { horsPerimetre: true })).toEqual(['lot_hors_perimetre'])
    expect(alertesLot({ statut: 'en_cours' }, { horsPerimetre: false, enCoursFutur: true })).toEqual(['lot_en_cours_futur'])
    expect(alertesLot({ statut: 'non_demarre' }, { horsPerimetre: false, enCoursFutur: true })).toEqual([])
    expect(alertesLot({ statut: 'en_cours' }, { horsPerimetre: false })).toEqual([])
    expect(alertesLot({ statut: 'planifie' }, { horsPerimetre: true })).toEqual([])
  })
  it('lot en cours d\'une initiative suspendue : alerte orange à part', () => {
    expect(alertesLot({ statut: 'en_cours' }, { horsPerimetre: false, suspendue: true })).toEqual(['lot_en_cours_suspendue'])
    expect(alertesLot({ statut: 'planifie' }, { horsPerimetre: false, suspendue: true })).toEqual([])
  })
})

describe('cohérence des lots', () => {
  it('une initiative avec lots cohérents est valide', () => {
    expect(erreursLots(initiative({ lots: [lot(1), lot(2)], compteurLots: 2 }))).toEqual([])
  })
  it('détecte un ID hors initiative, un doublon, un compteur en retard', () => {
    expect(erreursLots(initiative({ lots: [{ ...lot(1), id: 'INI-010-L1' }], compteurLots: 1 })).map((e) => e.code)).toEqual(['lot_incoherent'])
    expect(erreursLots(initiative({ lots: [lot(1), lot(1)], compteurLots: 1 }))).toHaveLength(1)
    expect(erreursLots(initiative({ lots: [lot(3)], compteurLots: 2 }))).toEqual([{ code: 'lot_incoherent', initiative: 'INI-009', detail: 'compteur_en_retard' }])
  })
  it('refuse l\'auto-dépendance et le lien en double', () => {
    const soi = initiative({ lots: [lot(1, { liens: [{ type: 'depend_de', cible: 'INI-009-L1' }] })], compteurLots: 1 })
    expect(erreursLots(soi)[0]?.code).toBe('lien_vers_soi_meme')
    const double = initiative({ lots: [lot(1, { liens: [{ type: 'depend_de', cible: 'INI-041' }, { type: 'depend_de', cible: 'INI-041' }] })], compteurLots: 1 })
    expect(erreursLots(double)[0]?.code).toBe('lien_en_double')
  })
  it('fait partie de la cohérence de l\'initiative', () => {
    const mauvaise = initiative({ lots: [lot(3)], compteurLots: 0 })
    expect(erreursCoherence(mauvaise, { adrs: [] }).map((e) => e.code)).toContain('lot_incoherent')
  })
})

describe('schéma du lot', () => {
  it('applique les défauts de la dépendance (fin_debut, bloquante)', () => {
    const l = LotInitiative.parse(lot(1, { liens: [{ type: 'depend_de', cible: 'INI-041-L2' }] }))
    expect(l.liens[0]).toEqual({ type: 'depend_de', cible: 'INI-041-L2', nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null, aConfirmer: false, assumee: null })
  })
  it('refuse une période (un lot n\'en porte aucune) et un statut inconnu', () => {
    expect(LotInitiative.safeParse(lot(1, { debut: '2027-T1' })).success).toBe(false)
    expect(LotInitiative.safeParse(lot(1, { statut: 'termine' })).success).toBe(false)
  })
  it('refuse un titre vide et un lien vers une cible mal formée', () => {
    expect(LotInitiative.safeParse(lot(1, { titre: '  ' })).success).toBe(false)
    expect(LotInitiative.safeParse(lot(1, { liens: [{ type: 'depend_de', cible: 'APP-001' }] })).success).toBe(false)
    expect(LotInitiative.safeParse(lot(1, { liens: [{ type: 'touche', cible: 'APP-003', nature: 'detruit' }] })).success).toBe(false)
  })
})

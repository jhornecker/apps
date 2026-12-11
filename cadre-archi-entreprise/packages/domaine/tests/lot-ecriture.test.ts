import { describe, expect, it } from 'vitest'
import { annulationOuverte, lotEcritureExpire, lotEcritureModifiable, LotEcritureId, OperationLotEcriture, References, STATUTS_LOT_ECRITURE, transitionLotPermise, volumeLotPermis } from '../src/lot-ecriture.ts'

describe('lot', () => {
  it('valide un identifiant de lot', () => {
    expect(LotEcritureId.safeParse('LOT-14').success).toBe(true)
    expect(LotEcritureId.safeParse('LOT-../x').success).toBe(false)
  })
  it('refuse toute opération de suppression ou inconnue', () => {
    expect(OperationLotEcriture.safeParse({ op: 'supprimer', cible: { id: 'APP-001' } }).success).toBe(false)
    expect(OperationLotEcriture.safeParse({ op: 'creer', cle: 'app-1', type: 'application', champs: { titre: 'X' } }).success).toBe(true)
    expect(OperationLotEcriture.safeParse({ op: 'creer', cle: 'd', type: 'decision', champs: {} }).success).toBe(false)
  })
  it('désigne un objet par id, référence ou clé, jamais par titre', () => {
    expect(OperationLotEcriture.safeParse({ op: 'modifier', cible: { titre: 'X' }, champs: {} }).success).toBe(false)
    expect(OperationLotEcriture.safeParse({ op: 'modifier', cible: { reference: { systeme: 'cmdb', id: 'A-123' } }, champs: { editeur: 'Sage' } }).success).toBe(true)
  })
  it('borne les références à 5 systèmes', () => {
    const six = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map((s) => [s, '1']))
    expect(References.safeParse(six).success).toBe(false)
    expect(References.safeParse({ cmdb: 'A-123' }).success).toBe(true)
  })
  it('n\'a que des transitions permises, sans issue depuis un état final', () => {
    expect(transitionLotPermise('simule', 'applique')).toBe(false)
    expect(transitionLotPermise('en_attente_validation', 'valide')).toBe(true)
    expect(transitionLotPermise('applique', 'annule')).toBe(true)
    for (const s of ['refuse', 'expire', 'annule', 'annule_partiel'] as const) {
      expect(STATUTS_LOT_ECRITURE.some((v) => transitionLotPermise(s, v))).toBe(false)
    }
    expect(lotEcritureModifiable('simule')).toBe(true)
    expect(lotEcritureModifiable('en_attente_validation')).toBe(false)
  })
  it('expire après 2 heures, annule jusqu\'à 30 jours', () => {
    expect(lotEcritureExpire('simule', '2026-12-11T06:00:00.000Z', '2026-12-11T07:59:00.000Z')).toBe(false)
    expect(lotEcritureExpire('simule', '2026-12-11T06:00:00.000Z', '2026-12-11T08:00:00.000Z')).toBe(true)
    expect(lotEcritureExpire('applique', '2026-12-11T06:00:00.000Z', '2026-12-12T06:00:00.000Z')).toBe(false)
    expect(annulationOuverte('applique', '2026-12-11T06:00:00.000Z', '2027-01-09T06:00:00.000Z')).toBe(true)
    expect(annulationOuverte('applique', '2026-12-11T06:00:00.000Z', '2027-01-10T06:00:00.000Z')).toBe(false)
    expect(annulationOuverte('annule', '2026-12-11T06:00:00.000Z', '2026-12-12T06:00:00.000Z')).toBe(false)
  })
  it('plafonne un lot à 2 000 opérations', () => {
    expect(volumeLotPermis(1800, 200)).toBe(true)
    expect(volumeLotPermis(1900, 200)).toBe(false)
  })
})

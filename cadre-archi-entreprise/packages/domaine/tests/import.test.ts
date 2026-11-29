import { describe, expect, it } from 'vitest'
import { LotImport, ObjetPrepare, ResumeLot, Signal, SourceObjet, StatutObjetPrepare } from '../src/index.ts'

/** Un objet et un lot tels que les écrivait le MVP (gabarits), avant l'extraction par l'assistant. */
const ancienObjet = { cle: 'regles:3', type: 'regle', feuille: 'regles', ligne: 3, id: 'REG-DON-01', statut: 'a_revoir', brut: { titre: 'x' }, erreurs: [], doublons: [] }
const ancienLot = { id: 'IMP-2026-001', fichier: 'regles.xlsx', auteur: 'a.durand', deposeLe: '2026-11-20', objets: [ancienObjet] }

describe('zone de préparation : lots d’avant l’extraction', () => {
  it('un ancien lot reste lisible, avec les valeurs par défaut', () => {
    const lot = LotImport.parse(ancienLot)
    expect(lot.documents).toEqual([])
    expect(lot.modele).toBeNull()
    const [objet] = lot.objets
    expect(objet?.origine).toBe('gabarit')
    expect(objet?.signaux).toEqual([])
    expect(objet?.source).toBeNull()
    expect(objet?.adr).toBeNull()
  })

  it('le statut arbitre existe', () => {
    expect(StatutObjetPrepare.safeParse('arbitre').success).toBe(true)
    expect(StatutObjetPrepare.safeParse('autre').success).toBe(false)
  })

  it('un objet de l’assistant porte sa source et ses signaux', () => {
    const lu = ObjetPrepare.parse({
      ...ancienObjet, cle: 'ia:1', feuille: 'ia', ligne: 1, id: '', origine: 'assistant',
      source: { document: 'sdsi.pptx', repere: 'diapositive 6', extrait: 'Vision client unifiée' },
      signaux: [{ nature: 'doublon', avec: ['REG-INT-03'], detail: 'proche' }],
    })
    expect(lu.signaux[0]?.nature).toBe('doublon')
  })
})

describe('signaux et sources', () => {
  it('refuse une nature inconnue, un champ en trop, un détail démesuré', () => {
    expect(Signal.safeParse({ nature: 'autre', avec: [] }).success).toBe(false)
    expect(Signal.safeParse({ nature: 'doublon', avec: [], extra: 1 }).success).toBe(false)
    expect(Signal.safeParse({ nature: 'doublon', avec: [], detail: 'x'.repeat(501) }).success).toBe(false)
  })

  it('borne la source', () => {
    expect(SourceObjet.safeParse({ document: 'a', repere: 'b', extrait: 'x'.repeat(601) }).success).toBe(false)
  })

  it('un résumé de lot sans arbitrés reste lisible', () => {
    const r = ResumeLot.parse({ id: 'IMP-2026-001', fichier: 'f', auteur: 'a', deposeLe: '2026-11-20', total: 0, aRevoir: 0, valides: 0, rejetes: 0, fusionnes: 0, avecErreurs: 0, avecDoublons: 0 })
    expect(r.arbitres).toBe(0)
  })
})

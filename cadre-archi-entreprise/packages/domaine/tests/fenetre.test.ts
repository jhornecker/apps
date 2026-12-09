import { describe, expect, it } from 'vitest'
import { anneeDeDepart, fenetreDe, NB_TRIMESTRES_FENETRE, textePourTableur, type Trimestre } from '../src/index.ts'

describe('fenêtre de 24 mois (déplacée de planification.ts, UX-E12-L3)', () => {
  it('huit trimestres de janvier de l’année de départ à décembre de la suivante', () => {
    const f = fenetreDe(2027)
    expect(NB_TRIMESTRES_FENETRE).toBe(8)
    expect(f.trimestres).toHaveLength(8)
    expect(f.trimestres[0]).toBe('2027-T1')
    expect(f.trimestres[7]).toBe('2028-T4')
  })
  it('année de départ : celle du premier trimestre placé, à défaut l’année du jour', () => {
    expect(anneeDeDepart(['2028-T2' as Trimestre, '2027-T4' as Trimestre], '2026-11-30')).toBe(2027)
    expect(anneeDeDepart([], '2026-11-30')).toBe(2026)
  })
})

describe('textePourTableur (déplacée de capacite-echanges.ts, UX-E12-L3)', () => {
  it('neutralise une cellule qui commence comme une formule', () => {
    for (const t of ['=1+1', '+SUM(A1)', '-2', '@x', '\tx']) expect(textePourTableur(t)).toBe(`'${t}`)
    expect(textePourTableur('Portail client')).toBe('Portail client')
  })
})

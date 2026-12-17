import { describe, expect, it } from 'vitest'
import type { RevueApi } from '../../app/api/revues.types'
import { etapesDe, rangDe, revueAPreparer } from '../../app/utils/preparation-porte'

const revue = (type: 'a' | 'b', attendus: Record<string, 'fourni' | 'partiel' | 'non_demarre'>, etat = 'a_planifier'): RevueApi =>
  ({ id: `${type}1`, type, etat, attendus: Object.entries(attendus).map(([code, statut]) => ({ code, statut, auto: true, force: false, note: null, indication: null, forcer: null })) }) as unknown as RevueApi

describe('préparation d\'une porte (UX-E40)', () => {
  it('ne garde que les attendus manquants et regroupe valeur et chiffrage', () => {
    const e = etapesDe(revue('b', { valeur: 'partiel', valeur_declaree: 'non_demarre', macro_chiffrage: 'partiel', charge_transverse: 'non_demarre', hld: 'non_demarre', complexite: 'fourni', lots: 'non_demarre' }))
    expect(e.map((x) => x.cle)).toEqual(['valeur', 'chiffrage', 'hld', 'lots'])
    expect(e[0]?.codes).toEqual(['valeur', 'valeur_declaree'])
    expect(e.find((x) => x.cle === 'lots')).toMatchObject({ genre: 'fiche', onglet: 'realisation' })
  })
  it('un attendu inconnu renvoie à la fiche', () => {
    expect(etapesDe(revue('a', { sur_mesure: 'non_demarre' }))[0]).toMatchObject({ genre: 'fiche', onglet: 'gouvernance' })
  })
  it('reprend à l\'étape de l\'attendu demandé, sinon à la première', () => {
    const e = etapesDe(revue('a', { valeur: 'non_demarre', complexite: 'non_demarre' }))
    expect(rangDe(e, 'complexite')).toBe(1)
    expect(rangDe(e, null)).toBe(0)
    expect(rangDe(e, 'inconnu')).toBe(0)
  })
  it('choisit la porte demandée si elle est ouverte, sinon la prochaine', () => {
    const a = revue('a', {}, 'franchie')
    const b = revue('b', {})
    expect(revueAPreparer([a, b], 'b', a)?.type).toBe('b')
    expect(revueAPreparer([a, b], 'a', b)?.type).toBe('b')
    expect(revueAPreparer([a, b], null, a)).toBe(a)
  })
})

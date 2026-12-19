import { describe, expect, it } from 'vitest'
import { colonnesGantt, positionBarre, trimestreAffiche } from '~/utils/planning-lots'
import { ongletAncienInitiative, ongletsFiche } from '~/utils/fiches/onglets'

describe('onglets Planning et Budget par lot (UX-E40)', () => {
  it('affiche un trimestre à la manière de la maquette', () => {
    expect(trimestreAffiche('2027-T3')).toBe('T3 2027')
  })
  it('place les barres du Gantt sur les colonnes de la période', () => {
    expect(colonnesGantt('2027-T3', 4)).toEqual(['2027-T3', '2027-T4', '2028-T1', '2028-T2'])
    expect(positionBarre('2027-T3', '2027-T4', 2)).toEqual({ colonne: 1, largeur: 2 })
  })
  it('l\'ancien onglet « planning-budget » mène au Budget', () => {
    expect(ongletAncienInitiative('planning-budget')).toBe('budget')
  })
  it('deux onglets séparés, le Budget seulement avec l\'extension', () => {
    const fiche = { statutsAtteignables: [], id: 'X', type: 'initiative', titre: 'X', statut: 'x', bandeau: [], attributs: [], corps: null, sections: [], citePar: [], commentaires: [], piecesJointes: [], brut: { id: 'X', type: 'initiative', titre: 'X', statut: 'x' }, modifiable: [], empreinte: null, hierarchie: null } as never
    expect(ongletsFiche(fiche, (c) => c, true).map((o) => o.cle)).toEqual(expect.arrayContaining(['planning', 'budget']))
    expect(ongletsFiche(fiche, (c) => c, false).map((o) => o.cle)).not.toContain('budget')
  })
})

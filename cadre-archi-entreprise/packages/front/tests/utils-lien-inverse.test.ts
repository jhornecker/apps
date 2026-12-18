import { describe, expect, it } from 'vitest'
import { construireCorps, ACTIONS, CREATIONS } from '~/utils/actions'
import { LISTES_INVERSES } from '~/utils/liens'

describe('gestes de liaison depuis l\'autre objet (passe de nuit)', () => {
  it('rattacher une application à une capacité écrit le lien sur l\'application', () => {
    const l = LISTES_INVERSES['entrant_sert_application']
    if (l === undefined) throw new Error('liste inverse absente')
    const { corps } = construireCorps({ ...l.ajout, champs: l.ajout.champs.map((c) => c) }, { id: 'app-003', 'lien.couverture': 'totale' }, 'CAP-30')
    expect(corps).toEqual({ id: 'APP-003', action: 'ajouter', lien: { type: 'sert', cible: 'CAP-30', couverture: 'totale' } })
    expect(l.corpsRetrait('CAP-30', 'APP-003')).toEqual({ id: 'APP-003', action: 'retirer', lien: { type: 'sert', cible: 'CAP-30' } })
  })
  it('créer un écart depuis une NC ou une capacité n\'impose pas l\'identifiant de l\'objet à la création, puis rattache', () => {
    const nc = ACTIONS.nc.find((a) => a.cle === 'creer_gap_nc')
    const cap = ACTIONS.capacite.find((a) => a.cle === 'creer_gap_capacite')
    if (nc === undefined || cap === undefined) throw new Error('action absente')
    expect(construireCorps(nc, { titre: 'T', priorite: 'haute', etatActuel: 'a', etatCible: 'b' }, 'NC-002').corps).not.toHaveProperty('id')
    expect(nc.puis?.({ id: 'G-30' }, 'NC-002')).toEqual({ commande: 'rattacherNcAGap', corps: { nc: 'NC-002', gap: 'G-30' } })
    expect(cap.puis?.({ id: 'G-30' }, 'CAP-30')).toEqual({ commande: 'gererLien', corps: { id: 'G-30', action: 'ajouter', lien: { type: 'porte_sur', cible: 'CAP-30' } } })
  })
  it('le titre d\'une règle ou d\'une application doit rester unique', () => {
    expect(CREATIONS['regle']?.titreUniqueParmi).toEqual(['regle'])
    expect(CREATIONS['application']?.titreUniqueParmi).toEqual(['application'])
  })
})

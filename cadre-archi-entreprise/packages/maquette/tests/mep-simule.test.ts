import { describe, expect, it } from 'vitest'
import { creerSimuleMep } from '../src/simule-mep.ts'

describe('mises en production simulées', () => {
  it('un rejet enregistre une non-conformité et une bloquante empêche d\'inscrire une release', () => {
    const s = creerSimuleMep()
    expect(s.appeler('POST', '/seances/COMEP-2027-03/decision', { release: 'REL-006', decision: 'rejetee' }).statut).toBe(400)
    expect(s.appeler('POST', '/seances/COMEP-2027-03/decision', { release: 'REL-006', decision: 'rejetee', nc: { intitule: 'Plan de bascule absent', bloquante: true } }).statut).toBe(200)
    const refus = s.appeler('POST', '/releases', { initiative: 'INI-004', version: 'v4.0', seance: 'COMEP-2027-04' })
    expect(refus).toEqual({ statut: 409, corps: { erreur: { code: 'nc_bloquante_ouverte' } } })
    const vue = s.appeler('GET', '/initiatives/INI-004', undefined).corps as { ncs: { id: string }[] }
    expect(vue.ncs).toHaveLength(1)
    s.appeler('POST', `/ncs/${vue.ncs[0]?.id ?? ''}/lever`, {})
    expect(s.appeler('POST', '/releases', { initiative: 'INI-004', version: 'v4.0', seance: 'COMEP-2027-04' }).statut).toBe(200)
  })
  it('une non bloquante n\'empêche rien, et seuls les liens https sont acceptés', () => {
    const s = creerSimuleMep()
    s.appeler('POST', '/seances/COMEP-2027-03/decision', { release: 'REL-006', decision: 'rejetee', nc: { intitule: 'Doc incomplet', bloquante: false } })
    expect(s.appeler('POST', '/releases', { initiative: 'INI-004', version: 'v4.0', seance: 'COMEP-2027-04' }).statut).toBe(200)
    expect(s.appeler('PUT', '/initiatives/INI-001/documents', { type: 'conformite', url: 'http://x.fr' }).statut).toBe(400)
    expect(s.appeler('PUT', '/initiatives/INI-001/documents', { type: 'conformite', url: 'https://x.fr/rgpd' }).statut).toBe(200)
  })
  it('une non-conformité se requalifie : non bloquante, elle laisse passer ; redevenue bloquante, elle bloque', () => {
    const s = creerSimuleMep()
    expect(s.appeler('POST', '/releases', { initiative: 'INI-001', version: 'v2.1', seance: 'COMEP-2027-04' }).statut).toBe(409)
    s.appeler('POST', '/ncs/NC-012/qualifier', { bloquante: false })
    expect(s.appeler('POST', '/releases', { initiative: 'INI-001', version: 'v2.1', seance: 'COMEP-2027-04' }).statut).toBe(200)
    s.appeler('POST', '/ncs/NC-012/qualifier', { bloquante: true })
    expect(s.appeler('POST', '/releases', { initiative: 'INI-001', version: 'v2.2', seance: 'COMEP-2027-04' }).statut).toBe(409)
  })
  it('une non-conformité de rejet garde sa description', () => {
    const s = creerSimuleMep()
    s.appeler('POST', '/seances/COMEP-2027-03/decision', { release: 'REL-006', decision: 'rejetee', nc: { intitule: 'Plan de bascule absent', description: 'Aucun plan de retour arrière fourni.', bloquante: false } })
    const vue = s.appeler('GET', '/initiatives/INI-004', undefined).corps as { ncs: { description: string }[] }
    expect(vue.ncs[0]?.description).toBe('Aucun plan de retour arrière fourni.')
  })
})

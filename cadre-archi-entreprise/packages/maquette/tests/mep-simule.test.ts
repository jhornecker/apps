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
  it('droits provisoires (Q2) : le lecteur ne fait que lire, le porteur gère documents et releases sans inscrire ni décider ; gestes servis', () => {
    const s = creerSimuleMep()
    const refus = { statut: 403, corps: { erreur: { code: 'non_autorise' } } }
    expect(s.appeler('PUT', '/initiatives/INI-001/documents', { type: 'conformite', url: 'https://x.fr/rgpd' }, 'lecteur')).toEqual(refus)
    expect(s.appeler('POST', '/releases', { initiative: 'INI-006', version: 'v9' }, 'lecteur')).toEqual(refus)
    expect(s.appeler('POST', '/ncs/NC-012/lever', {}, 'lecteur')).toEqual(refus)
    expect(s.appeler('POST', '/seances/COMEP-2027-03/decision', { release: 'REL-006', decision: 'validee' }, 'porteur')).toEqual(refus)
    expect(s.appeler('POST', '/ncs/NC-012/qualifier', { bloquante: false }, 'porteur')).toEqual(refus)
    expect(s.appeler('POST', '/releases', { initiative: 'INI-006', version: 'v9', seance: 'COMEP-2027-04' }, 'porteur')).toEqual(refus)
    expect(s.appeler('POST', '/releases', { initiative: 'INI-006', version: 'v9' }, 'porteur', 'm.martin').statut).toBe(200)
    expect(s.appeler('PUT', '/initiatives/INI-001/documents', { type: 'conformite', url: 'https://x.fr/rgpd' }, 'porteur', 'm.martin').statut).toBe(200)
    expect(s.appeler('POST', '/releases', { initiative: 'INI-006', version: 'v10' }, 'decideur')).toEqual(refus)
    const lecteur = s.appeler('GET', '/initiatives/INI-001', undefined, 'lecteur').corps as { gestes: Record<string, boolean>; documents: { type: string; lien: { par: string } | null }[] }
    expect(lecteur.gestes).toEqual({ documents: false, releases: false, inscrire: false, ncs: false })
    expect(lecteur.documents.find((d) => d.type === 'conformite')?.lien?.par).toBe('m.martin')
    expect((s.appeler('GET', '/seances/COMEP-2027-03', undefined, 'decideur').corps as { gestes: unknown }).gestes).toEqual({ inscrire: true, decider: true })
  })
  it('le serveur calcule l\'état, l\'inscriptibilité et le blocage', () => {
    const s = creerSimuleMep()
    const vue = s.appeler('GET', '/initiatives/INI-001', undefined).corps as { bloqueePar: string | null; releases: { id: string; etat: string; inscriptible: boolean }[] }
    expect(vue.bloqueePar).toBe('NC-012')
    expect(vue.releases.map((r) => [r.id, r.etat, r.inscriptible])).toEqual([['REL-001', 'validee', false], ['REL-002', 'rejetee', false], ['REL-003', 'pas_inscrite', false]])
    s.appeler('POST', '/ncs/NC-012/lever', {})
    const apres = s.appeler('GET', '/initiatives/INI-001', undefined).corps as typeof vue
    expect(apres.bloqueePar).toBeNull()
    expect(apres.releases.find((r) => r.id === 'REL-003')?.inscriptible).toBe(true)
  })
  it('entrées refusées : lien non https ou avec identifiants, champ hors liste blanche, release décidée, décision redonnée', () => {
    const s = creerSimuleMep()
    for (const url of ['javascript:alert(1)', 'https://u:p@x.fr', 'https://x.fr/a b', `https://x.fr/${'a'.repeat(2000)}`]) {
      expect(s.appeler('PUT', '/initiatives/INI-001/documents', { type: 'hld', url }).statut).toBe(400)
    }
    expect(s.appeler('PUT', '/initiatives/INI-999/documents', { type: 'hld', url: 'https://x.fr' }).statut).toBe(400)
    expect(s.appeler('POST', '/releases/REL-003', { version: 'v2.0', lot: 'INI-004-L1' }).statut).toBe(400)
    expect(s.appeler('POST', '/releases/REL-003', { version: 'v2.0', prevue: 'demain' }).statut).toBe(400)
    expect(s.appeler('POST', '/releases/REL-003', { version: 'v1.0' })).toEqual({ statut: 409, corps: { erreur: { code: 'version_deja_utilisee' } } })
    s.appeler('POST', '/releases/REL-003', { version: 'v2.0', initiative: 'INI-004', decision: 'validee', id: 'X' })
    const vue = s.appeler('GET', '/initiatives/INI-001', undefined).corps as { releases: { id: string; initiative: string; decision: string | null }[] }
    expect(vue.releases.find((r) => r.id === 'REL-003')).toMatchObject({ initiative: 'INI-001', decision: null })
    expect(s.appeler('POST', '/releases/REL-004', { seance: 'COMEP-2027-04' })).toEqual({ statut: 409, corps: { erreur: { code: 'release_decidee' } } })
    expect(s.appeler('POST', '/releases/REL-005', { seance: 'COMEP-2027-04' }).statut).toBe(200)
    expect(s.appeler('POST', '/seances/COMEP-2027-03/decision', { release: 'REL-004', decision: 'rejetee', nc: { intitule: 'x' } }).statut).toBe(409)
  })
})

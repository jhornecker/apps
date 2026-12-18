// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { accesRubrique, groupeReplieParDefaut, ongletMasque, profilDeRoles } from '~/utils/menu-profil'

describe('vues par profil du menu (carte des accès du 18 décembre)', () => {
  it('le profil est le rôle le plus élevé ; le rôle Entra architecte donne Admin', () => {
    expect(profilDeRoles(['lecteur', 'porteur'])).toBe('manager')
    expect(profilDeRoles(['decideur'])).toBe('gouvernance')
    expect(profilDeRoles(['architecte', 'lecteur'])).toBe('admin')
    expect(profilDeRoles(['admin'])).toBe('admin')
    expect(profilDeRoles(['responsable_production'])).toBe('lecteur')
    expect(profilDeRoles([])).toBe('admin')
  })

  it('l\'admin voit tout, Architecture déplié', () => {
    for (const cle of ['sante', 'parametrage', 'budget', 'technologies', 'import']) expect(accesRubrique('admin', cle)).toBe('complet')
    expect(groupeReplieParDefaut('admin', 'architecture')).toBe(false)
  })

  it('l\'architecte restreint : applications et architecture, ni budget ni administration', () => {
    expect(accesRubrique('architecte', 'applications')).toBe('complet')
    expect(accesRubrique('architecte', 'technologies')).toBe('complet')
    expect(accesRubrique('architecte', 'decisions')).toBe('complet')
    expect(accesRubrique('architecte', 'initiatives')).toBe('lecture')
    expect(accesRubrique('architecte', 'budget')).toBe('masque')
    expect(accesRubrique('architecte', 'parametrage')).toBe('masque')
    expect(groupeReplieParDefaut('architecte', 'architecture')).toBe(false)
    expect(ongletMasque('architecte', 'initiative', 'planning-budget')).toBe(true)
  })

  it('la gouvernance : budget et comités, sans le détail d\'architecture', () => {
    expect(accesRubrique('gouvernance', 'budget')).toBe('complet')
    expect(accesRubrique('gouvernance', 'instances')).toBe('complet')
    expect(accesRubrique('gouvernance', 'initiatives')).toBe('lecture')
    expect(accesRubrique('gouvernance', 'technologies')).toBe('masque')
    expect(accesRubrique('gouvernance', 'import')).toBe('masque')
    expect(ongletMasque('gouvernance', 'initiative', 'architecture')).toBe(true)
    expect(ongletMasque('gouvernance', 'application', 'adequation-technique')).toBe(true)
    expect(ongletMasque('gouvernance', 'initiative', 'gouvernance')).toBe(false)
  })

  it('le porteur : ses projets, les idées et le Flash seulement', () => {
    for (const cle of ['flash', 'initiatives', 'idees']) expect(accesRubrique('manager', cle)).toBe('complet')
    for (const cle of ['roadmap', 'budget', 'applications', 'decisions', 'instances', 'parametrage', 'lots_ecriture']) expect(accesRubrique('manager', cle)).toBe('masque')
  })

  it('le lecteur lit, sans budget ni administration', () => {
    expect(accesRubrique('lecteur', 'initiatives')).toBe('lecture')
    expect(accesRubrique('lecteur', 'budget')).toBe('masque')
    expect(accesRubrique('lecteur', 'portefeuilles')).toBe('masque')
    expect(accesRubrique('lecteur', 'idees')).toBe('complet')
    expect(groupeReplieParDefaut('lecteur', 'architecture')).toBe(true)
  })
})

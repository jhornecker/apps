// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { accesRubrique, groupeReplieParDefaut, profilDeRoles } from '~/utils/menu-profil'

describe('vues par rôle du menu (provisoire)', () => {
  it('le profil est le rôle le plus élevé', () => {
    expect(profilDeRoles(['lecteur', 'porteur'])).toBe('manager')
    expect(profilDeRoles(['decideur'])).toBe('gouvernance')
    expect(profilDeRoles(['architecte', 'lecteur'])).toBe('architecte')
    expect(profilDeRoles([])).toBe('architecte')
  })

  it('l\'architecte voit tout en modification', () => {
    expect(accesRubrique('architecte', 'sante')).toBe('complet')
    expect(groupeReplieParDefaut('architecte', 'architecture')).toBe(false)
  })

  it('le lecteur transverse : lecture, sans exercice budgétaire ni administration, Architecture repliée', () => {
    expect(accesRubrique('lecteur', 'initiatives')).toBe('lecture')
    expect(accesRubrique('lecteur', 'budget')).toBe('masque')
    expect(accesRubrique('lecteur', 'portefeuilles')).toBe('masque')
    expect(accesRubrique('lecteur', 'idees')).toBe('complet')
    expect(groupeReplieParDefaut('lecteur', 'architecture')).toBe(true)
  })

  it('gouvernance et manager : Architecture en lecture et repliée, administration réduite', () => {
    expect(accesRubrique('gouvernance', 'regles')).toBe('lecture')
    expect(accesRubrique('gouvernance', 'import')).toBe('masque')
    expect(accesRubrique('manager', 'lots_ecriture')).toBe('complet')
    expect(accesRubrique('manager', 'parametrage')).toBe('masque')
    expect(groupeReplieParDefaut('manager', 'architecture')).toBe(true)
  })
})

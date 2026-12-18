import { beforeEach, describe, expect, it } from 'vitest'
import { noterRolesSession, peutVoirEnTantQue, profilEffectif, profilVu, revenirAMoi, rolesEffectifs, voirEnTantQue } from '~/utils/vue-en-tant-que'

describe('Voir en tant que (front)', () => {
  beforeEach(() => {
    revenirAMoi()
    noterRolesSession([])
  })

  it('réservé à l\'admin : un porteur ne peut rien poser', () => {
    noterRolesSession(['porteur'])
    expect(peutVoirEnTantQue.value).toBe(false)
    voirEnTantQue('lecteur')
    expect(profilVu.value).toBeNull()
    expect(profilEffectif.value).toBe('manager')
  })

  it('l\'admin voit en tant que gouvernance, puis revient à lui', () => {
    noterRolesSession(['architecte'])
    voirEnTantQue('gouvernance')
    expect(profilEffectif.value).toBe('gouvernance')
    expect(rolesEffectifs.value).toEqual(['gouvernance'])
    expect(sessionStorage.getItem('cadre_vue_en_tant_que')).toBe('gouvernance')
    revenirAMoi()
    expect(profilEffectif.value).toBe('admin')
    expect(rolesEffectifs.value).toEqual(['architecte'])
    expect(sessionStorage.getItem('cadre_vue_en_tant_que')).toBeNull()
  })

  it('l\'architecte restreint n\'a aucun rôle prêté (pas les gestes de l\'admin)', () => {
    noterRolesSession(['architecte'])
    voirEnTantQue('architecte')
    expect(rolesEffectifs.value).toEqual([])
  })

  it('une vue gardée ne s\'applique plus si la session perd le rôle admin', () => {
    noterRolesSession(['architecte'])
    voirEnTantQue('lecteur')
    noterRolesSession(['porteur'])
    expect(profilEffectif.value).toBe('manager')
  })
})

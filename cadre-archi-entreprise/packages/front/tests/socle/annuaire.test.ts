import { describe, expect, it } from 'vitest'
import { ecrireAnnuaire, lireAnnuaire } from '~/utils/annuaire'

describe('annuaire des notifications', () => {
  it('lit les lignes, ignore les vides, relit ce qu\'il écrit', () => {
    const lu = lireAnnuaire('j.dupont ; j.dupont@client.fr ; architecte,decideur\n\nm.martin;m.martin@client.fr')
    expect(lu).toEqual({ entrees: [{ id: 'j.dupont', email: 'j.dupont@client.fr', roles: ['architecte', 'decideur'] }, { id: 'm.martin', email: 'm.martin@client.fr', roles: [] }] })
    if ('entrees' in lu) expect(lireAnnuaire(ecrireAnnuaire(lu.entrees))).toEqual(lu)
  })
  it('refuse une adresse de plus de 254 caractères', () => {
    expect(lireAnnuaire(`a ; ${'x'.repeat(250)}@b.fr`)).toEqual({ ligneInvalide: 1 })
  })
  it('signale la première ligne invalide', () => {
    expect(lireAnnuaire('a ; a@b.fr\nb ; pas-un-mail')).toEqual({ ligneInvalide: 2 })
    expect(lireAnnuaire('a ; a@b.fr ; roi')).toEqual({ ligneInvalide: 1 })
    expect(lireAnnuaire(' ; a@b.fr')).toEqual({ ligneInvalide: 1 })
  })
})

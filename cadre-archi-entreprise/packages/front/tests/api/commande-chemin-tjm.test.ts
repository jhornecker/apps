import { describe, expect, it } from 'vitest'
import { resoudreCommande } from '~/api/commande-chemin'

describe('commandes TJM : chemin par ressource', () => {
  it('chaque commande part sur sa route PATCH ou POST, la valeur du chemin sortie du corps', () => {
    expect(resoudreCommande('commandes/definirTjmGlobal', 'POST', { interne: 520 })).toEqual({ chemin: 'daily-rates', methode: 'PATCH', corps: { interne: 520 } })
    expect(resoudreCommande('commandes/definirTjmPortefeuille', 'POST', { code: 'digital', interne: null })).toEqual({ chemin: 'portfolios/digital/daily-rates', methode: 'PATCH', corps: { interne: null } })
    expect(resoudreCommande('commandes/definirTjmEquipe', 'POST', { code: 'portail', externe: 610 })).toEqual({ chemin: 'teams/portail/daily-rates', methode: 'PATCH', corps: { externe: 610 } })
    expect(resoudreCommande('commandes/heriterTjmExercice', 'POST', { id: 'EXE-2027', empreinte: 'e1' })).toEqual({ chemin: 'budget/fiscal-years/EXE-2027/inherit-daily-rates', methode: 'POST', corps: { empreinte: 'e1' } })
  })
})

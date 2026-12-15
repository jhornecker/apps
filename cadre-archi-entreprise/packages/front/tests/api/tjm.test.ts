import { describe, expect, it } from 'vitest'
import { creerApiTjm, PREFIXES } from '~/api/tjm'
import { transportMemoire } from '../socle/transport-memoire'

describe('client TJM', () => {
  it('lit les trois niveaux et la valorisation sur les chemins du catalogue', async () => {
    const t = transportMemoire()
    const api = creerApiTjm(t)
    await api.lireTjm()
    await api.valoriserCharge({ jours: 120, nature: 'externe', portefeuille: 'finance' })
    await api.valoriserCharge({ jours: 40.5, nature: 'interne', equipe: 'Équipe Portail' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET daily-rates',
      'GET daily-rates/valuation?jours=120&nature=externe&portefeuille=finance',
      'GET daily-rates/valuation?jours=40.5&nature=interne&equipe=%C3%89quipe+Portail',
    ])
    expect(PREFIXES).toEqual(['daily-rates'])
  })

  it('envoie chaque écriture comme commande : le corps porte le code, un null hérite', async () => {
    const t = transportMemoire()
    const api = creerApiTjm(t)
    await api.definirTjmGlobal({ interne: 520, externe: 680 })
    await api.definirTjmPortefeuille({ code: 'digital', interne: 560, externe: null })
    await api.definirTjmEquipe({ code: 'portail', externe: 610 })
    await api.heriterTjmExercice({ id: 'EXE-2027', empreinte: 'e1' })
    expect(t.appels).toEqual([
      { methode: 'POST', chemin: 'commandes/definirTjmGlobal', corps: { interne: 520, externe: 680 } },
      { methode: 'POST', chemin: 'commandes/definirTjmPortefeuille', corps: { code: 'digital', interne: 560, externe: null } },
      { methode: 'POST', chemin: 'commandes/definirTjmEquipe', corps: { code: 'portail', externe: 610 } },
      { methode: 'POST', chemin: 'commandes/heriterTjmExercice', corps: { id: 'EXE-2027', empreinte: 'e1' } },
    ])
  })
})

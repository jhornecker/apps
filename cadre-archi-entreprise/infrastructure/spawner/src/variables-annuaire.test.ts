import { describe, expect, it } from 'vitest'
import { descripteurMaximal, SECRETS_MAXIMAUX } from './essais/fixtures.ts'
import { variablesApi } from './variables.ts'

const ADRESSES = { api: 'http://api:4000', rendu: 'http://rendu:8000' }

describe('annuaire des personnes et domaines (UX-E15-F07, F08)', () => {
  it('avec le hub : CADRE_ANNUAIRE=hub, URL du hub, domaines et nom du client rendus', () => {
    const env = variablesApi(descripteurMaximal(), SECRETS_MAXIMAUX, ADRESSES, { url: 'https://hub.exemple.fr/api' })
    expect(env['CADRE_ANNUAIRE']).toBe('hub')
    expect(env['CADRE_HUB_URL']).toBe('https://hub.exemple.fr/api')
    expect(env['CADRE_HUB_JETON']).toBeDefined()
    expect(env['CADRE_DOMAINES_AUTORISES']).toBe(descripteurMaximal().domaines_autorises.join(','))
    expect(env['CADRE_CLIENT_NOM']).toBe(descripteurMaximal().nom)
  })

  it('sans hub : CADRE_ANNUAIRE=aucun, ni URL ni jeton du hub', () => {
    const env = variablesApi(descripteurMaximal(), SECRETS_MAXIMAUX, ADRESSES)
    expect(env['CADRE_ANNUAIRE']).toBe('aucun')
    expect(env['CADRE_HUB_URL']).toBeUndefined()
    expect(env['CADRE_HUB_JETON']).toBeUndefined()
    expect(env['CADRE_DOMAINES_AUTORISES']).toBeDefined()
  })
})

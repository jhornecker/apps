import { ConfigurationMemoire } from '@cadre/application'
import { describe, expect, it } from 'vitest'
import { ErreurDemarrage, lireConfiguration } from '../src/index.ts'

const valide = { CADRE_OIDC_ISSUER: 'https://idp.exemple.test/realms/cadre', CADRE_OIDC_AUDIENCE: 'cadre-api' }
const JETON = 'jeton_de_test_0123456789_abcdef'

describe('configuration : annuaire et domaines (UX-E15-F07, F08)', () => {
  it('par défaut : annuaire aucun, aucun filtre de domaine', async () => {
    const c = await lireConfiguration(new ConfigurationMemoire(valide))
    expect(c.annuaire).toEqual({ mode: 'aucun', nomClient: undefined })
    expect(c.domainesAutorises).toEqual([])
  })

  it('domaines : liste normalisée en minuscules, sans doublon ; valeur invalide refusée sans la citer', async () => {
    expect((await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_DOMAINES_AUTORISES: ' Acme.FR, it.acme.fr,acme.fr ' }))).domainesAutorises).toEqual(['acme.fr', 'it.acme.fr'])
    const e = await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_DOMAINES_AUTORISES: 'acme.fr,@@' })).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(ErreurDemarrage)
    expect((e as Error).message).toContain('CADRE_DOMAINES_AUTORISES')
    expect((e as Error).message).not.toContain('@@')
  })

  it('annuaire hub : exige l\'URL et le jeton, l\'URL doit être https ; le jeton n\'entre pas dans la configuration lue', async () => {
    const e1 = await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_ANNUAIRE: 'hub' })).catch((x: unknown) => x)
    expect(e1).toBeInstanceOf(ErreurDemarrage)
    expect((e1 as Error).message).toContain('CADRE_HUB_URL')
    const e2 = await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_ANNUAIRE: 'hub', CADRE_HUB_URL: 'http://hub.exemple', CADRE_HUB_JETON: JETON })).catch((x: unknown) => x)
    expect(e2).toBeInstanceOf(ErreurDemarrage)
    const c = await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_ANNUAIRE: 'hub', CADRE_HUB_URL: 'https://hub.exemple/api', CADRE_HUB_JETON: JETON, CADRE_CLIENT_NOM: 'Brico Démo' }))
    expect(c.annuaire).toEqual({ mode: 'hub', nomClient: 'Brico Démo' })
    expect(JSON.stringify(c)).not.toContain(JETON)
    const e3 = await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_ANNUAIRE: 'ldap' })).catch((x: unknown) => x)
    expect(e3).toBeInstanceOf(ErreurDemarrage)
  })
})

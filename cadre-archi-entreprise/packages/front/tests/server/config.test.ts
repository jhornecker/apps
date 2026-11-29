// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ErreurConfigurationBff, lireConfigurationBff } from '../../server/bff/config'

const valide = {
  CADRE_URL_PUBLIQUE: 'https://cadre.exemple.test/',
  CADRE_OIDC_ISSUER: 'https://idp.exemple.test',
  CADRE_OIDC_CLIENT_ID: 'cadre',
  CADRE_OIDC_CLIENT_SECRET: 'tres-secret-valeur',
  CADRE_SESSION_CLE: 'x'.repeat(32),
}

describe('configuration du BFF', () => {
  it('lit les valeurs et applique les défauts', () => {
    const c = lireConfigurationBff(valide)
    expect(c).toMatchObject({ urlPublique: 'https://cadre.exemple.test', dureeSessionS: 28800, securise: true })
  })

  it('refuse le démarrage en listant les manquants, sans citer les valeurs', () => {
    const e = (() => {
      try {
        lireConfigurationBff({ CADRE_OIDC_ISSUER: 'http://idp.exemple.test', CADRE_SESSION_CLE: 'courte-cle' })
      } catch (x) {
        return x as Error
      }
      return undefined
    })()
    expect(e).toBeInstanceOf(ErreurConfigurationBff)
    expect(e?.message).toContain('CADRE_URL_PUBLIQUE, CADRE_OIDC_CLIENT_ID, CADRE_OIDC_CLIENT_SECRET')
    expect(e?.message).toContain('CADRE_SESSION_CLE invalide')
    expect(e?.message).not.toContain('courte-cle')
  })
})

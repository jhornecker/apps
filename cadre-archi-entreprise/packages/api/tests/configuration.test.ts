import { ConfigurationMemoire } from '@cadre/application'
import { describe, expect, it } from 'vitest'
import { ErreurDemarrage, lireConfiguration } from '../src/index.ts'

const valide = {
  CADRE_OIDC_ISSUER: 'https://idp.exemple.test/realms/cadre',
  CADRE_OIDC_AUDIENCE: 'cadre-api',
  CADRE_GROUPES_ARCHITECTE: 'g-arch, g-arch2',
}

describe('configuration', () => {
  it('applique les valeurs par défaut et lit les groupes', async () => {
    const c = await lireConfiguration(new ConfigurationMemoire(valide))
    expect(c).toMatchObject({ hote: '127.0.0.1', port: 4000, racineReferentiel: './referentiel-local' })
    expect(c.groupes.architecte).toEqual(['g-arch', 'g-arch2'])
    expect(c.groupes.lecteur).toEqual([])
    expect(c.oidc.claimGroupes).toBe('groups')
  })

  it('extensions actives : architecture par défaut, liste paramétrable, code inconnu refusé', async () => {
    expect((await lireConfiguration(new ConfigurationMemoire(valide))).extensions).toEqual(['architecture'])
    expect((await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_EXTENSIONS: 'aucune' }))).extensions).toEqual([])
    const e = await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_EXTENSIONS: 'architecture,magie' })).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(ErreurDemarrage)
    expect((e as Error).message).toContain('CADRE_EXTENSIONS')
  })

  it('fuseau horaire : Europe/Paris par défaut, nom IANA inconnu refusé', async () => {
    expect((await lireConfiguration(new ConfigurationMemoire(valide))).fuseauHoraire).toBe('Europe/Paris')
    expect((await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_FUSEAU_HORAIRE: 'America/Montreal' }))).fuseauHoraire).toBe('America/Montreal')
    const e = await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_FUSEAU_HORAIRE: 'Mars/Olympus' })).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(ErreurDemarrage)
    expect((e as Error).message).toContain('CADRE_FUSEAU_HORAIRE')
  })

  it('paliers de licence : défaut, liste paramétrable, liste non croissante refusée', async () => {
    expect((await lireConfiguration(new ConfigurationMemoire(valide))).paliersLicence).toEqual([25, 50, 100, 250, 500])
    expect((await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_LICENCE_PALIERS: '10, 20,40' }))).paliersLicence).toEqual([10, 20, 40])
    const e = await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_LICENCE_PALIERS: '50,20' })).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(ErreurDemarrage)
    expect((e as Error).message).toContain('CADRE_LICENCE_PALIERS')
  })

  it('refuse le démarrage avec la liste des paramètres manquants', async () => {
    const e = await lireConfiguration(new ConfigurationMemoire({})).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(ErreurDemarrage)
    expect((e as Error).message).toContain('CADRE_OIDC_ISSUER, CADRE_OIDC_AUDIENCE')
  })

  it('refuse un port invalide et un émetteur non sécurisé sans citer les valeurs', async () => {
    const e = await lireConfiguration(
      new ConfigurationMemoire({ ...valide, CADRE_API_PORT: 'abc', CADRE_OIDC_ISSUER: 'http://idp.exemple.test' }),
    ).catch((x: unknown) => x)
    const m = (e as Error).message
    expect(m).toContain('CADRE_API_PORT')
    expect(m).toContain('CADRE_OIDC_ISSUER')
    expect(m).not.toContain('abc')
    expect(m).not.toContain('idp.exemple.test')
  })

  it('endoflife.date (UX-E10-F05) : active par défaut, désactivable, URL https sans identifiants, délai borné', async () => {
    expect((await lireConfiguration(new ConfigurationMemoire(valide))).endoflife).toEqual({ etat: 'actif', url: 'https://endoflife.date', delaiMs: 10000 })
    expect((await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_ENDOFLIFE: 'inactif' }))).endoflife.etat).toBe('inactif')
    for (const mauvais of [{ CADRE_ENDOFLIFE: 'oui' }, { CADRE_ENDOFLIFE_URL: 'http://endoflife.date' }, { CADRE_ENDOFLIFE_URL: 'https://u:p@miroir.test' }, { CADRE_ENDOFLIFE_DELAI_MS: '500' }]) {
      const e = await lireConfiguration(new ConfigurationMemoire({ ...valide, ...mauvais })).catch((x: unknown) => x)
      expect(e).toBeInstanceOf(ErreurDemarrage)
      expect((e as Error).message).toContain(Object.keys(mauvais)[0])
    }
  })

  it('chargement d\'un jeu de données (UX-E19) : actif par défaut, désactivable, valeur inconnue refusée', async () => {
    expect((await lireConfiguration(new ConfigurationMemoire(valide))).chargement).toEqual({ etat: 'actif' })
    expect((await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_CHARGEMENT: 'inactif' }))).chargement.etat).toBe('inactif')
    const e = await lireConfiguration(new ConfigurationMemoire({ ...valide, CADRE_CHARGEMENT: 'oui' })).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(ErreurDemarrage)
    expect((e as Error).message).toContain('CADRE_CHARGEMENT')
  })
})

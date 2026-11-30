import { ConfigurationMemoire } from '@cadre/application'
import { describe, expect, it } from 'vitest'
import { ErreurDemarrageMcp, evenementDemarrage, lireConfigurationMcp } from '../src/configuration.ts'

const valide = {
  CADRE_MCP_AUDIENCE: 'cadre-mcp',
  CADRE_MCP_URL: 'https://cadre.exemple.test/mcp',
  CADRE_OIDC_ISSUER: 'https://idp.exemple.test/realms/cadre',
  CADRE_OIDC_AUDIENCE: 'cadre-api',
  CADRE_GROUPES_LECTEUR: 'g-lec, g-lec2',
}
const lire = (env: Record<string, string>) => lireConfigurationMcp(new ConfigurationMemoire(env))

describe('configuration du serveur MCP', () => {
  it('est inactif, avec la raison, tant que l\'audience, l\'URL ou l\'émetteur manquent (sans erreur de démarrage)', async () => {
    expect(await lire({})).toEqual({ actif: false, raison: 'audience_absente' })
    expect(await lire({ CADRE_MCP_AUDIENCE: 'x' })).toEqual({ actif: false, raison: 'url_absente' })
    expect(await lire({ CADRE_MCP_AUDIENCE: 'x', CADRE_MCP_URL: 'https://a.test/mcp' })).toEqual({ actif: false, raison: 'emetteur_absent' })
    // Variables vides (compose les passe vides par défaut) : même chose.
    expect(await lire({ CADRE_MCP_AUDIENCE: '', CADRE_MCP_URL: '', CADRE_OIDC_ISSUER: 'https://idp.test' })).toEqual({ actif: false, raison: 'audience_absente' })
  })

  it('est actif avec les valeurs par défaut et lit les groupes et les scopes', async () => {
    const e = await lire({ ...valide, CADRE_MCP_SCOPES: 'cadre.lecture', CADRE_MCP_ORIGINES: 'https://client.exemple.test' })
    expect(e.actif).toBe(true)
    if (!e.actif) return
    expect(e.configuration).toMatchObject({ hote: '127.0.0.1', port: 4100, audience: 'cadre-mcp', url: 'https://cadre.exemple.test/mcp', reindexationS: 60, scopes: ['cadre.lecture'], origines: ['https://client.exemple.test'], debit: { max: 60, fenetreMs: 60_000 } })
    expect(e.configuration.groupes.lecteur).toEqual(['g-lec', 'g-lec2'])
    expect(e.configuration.groupes.architecte).toEqual([])
  })

  it('refuse le démarrage si l\'audience du MCP est celle de l\'API', async () => {
    const e = await lire({ ...valide, CADRE_MCP_AUDIENCE: 'cadre-api' }).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(ErreurDemarrageMcp)
    expect((e as Error).message).toContain('distincte')
  })

  it('refuse une URL ou un réglage invalide sans citer les valeurs', async () => {
    const e = await lire({ ...valide, CADRE_MCP_URL: 'http://cadre.exemple.test/mcp?x=1', CADRE_MCP_PORT: 'abc' }).catch((x: unknown) => x)
    const m = (e as Error).message
    expect(m).toContain('CADRE_MCP_URL')
    expect(m).toContain('CADRE_MCP_PORT')
    expect(m).not.toContain('abc')
    expect(m).not.toContain('exemple.test')
    expect(await lire({ ...valide, CADRE_MCP_ORIGINES: 'pas une origine' }).catch((x: unknown) => x)).toBeInstanceOf(ErreurDemarrageMcp)
    expect(await lire({ ...valide, CADRE_MCP_ORIGINES: 'https://a.test/chemin' }).catch((x: unknown) => x)).toBeInstanceOf(ErreurDemarrageMcp)
  })

  it('le message de démarrage dit mcp_actif (avec les outils) ou mcp_inactif (avec la raison)', async () => {
    expect(evenementDemarrage({ actif: false, raison: 'audience_absente' }, [])).toEqual({ evenement: 'mcp_inactif', raison: 'audience_absente' })
    expect(evenementDemarrage(await lire(valide), ['lire_fiche'])).toEqual({ evenement: 'mcp_actif', outils: ['lire_fiche'], lecture_seule: true })
  })
})

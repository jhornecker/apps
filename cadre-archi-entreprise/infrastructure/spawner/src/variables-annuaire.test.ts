import { describe, expect, it } from 'vitest'
import { descripteurMaximal, SECRETS_MAXIMAUX } from './essais/fixtures.ts'
import { variablesApi } from './variables.ts'
import { domainesDejaPris, domainesOperateur } from './descripteur.ts'
import { rendreCompose } from './rendu-compose.ts'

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

  it('domaines de l\'opérateur (CADRE_DOMAINES_OPERATEUR) : ajoutés à ceux du client, sans doublon, jamais dans client.yaml', () => {
    const d = descripteurMaximal()
    const env = variablesApi(d, SECRETS_MAXIMAUX, ADRESSES, undefined, ['operateur.exemple', d.domaines_autorises[0] ?? ''])
    expect(env['CADRE_DOMAINES_AUTORISES']).toBe([...d.domaines_autorises, 'operateur.exemple'].join(','))
    const r = rendreCompose(d, SECRETS_MAXIMAUX, { racine: '/srv/cadre', domainesOperateur: ['operateur.exemple'] })
    expect(r['compose.yml']).toContain('operateur.exemple')
  })

  it('CADRE_DOMAINES_OPERATEUR : liste normalisée, vide admise, domaine invalide refusé', () => {
    expect(domainesOperateur(undefined)).toEqual([])
    expect(domainesOperateur(' Operateur.Exemple , autre.exemple,,operateur.exemple')).toEqual(['operateur.exemple', 'autre.exemple'])
    expect(() => domainesOperateur('pas un domaine')).toThrow(/CADRE_DOMAINES_OPERATEUR/)
  })

  it('un domaine de l\'opérateur n\'est jamais « déjà pris » par un autre client', () => {
    const autres = [{ code: 'acme', etat: 'actif' as const, domaines_autorises: ['operateur.exemple', 'acme.exemple'] }]
    expect(domainesDejaPris({ code: 'beta', domaines_autorises: ['operateur.exemple'] }, autres)).toHaveLength(1)
    expect(domainesDejaPris({ code: 'beta', domaines_autorises: ['operateur.exemple', 'it.operateur.exemple'] }, autres, ['operateur.exemple'])).toEqual([])
    expect(domainesDejaPris({ code: 'beta', domaines_autorises: ['acme.exemple'] }, autres, ['operateur.exemple'])).toHaveLength(1)
  })

  it('MCP public en lecture seule (choix du porteur, 12 déc.) : l\'écriture par MCP n\'est jamais activée ni publiée', () => {
    const d = descripteurMaximal()
    expect(variablesApi(d, SECRETS_MAXIMAUX, ADRESSES)['CADRE_MCP_ECRITURE']).toBeUndefined()
    const compose = rendreCompose(d, SECRETS_MAXIMAUX, { racine: '/srv/cadre' })['compose.yml']
    expect(compose).not.toContain('CADRE_MCP_ECRITURE')
    // Seul le conteneur MCP (lecture) porte la route /mcp ; l'API n'a aucune étiquette Traefik.
    expect(compose).toMatch(/cadre-[a-z0-9-]+-mcp/)
    expect(compose).not.toMatch(/cadre-[a-z0-9-]+-api\.rule/)
  })
})

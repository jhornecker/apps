// @vitest-environment node
import { createPublicKey, verify } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { creerBff } from '../../server/bff/bff'
import { ErreurConfigurationBff } from '../../server/bff/config'
import { creerSessionEssai, groupeEssai, lireReglageEssai } from '../../server/bff/session-essai'
import { MagasinSessionsMemoire } from '../../server/bff/sessions'
import { CONFIG, fauxOidc, requete } from './outils'

const LOCAL = { urlPublique: 'http://localhost:3000' }

describe('session d\'essai : activation (TECH-E03-P01a)', () => {
  it('absente ou inactive : aucune session d\'essai', () => {
    expect(lireReglageEssai({}, LOCAL)).toBeUndefined()
    expect(lireReglageEssai({ CADRE_SESSION_ESSAI: 'inactif' }, LOCAL)).toBeUndefined()
  })

  it('refusée en production : démarrage impossible', () => {
    expect(() => lireReglageEssai({ CADRE_SESSION_ESSAI: 'actif', NODE_ENV: 'production' }, LOCAL)).toThrow(ErreurConfigurationBff)
  })

  it('refusée hors URL locale en http (https, autre hôte) et pour une valeur inconnue', () => {
    for (const urlPublique of ['https://localhost:3000', 'http://cadre.exemple.test', 'https://cadre.exemple.test', 'http://10.0.0.1:3000']) {
      expect(() => lireReglageEssai({ CADRE_SESSION_ESSAI: 'actif' }, { urlPublique })).toThrow(ErreurConfigurationBff)
    }
    expect(() => lireReglageEssai({ CADRE_SESSION_ESSAI: 'oui' }, LOCAL)).toThrow(ErreurConfigurationBff)
  })

  it('active en local : émetteur sous /auth/essai, audience de l\'API', () => {
    expect(lireReglageEssai({ CADRE_SESSION_ESSAI: 'actif', CADRE_OIDC_AUDIENCE: 'api-cadre' }, { urlPublique: 'http://127.0.0.1:3000' }))
      .toEqual({ emetteur: 'http://127.0.0.1:3000/auth/essai', audience: 'api-cadre' })
  })
})

describe('session d\'essai : ouverture', () => {
  const monter = () => {
    const config = { ...CONFIG, urlPublique: 'https://cadre.exemple.test', securise: false }
    const magasin = new MagasinSessionsMemoire()
    const maintenantS = () => 1000
    const reglage = { emetteur: 'https://cadre.exemple.test/auth/essai', audience: 'api-cadre' }
    const essai = creerSessionEssai({ config, reglage, magasin, maintenantS })
    const bff = creerBff({ config, oidc: fauxOidc(), magasin, maintenantS })
    return { essai, bff, reglage }
  }

  it('pose une session reconnue par le BFF, sans jeton visible, et redirige en interne seulement', async () => {
    const { essai, bff } = monter()
    const r = await essai.ouvrir(requete('/auth/essai/session?role=architecte&retour=/initiatives'))
    expect(r.statut).toBe(302)
    expect(r.entetes['location']).toBe('/initiatives')
    const session = await bff.session(requete('/auth/session', r.cookies))
    expect(session.corps).toMatchObject({ connecte: true, utilisateur: { nom: 'Essai architecte' } })
    expect(JSON.stringify(session)).not.toContain('eyJ')
    const ailleurs = await essai.ouvrir(requete('/auth/essai/session?retour=//exemple.test'))
    expect(ailleurs.entetes['location']).toBe('/')
  })

  it('le jeton d\'accès est un JWT ES256 vérifiable par le JWKS publié, avec iss, aud, sub et le groupe du rôle', async () => {
    const { essai, bff, reglage } = monter()
    const r = await essai.ouvrir(requete('/auth/essai/session?role=lecteur'))
    const acces = await bff.jetonPourApi(requete('/api/x', r.cookies))
    const [entete = '', charge = '', signature = ''] = (acces?.jeton ?? '').split('.')
    const cle = (essai.jwks().corps as { keys: Record<string, string>[] }).keys[0]
    expect(cle?.['kid']).toBe(JSON.parse(Buffer.from(entete, 'base64url').toString())['kid'])
    const publique = createPublicKey({ key: cle as never, format: 'jwk' })
    expect(verify('sha256', Buffer.from(`${entete}.${charge}`), { key: publique, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'))).toBe(true)
    expect(JSON.parse(Buffer.from(charge, 'base64url').toString())).toMatchObject({ iss: reglage.emetteur, aud: 'api-cadre', sub: 'essai.lecteur', groups: [groupeEssai('lecteur')] })
    expect(essai.decouverte().corps).toMatchObject({ issuer: reglage.emetteur, jwks_uri: `${reglage.emetteur}/jwks` })
  })

  it('rôle inconnu : 400, aucune session', async () => {
    const { essai } = monter()
    const r = await essai.ouvrir(requete('/auth/essai/session?role=admin-total'))
    expect(r.statut).toBe(400)
    expect(r.cookies).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import type { Utilisateur } from '@cadre/application'
import { creerServeur } from '../src/index.ts'
import { creerSecretsInternes, emettreJetonAssistant, ENTETE_INTERNE, lireReglageProvenanceAutre, naturePermise, verifierJetonAssistant } from '../src/provenance.ts'
import { ErreurDemarrage } from '../src/configuration.ts'
import { serveurPourCatalogue } from '../src/catalogue-serveur.ts'

const jean: Utilisateur = { id: 'u-jean', roles: ['architecte'] }
const T0 = new Date('2026-12-13T10:00:00Z')
const s0 = Math.floor(T0.getTime() / 1000)

describe('jeton interne de l’assistant (UX-E18-F05)', () => {
  const secrets = creerSecretsInternes()
  it('aller-retour : utilisateur et rôles recopiés', () => {
    expect(verifierJetonAssistant(secrets, emettreJetonAssistant(secrets, jean, 'conv-1', s0), s0 + 10)).toEqual(jean)
  })
  it('expiré après 5 minutes, mal signé, autre clé ou mal formé : refusé', () => {
    const j = emettreJetonAssistant(secrets, jean, 'conv-1', s0)
    expect(verifierJetonAssistant(secrets, j, s0 + 301)).toBeUndefined()
    expect(verifierJetonAssistant(secrets, `${j}x`, s0)).toBeUndefined()
    expect(verifierJetonAssistant(creerSecretsInternes(), j, s0)).toBeUndefined()
    expect(verifierJetonAssistant(secrets, 'a.b', s0)).toBeUndefined()
  })
  it('un rôle inconnu dans le jeton le rend invalide', () => {
    const faux = emettreJetonAssistant(secrets, { id: 'x', roles: ['dieu' as never] }, 'c', s0)
    expect(verifierJetonAssistant(secrets, faux, s0)).toBeUndefined()
  })
})

describe('natures permises par provenance', () => {
  it('interface et assistant : tout ; autre : lecture par défaut', () => {
    expect(naturePermise('interface', 'commande', 'lecture')).toBe(true)
    expect(naturePermise('assistant', 'commande', 'lecture')).toBe(true)
    expect(naturePermise('autre', 'lecture', 'lecture')).toBe(true)
    expect(naturePermise('autre', 'apercu', 'lecture')).toBe(false)
    expect(naturePermise('autre', 'commande', 'lecture')).toBe(false)
    expect(naturePermise('autre', 'apercu', 'apercu')).toBe(true)
    expect(naturePermise('autre', 'commande', 'apercu')).toBe(false)
    expect(naturePermise('autre', 'commande', 'tout')).toBe(true)
  })
  it('le réglage vient de CADRE_PROVENANCE_AUTRE, valeur inconnue refusée au démarrage', () => {
    expect(lireReglageProvenanceAutre({})).toBe('lecture')
    expect(lireReglageProvenanceAutre({ CADRE_PROVENANCE_AUTRE: 'tout' })).toBe('tout')
    expect(() => lireReglageProvenanceAutre({ CADRE_PROVENANCE_AUTRE: 'x' })).toThrow(ErreurDemarrage)
  })
})

describe('hook de provenance sur le serveur', () => {
  const secrets = creerSecretsInternes()
  const refus: { nature: string; operation: string }[] = []
  const monter = async () => {
    const serveur = await serveurPourCatalogue({
      authentifier: async (j) => (j === 'jeton-interface' ? jean : undefined),
      authentifierMcp: async (j) => (j === 'jeton-mcp' ? jean : undefined),
      secretsInternes: secrets,
      maintenant: () => T0,
      refusProvenance: (e) => { refus.push(e) },
    })
    return serveur
  }
  const appel = (serveur: Awaited<ReturnType<typeof monter>>, methode: 'GET' | 'POST', url: string, jeton: string, entetes: Record<string, string> = {}) =>
    serveur.inject({ method: methode, url, headers: { authorization: `Bearer ${jeton}`, ...entetes }, ...(methode === 'POST' ? { payload: {} } : {}) })

  it('jeton MCP : 200 sur une lecture, 403 provenance_non_permise sur une commande (journalisé)', async () => {
    const serveur = await monter()
    expect((await appel(serveur, 'GET', '/moi', 'jeton-mcp')).statusCode).toBe(200)
    const r = await appel(serveur, 'POST', '/commandes/creerEquipe', 'jeton-mcp')
    expect(r.statusCode).toBe(403)
    expect(r.json()).toEqual({ erreur: 'provenance_non_permise' })
    expect(refus.at(-1)).toMatchObject({ nature: 'commande' })
  })

  it('jeton MCP : un export (POST de nature lecture) reste permis', async () => {
    const serveur = await monter()
    const r = await appel(serveur, 'POST', '/commandes/exporterListe', 'jeton-mcp')
    expect(r.statusCode).not.toBe(403)
  })

  it('l’interface garde ses droits d’écriture (le front ne change pas)', async () => {
    const serveur = await monter()
    const r = await appel(serveur, 'POST', '/commandes/creerEquipe', 'jeton-interface')
    expect(r.statusCode).not.toBe(403)
    expect(r.json()).not.toEqual({ erreur: 'provenance_non_permise' })
  })

  it('assistant : jeton interne + en-tête secret acceptés ; sans l’en-tête, ou en-tête faux, ou jeton expiré : 401', async () => {
    const serveur = await monter()
    const jeton = emettreJetonAssistant(secrets, jean, 'c1', s0)
    expect((await appel(serveur, 'GET', '/moi', jeton, { [ENTETE_INTERNE]: secrets.entete })).statusCode).toBe(200)
    expect((await appel(serveur, 'GET', '/moi', jeton)).statusCode).toBe(401)
    expect((await appel(serveur, 'GET', '/moi', jeton, { [ENTETE_INTERNE]: 'faux' })).statusCode).toBe(401)
    const vieux = emettreJetonAssistant(secrets, jean, 'c1', s0 - 1000)
    expect((await appel(serveur, 'GET', '/moi', vieux, { [ENTETE_INTERNE]: secrets.entete })).statusCode).toBe(401)
  })

  it('assistant : peut écrire (nature commande permise)', async () => {
    const serveur = await monter()
    const jeton = emettreJetonAssistant(secrets, jean, 'c1', s0)
    const r = await appel(serveur, 'POST', '/commandes/creerEquipe', jeton, { [ENTETE_INTERNE]: secrets.entete })
    expect(r.json()).not.toEqual({ erreur: 'provenance_non_permise' })
  })

  it('sans canal MCP configuré, un jeton MCP est un simple 401', async () => {
    const serveur = await creerServeur({ authentifier: async () => undefined })
    expect((await appel(serveur as never, 'GET', '/moi', 'jeton-mcp')).statusCode).toBe(401)
  })
})

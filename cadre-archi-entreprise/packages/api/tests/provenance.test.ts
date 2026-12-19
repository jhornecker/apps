import { describe, expect, it } from 'vitest'
import type { Utilisateur } from '@cadre/application'
import { creerServeur } from '../src/index.ts'
import { creerSecretsInternes, emettreJetonAssistant, ENTETE_INTERNE, lireReglageProvenanceAutre, naturePermise, verifierJetonAssistant } from '../src/provenance.ts'
import { ErreurDemarrage } from '../src/configuration.ts'
import { serveurPourCatalogue } from '../src/catalogue-serveur.ts'
import { catalogueDe } from '../src/catalogue.ts'
import { routeFermeeAuxModeles } from '../src/outils-catalogue.ts'
import { estMigree } from '../src/chemins.ts'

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
  it('interface : tout ; assistant : lecture et aperçu, jamais de commande ; autre : lecture par défaut', () => {
    expect(naturePermise('interface', 'commande', 'lecture')).toBe(true)
    expect(naturePermise('assistant', 'commande', 'tout')).toBe(false)
    expect(naturePermise('assistant', 'lecture', 'lecture')).toBe(true)
    expect(naturePermise('assistant', 'apercu', 'lecture')).toBe(true)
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
  const refus: { provenance: string; nature: string; operation: string }[] = []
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
    const r = await appel(serveur, 'POST', '/teams', 'jeton-mcp')
    expect(r.statusCode).toBe(403)
    expect(r.json()).toEqual({ erreur: 'provenance_non_permise' })
    expect(refus.at(-1)).toMatchObject({ nature: 'commande' })
  })

  it('jeton MCP : les routes fermées aux modèles (chat, réglages, exports et documents en fichier) sont refusées aussi en REST direct', async () => {
    const serveur = await monter()
    for (const [methode, url] of [['POST', '/exports/liste'], ['GET', '/chat/conversations'], ['GET', '/settings/people']] as const) {
      const r = await appel(serveur, methode, url, 'jeton-mcp')
      expect(r.statusCode, `${methode} ${url}`).toBe(403)
      expect(r.json()).toEqual({ erreur: 'provenance_non_permise' })
    }
    // L'interface, elle, n'est pas concernée.
    expect((await appel(serveur, 'GET', '/chat/conversations', 'jeton-interface')).json()).not.toEqual({ erreur: 'provenance_non_permise' })
  })

  it('l’interface garde ses droits d’écriture (le front ne change pas)', async () => {
    const serveur = await monter()
    const r = await appel(serveur, 'POST', '/teams', 'jeton-interface')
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

  it('assistant : une commande est refusée par l’API elle-même (403, journalisé) ; la confirmation passe par l’interface', async () => {
    const serveur = await monter()
    const jeton = emettreJetonAssistant(secrets, jean, 'c1', s0)
    const r = await appel(serveur, 'POST', '/teams', jeton, { [ENTETE_INTERNE]: secrets.entete })
    expect(r.statusCode).toBe(403)
    expect(r.json()).toEqual({ erreur: 'provenance_non_permise' })
    expect(refus.at(-1)).toMatchObject({ provenance: 'assistant', nature: 'commande' })
  })

  it('assistant et MCP : une route absente du catalogue est refusée (pas d’ouverture par oubli) ; l’interface n’est pas concernée', async () => {
    const serveur = await monter()
    serveur.post('/route-oubliee', async () => ({ ecrit: true }))
    const jeton = emettreJetonAssistant(secrets, jean, 'c1', s0)
    expect((await appel(serveur, 'POST', '/route-oubliee', jeton, { [ENTETE_INTERNE]: secrets.entete })).statusCode).toBe(403)
    expect((await appel(serveur, 'POST', '/route-oubliee', 'jeton-mcp')).statusCode).toBe(403)
    expect(refus.at(-1)).toMatchObject({ nature: 'hors_catalogue' })
    expect((await appel(serveur, 'POST', '/route-oubliee', 'jeton-interface')).statusCode).toBe(200)
  })

  it('jeton MCP : HEAD sur une lecture suit la règle du GET ; une URL inconnue reste un 404', async () => {
    const serveur = await monter()
    expect((await serveur.inject({ method: 'HEAD', url: '/moi', headers: { authorization: 'Bearer jeton-mcp' } })).statusCode).toBe(200)
    expect((await appel(serveur, 'GET', '/nexiste/pas', 'jeton-mcp')).statusCode).toBe(404)
  })

  it('chemins par ressource (F11) : chaque commande migrée, à son chemin par ressource, suit la règle de sa nature pour l’assistant et le MCP', async () => {
    const serveur = await monter()
    const jeton = emettreJetonAssistant(secrets, jean, 'c1', s0)
    const ecarts: string[] = []
    const migrees = catalogueDe(serveur).filter((e) => estMigree(e.operation))
    expect(migrees.length).toBeGreaterThan(150)
    for (const e of migrees) {
      const url = e.chemin.replaceAll(/:([A-Za-z_]+)/g, 'X-1')
      for (const [provenance, entetes, permis] of [
        ['assistant', { [ENTETE_INTERNE]: secrets.entete }, e.nature !== 'commande' && !routeFermeeAuxModeles(e)],
        ['autre', {}, e.nature === 'lecture' && !routeFermeeAuxModeles(e)],
      ] as const) {
        const j = provenance === 'assistant' ? jeton : 'jeton-mcp'
        for (const [methode, cible] of [[e.methode, url]] as const) {
          const r = await serveur.inject({ method: methode, url: cible, headers: { authorization: `Bearer ${j}`, ...entetes }, ...(methode === 'DELETE' ? {} : { payload: {} }) })
          const refuse = r.statusCode === 403 && r.body.includes('provenance_non_permise')
          if (refuse === permis) ecarts.push(`${provenance} ${methode} ${cible} (${e.nature}) : ${String(r.statusCode)}`)
        }
      }
    }
    expect(ecarts).toEqual([])
  })

  it('chemins par ressource : un deux-points encodé (%3A) ne contourne pas la provenance', async () => {
    const serveur = await monter()
    const r = await serveur.inject({ method: 'POST', url: '/lots/INI-001-L1%3Achanger-statut', headers: { authorization: 'Bearer jeton-mcp' }, payload: {} })
    expect(r.statusCode === 403 || r.statusCode === 404).toBe(true)
  })

  it('en-tête interne répété : refusé (401)', async () => {
    const serveur = await monter()
    const jeton = emettreJetonAssistant(secrets, jean, 'c1', s0)
    const r = await serveur.inject({ method: 'GET', url: '/moi', headers: { authorization: `Bearer ${jeton}`, [ENTETE_INTERNE]: [secrets.entete, secrets.entete] } })
    expect(r.statusCode).toBe(401)
  })

  it('sans canal MCP configuré, un jeton MCP est un simple 401', async () => {
    const serveur = await creerServeur({ authentifier: async () => undefined })
    expect((await appel(serveur as never, 'GET', '/moi', 'jeton-mcp')).statusCode).toBe(401)
  })
})

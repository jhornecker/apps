import { describe, expect, it } from 'vitest'
import type { Utilisateur } from '@cadre/application'
import { serveurPourCatalogue } from '../src/catalogue-serveur.ts'
import { catalogueDe } from '../src/catalogue.ts'
import { creerSecretsInternes, emettreJetonAssistant, ENTETE_INTERNE } from '../src/provenance.ts'
import { CHEMINS_JAMAIS_EXPOSES, DOMAINES_JAMAIS_EXPOSES, operationVisible } from '../src/outils-catalogue.ts'

const archi: Utilisateur = { id: 'u-archi', roles: ['architecte'] }
const lecteur: Utilisateur = { id: 'u-lect', roles: ['lecteur'] }
const secrets = creerSecretsInternes()
const T0 = new Date('2026-12-13T10:00:00Z')

const monter = async (journal: unknown[] = []) =>
  serveurPourCatalogue({
    authentifier: async (j) => (j === 'archi' ? archi : j === 'lecteur' ? lecteur : undefined),
    authentifierMcp: async (j) => (j === 'mcp-archi' ? archi : j === 'mcp-lecteur' ? lecteur : undefined),
    secretsInternes: secrets,
    maintenant: () => T0,
    mcp: { journaliser: (a) => { journal.push(a) } },
  })
type Serveur = Awaited<ReturnType<typeof monter>>

const rpc = async (serveur: Serveur, jeton: string, methode: string, params?: Record<string, unknown>, entetes: Record<string, string> = {}) => {
  const r = await serveur.inject({ method: 'POST', url: '/mcp', headers: { authorization: `Bearer ${jeton}`, 'content-type': 'application/json', ...entetes }, payload: { jsonrpc: '2.0', id: 1, method: methode, ...(params === undefined ? {} : { params }) } })
  return { statut: r.statusCode, corps: r.json() as { result?: { tools?: { name: string }[]; content?: { text: string }[]; isError?: boolean }; error?: { code: number } } }
}
const appel = (serveur: Serveur, jeton: string, nom: string, args: Record<string, unknown>) => rpc(serveur, jeton, 'tools/call', { name: nom, arguments: args })

describe('MCP unique dans l’API (UX-E18-F06)', () => {
  it('sans jeton : 401 ; la route /mcp n’est pas dans le catalogue', async () => {
    const serveur = await monter()
    expect((await serveur.inject({ method: 'POST', url: '/mcp', payload: {} })).statusCode).toBe(401)
    expect(catalogueDe(serveur).some((e) => e.chemin === '/mcp')).toBe(false)
  })

  it('initialize, ping et tools/list : les tools de lecture sont offerts', async () => {
    const serveur = await monter()
    expect((await rpc(serveur, 'mcp-archi', 'initialize', { protocolVersion: '2025-06-18' })).corps.result).toMatchObject({ serverInfo: { name: 'cadre-mcp' } })
    expect((await rpc(serveur, 'mcp-archi', 'ping')).corps.result).toEqual({})
    const noms = (await rpc(serveur, 'mcp-archi', 'tools/list')).corps.result?.tools?.map((t) => t.name)
    expect(noms).toEqual(['rechercher', 'lire', 'chercher', 'chercher_operation', 'appeler_operation', 'valoriser_charge'])
  })

  it('chercher_operation ne découvre aucune commande ni aucune opération des domaines fermés', async () => {
    const serveur = await monter()
    const r = await appel(serveur, 'mcp-archi', 'chercher_operation', {})
    const liste = JSON.parse(r.corps.result?.content?.[0]?.text.replace(/<\/?donnee>/g, '') ?? '[]') as { operation: string; domaine: string }[]
    expect(liste.length).toBeGreaterThan(10)
    const natures = new Map(catalogueDe(serveur).map((e) => [e.operation, e]))
    for (const o of liste) {
      const e = natures.get(o.operation)
      expect(e?.nature).not.toBe('commande')
      expect(DOMAINES_JAMAIS_EXPOSES).not.toContain(e?.domaine)
    }
  })

  it('appeler_operation : une lecture passe, une commande ou un nom inconnu rendent le même refus', async () => {
    const serveur = await monter()
    const ok = await appel(serveur, 'mcp-archi', 'rechercher', { texte: 'crm' })
    expect(ok.corps.result?.isError).toBe(false)
    expect(ok.corps.result?.content?.[0]?.text).toMatch(/^<donnee>/)
    const commande = await appel(serveur, 'mcp-archi', 'appeler_operation', { operation: 'creerEquipe' })
    const inconnu = await appel(serveur, 'mcp-archi', 'appeler_operation', { operation: 'nexistepas' })
    expect(commande.corps.result).toEqual(inconnu.corps.result)
    expect(inconnu.corps.result?.content?.[0]?.text).toBe('operation_inconnue')
  })

  it('appeler_operation : un paramètre de chemin « . » ou « .. » est refusé (il ferait changer de route)', async () => {
    const serveur = await monter()
    const e = catalogueDe(serveur).find((x) => x.methode === 'GET' && /\/:[A-Za-z_]+\//.test(x.chemin) && operationVisible(x, { roles: archi.roles, provenance: 'autre', reglageAutre: 'lecture' }))
    expect(e).toBeDefined()
    const nom = /:([A-Za-z_]+)/.exec(e?.chemin ?? '')?.[1] ?? 'id'
    for (const v of ['..', '.']) {
      const r = await appel(serveur, 'mcp-archi', 'appeler_operation', { operation: e?.operation, parametres: { [nom]: v } })
      expect(r.corps.error?.code).toBe(-32602)
    }
  })

  it('appeler_operation : sur un chemin à geste (F11, dernier segment), le geste reste littéral et n’est jamais rempli par un argument du modèle', async () => {
    const serveur = await serveurPourCatalogue({ authentifierMcp: async (j) => (j === 'mcp-archi' ? archi : undefined), provenanceAutre: 'apercu', mcp: { journaliser: () => undefined } })
    const ctx = { roles: archi.roles, provenance: 'autre' as const, reglageAutre: 'apercu' as const }
    const e = catalogueDe(serveur).find((x) => /:[A-Za-z_]+\/[a-z-]+$/.test(x.chemin) && operationVisible(x, ctx))
    expect(e).toBeDefined()
    const geste = /\/([a-z-]+)$/.exec(e?.chemin ?? '')?.[1] ?? ''
    const parametres = Object.fromEntries([...(e?.chemin ?? '').matchAll(/:([A-Za-z_]+)/g)].map((m) => [m[1] ?? '', 'X-1']))
    const r = await appel(serveur, 'mcp-archi', 'appeler_operation', { operation: e?.operation, parametres: { ...parametres, [geste]: 'autre-chose' } })
    // Le bon gestionnaire répond (corps incomplet : refus de validation), pas un 404 d'URL déformée.
    expect(r.corps.result?.content?.[0]?.text).not.toBe('objet_introuvable')
  })

  it('un tool inconnu ou des arguments invalides sont refusés proprement', async () => {
    const serveur = await monter()
    expect((await appel(serveur, 'mcp-archi', 'inconnu', {})).corps.result?.isError).toBe(true)
    expect((await appel(serveur, 'mcp-archi', 'rechercher', { texte: '' })).corps.error?.code).toBe(-32602)
    expect((await rpc(serveur, 'mcp-archi', 'inexistant')).corps.error?.code).toBe(-32601)
  })

  it('le journal garde l’outil, la provenance, le statut et la durée, sans argument', async () => {
    const journal: unknown[] = []
    const serveur = await monter(journal)
    await appel(serveur, 'mcp-archi', 'rechercher', { texte: 'secret-a-ne-pas-journaliser' })
    expect(journal).toHaveLength(1)
    expect(JSON.stringify(journal)).not.toContain('secret-a-ne-pas-journaliser')
    expect(journal[0]).toMatchObject({ outil: 'rechercher', provenance: 'autre', statut: 'ok' })
  })

  it('l’assistant passe par le même MCP avec son jeton interne (provenance assistant)', async () => {
    const journal: unknown[] = []
    const serveur = await monter(journal)
    const jeton = emettreJetonAssistant(secrets, lecteur, 'c1', Math.floor(T0.getTime() / 1000))
    const r = await appel(serveur, jeton, 'rechercher', { texte: 'crm' })
    expect(r.statut).toBe(401) // sans l'en-tête interne : refusé
    const bon = await rpc(serveur, jeton, 'tools/call', { name: 'rechercher', arguments: { texte: 'crm' } }, { [ENTETE_INTERNE]: secrets.entete })
    expect(bon.corps.result?.isError).toBe(false)
    expect(journal.at(-1)).toMatchObject({ provenance: 'assistant' })
  })

  it('les listes « jamais exposés » sont figées', () => {
    expect(DOMAINES_JAMAIS_EXPOSES).toEqual(['chat', 'administration', 'perimetres'])
    expect(CHEMINS_JAMAIS_EXPOSES).toEqual(['/settings/', '/me', '/sante'])
  })

  it('aucune opération visible n’est une commande, un fichier ou une route fermée, pour aucun rôle', async () => {
    const serveur = await monter()
    for (const roles of [['architecte'], ['lecteur'], ['porteur'], ['decideur'], ['responsable_production']] as const) {
      for (const provenance of ['autre', 'assistant'] as const) {
        for (const e of catalogueDe(serveur)) {
          if (!operationVisible(e, { roles, provenance, reglageAutre: 'lecture' })) continue
          expect(e.nature).not.toBe('commande')
          expect(e.sortie === 'fichier' || e.sortie === 'flux').toBe(false)
          expect(e.chemin.startsWith('/chat')).toBe(false)
        }
      }
    }
  })
})

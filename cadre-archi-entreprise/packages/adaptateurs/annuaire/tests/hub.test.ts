import { describe, expect, it } from 'vitest'
import { ConfigurationMemoire } from '@cadre/application'
import { creerAnnuairePersonnes, creerAnnuaireHub, lireDomainesAutorises, urlHubValide, type FetchHub, type OptionsHub } from '../src/index.ts'

const JETON = 'jeton_de_test_0123456789_abcdef'
type Appel = { url: string; methode: string; headers: Record<string, string>; corps: unknown }

const faux = (reponses: { status: number; corps?: unknown; brut?: string }[]) => {
  const appels: Appel[] = []
  const f: FetchHub = async (url, init) => {
    appels.push({ url, methode: init.method, headers: init.headers, corps: init.body === undefined ? undefined : JSON.parse(init.body) })
    const r = reponses.shift() ?? { status: 500 }
    return { status: r.status, text: async () => r.brut ?? (r.corps === undefined ? '' : JSON.stringify(r.corps)) }
  }
  return { f, appels }
}
const monter = (reponses: Parameters<typeof faux>[0], extra: Partial<OptionsHub> = {}) => {
  const { f, appels } = faux(reponses)
  const lignes: string[] = []
  const annuaire = creerAnnuaireHub({ url: 'https://hub.exemple/', jeton: JETON, client: 'acme', domaines: ['acme.exemple'], fetch: f, journaliser: (e, c) => lignes.push(JSON.stringify({ e, c })), ...extra })
  return { annuaire, appels, lignes }
}
const P = { id: 'u-1', nom: 'Hugo Lambert', adresse: 'hugo@acme.exemple', role: 'decideur' }

describe('adaptateur annuaire hub', () => {
  it('liste : envoie le jeton en Bearer vers la route du client, valide et complète la réponse', async () => {
    const { annuaire, appels } = monter([{ status: 200, corps: { personnes: [P, { ...P, id: 'u-2', role: null, origine: 'invite', derniereConnexion: '2026-12-10T10:00:00.000Z' }] } }])
    const r = await annuaire.lister()
    expect(appels[0]).toMatchObject({ url: 'https://hub.exemple/api/clients/acme/personnes', methode: 'GET' })
    expect(appels[0]?.headers['authorization']).toBe(`Bearer ${JETON}`)
    expect(r.ok && r.valeur).toEqual([
      { ...P, origine: 'sso', derniereConnexion: null, invitationEnvoyeeLe: null },
      { ...P, id: 'u-2', role: null, origine: 'invite', derniereConnexion: '2026-12-10T10:00:00.000Z', invitationEnvoyeeLe: null },
    ])
  })

  it('n\'ajoute pas /api quand l\'URL du hub le porte déjà (forme documentée par le spawner)', async () => {
    const { annuaire, appels } = monter([{ status: 200, corps: { personnes: [] } }], { url: 'https://hub.exemple.fr/api' })
    await annuaire.lister()
    expect(appels[0]?.url).toBe('https://hub.exemple.fr/api/clients/acme/personnes')
  })

  it('invite, change le rôle, retire : méthodes, corps et `par`', async () => {
    const { annuaire, appels } = monter([{ status: 201, corps: { personne: P } }, { status: 200, corps: { personne: P } }, { status: 204 }])
    expect((await annuaire.inviter({ adresse: 'hugo@acme.exemple', nom: 'Hugo Lambert', role: 'decideur', par: 'u-cam' })).ok).toBe(true)
    expect((await annuaire.changerRole('u-1', 'porteur', 'u-cam')).ok).toBe(true)
    expect(await annuaire.retirerAcces('u-1', 'u-cam')).toEqual({ ok: true, valeur: null })
    expect(appels.map((a) => [a.methode, a.url, a.corps])).toEqual([
      ['POST', 'https://hub.exemple/api/clients/acme/personnes', { adresse: 'hugo@acme.exemple', nom: 'Hugo Lambert', role: 'decideur', par: 'u-cam' }],
      ['PATCH', 'https://hub.exemple/api/clients/acme/personnes/u-1', { role: 'porteur', par: 'u-cam' }],
      ['DELETE', 'https://hub.exemple/api/clients/acme/personnes/u-1?par=u-cam', undefined],
    ])
  })

  it.each(['domaine_non_autorise', 'dernier_architecte', 'propre_role', 'deja_present', 'personne_inconnue'])('traduit le refus %s en erreur métier', async (code) => {
    const { annuaire } = monter([{ status: 409, corps: { erreur: code, message: 'x' } }])
    expect(await annuaire.changerRole('u-1', 'lecteur', 'u-cam')).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: code } })
  })

  it.each([
    ['jeton refusé', { status: 401, corps: { erreur: 'jeton_invalide' } }],
    ['client interdit', { status: 403, corps: { erreur: 'client_interdit' } }],
    ['par requis', { status: 400, corps: { erreur: 'par_requis' } }],
    ['annuaire du CIAM en panne', { status: 502, corps: { erreur: 'annuaire_indisponible' } }],
    ['corps illisible', { status: 502, brut: '<html>' }],
    ['réponse invalide', { status: 200, corps: { personnes: [{ id: 'u', nom: 'X' }] } }],
    ['rôle inconnu', { status: 200, corps: { personnes: [{ ...P, role: 'root' }] } }],
    ['champ de type inattendu', { status: 200, corps: { personnes: 'non' } }],
  ])('%s : annuaire indisponible', async (_nom, reponse) => {
    const { annuaire } = monter([reponse])
    expect(await annuaire.lister()).toEqual({ ok: false, erreur: { code: 'annuaire_indisponible' } })
  })

  it('panne réseau ou délai dépassé : indisponible ; le jeton n\'est dans aucune ligne de journal', async () => {
    const f: FetchHub = async () => {
      throw Object.assign(new Error(`connexion refusée avec Bearer ${JETON}`), { name: 'TypeError' })
    }
    const lignes: string[] = []
    const annuaire = creerAnnuaireHub({ url: 'https://hub.exemple', jeton: JETON, client: 'acme', domaines: [], fetch: f, journaliser: (e, c) => lignes.push(JSON.stringify({ e, c })) })
    expect(await annuaire.lister()).toEqual({ ok: false, erreur: { code: 'annuaire_indisponible' } })
    expect(lignes.length).toBe(1)
    expect(lignes.join()).not.toContain(JETON)
    const r = monter([{ status: 401, corps: { erreur: 'jeton_invalide' } }])
    await r.annuaire.lister()
    expect(r.lignes.join()).not.toContain(JETON)
  })

  it('refuse une URL http hors localhost, des identifiants dans l\'URL, un jeton ou un client invalide', () => {
    expect(urlHubValide('https://hub.exemple')).toBe(true)
    expect(urlHubValide('http://localhost:8080')).toBe(true)
    expect(urlHubValide('http://hub.exemple')).toBe(false)
    expect(urlHubValide('https://u:p@hub.exemple')).toBe(false)
    expect(urlHubValide('https://hub.exemple/?x=1')).toBe(false)
    const base = { jeton: JETON, client: 'acme', domaines: [] }
    expect(() => creerAnnuaireHub({ ...base, url: 'http://hub.exemple' })).toThrow(/URL du hub/)
    expect(() => creerAnnuaireHub({ ...base, url: 'https://hub.exemple', jeton: 'court' })).toThrow(/jeton/)
    expect(() => creerAnnuaireHub({ ...base, url: 'https://hub.exemple', client: '../x' })).toThrow(/client/)
  })

  it('l\'identifiant de la personne est encodé dans le chemin', async () => {
    const { annuaire, appels } = monter([{ status: 404, corps: { erreur: 'personne_inconnue' } }])
    await annuaire.retirerAcces('a/../b', 'u')
    expect(appels[0]?.url).toContain('/personnes/a%2F..%2Fb?par=u')
  })

  it('expose les domaines de la configuration (lecture seule) et est actif', () => {
    const { annuaire } = monter([])
    expect(annuaire.actif).toBe(true)
    expect(annuaire.domainesAutorises()).toEqual(['acme.exemple'])
  })
})

describe('choix de l\'annuaire par la configuration', () => {
  const cfg = (v: Record<string, string>) => new ConfigurationMemoire(v)
  it('aucun par défaut : inactif, sans domaine', async () => {
    const a = await creerAnnuairePersonnes(cfg({}))
    expect(a.actif).toBe(false)
  })
  it('hub : exige URL et jeton, lit les domaines et le code client', async () => {
    await expect(creerAnnuairePersonnes(cfg({ CADRE_ANNUAIRE: 'hub' }))).rejects.toThrow(/CADRE_HUB_URL/)
    await expect(creerAnnuairePersonnes(cfg({ CADRE_ANNUAIRE: 'hub', CADRE_HUB_URL: 'https://hub.exemple' }))).rejects.toThrow(/CADRE_HUB_JETON/)
    await expect(creerAnnuairePersonnes(cfg({ CADRE_ANNUAIRE: 'hub', CADRE_HUB_URL: 'http://hub.exemple', CADRE_HUB_JETON: JETON }))).rejects.toThrow(/https/)
    const a = await creerAnnuairePersonnes(cfg({ CADRE_ANNUAIRE: 'hub', CADRE_HUB_URL: 'https://hub.exemple', CADRE_HUB_JETON: JETON, CADRE_RENDU_CLIENT: 'acme', CADRE_DOMAINES_AUTORISES: 'Acme.exemple, it.acme.exemple' }))
    expect(a.actif).toBe(true)
    expect(a.domainesAutorises()).toEqual(['acme.exemple', 'it.acme.exemple'])
  })
  it('valeur inconnue : le démarrage échoue, sans valeur dans le message', async () => {
    await expect(creerAnnuairePersonnes(cfg({ CADRE_ANNUAIRE: 'ldap' }))).rejects.toThrow(/aucun ou hub/)
    await expect(lireDomainesAutorises(cfg({ CADRE_DOMAINES_AUTORISES: 'pas un domaine' }))).rejects.toThrow(/CADRE_DOMAINES_AUTORISES/)
    expect(await lireDomainesAutorises(cfg({}))).toEqual([])
  })
})

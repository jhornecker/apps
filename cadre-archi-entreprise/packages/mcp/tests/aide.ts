import { depotLotsMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, type Utilisateur } from '@cadre/application'
import { creerVerificateurJetons } from '@cadre/adaptateur-identite'
import { Objet, type Extension } from '@cadre/domaine'
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type CryptoKey, type JWK } from 'jose'
import { fabriqueCasLots, fabriqueRegistre } from '../src/composition.ts'
import { creerServeurMcp, type OptionsServeurMcp } from '../src/serveur.ts'

const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }

/** Objets fictifs valides. */
export const objets = {
  initiative: (surcharge: object = {}) => Objet.parse({ ...communs, id: 'INI-001', type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'Portail distributeur', ...surcharge }),
  adr: (surcharge: object = {}) => Objet.parse({ ...communs, id: 'ADR-001', type: 'decision', typeDecision: 'adr', statut: 'brouillon', decideur: 'DSI', titre: 'Choix du SaaS', ...surcharge }),
  regle: (surcharge: object = {}) =>
    Objet.parse({
      ...communs, id: 'REG-SAAS-02', type: 'regle', statut: 'active', famille: 'saas', niveau: 'standard_technique',
      force: 'obligatoire', verification: 'entretien', critere: 'Clause de réversibilité', origine: 'architecte', titre: 'Réversibilité SaaS', ...surcharge,
    }),
  gap: (surcharge: object = {}) => Objet.parse({ ...communs, id: 'G-03', type: 'gap', statut: 'ouvert', priorite: 'haute', etatActuel: 'a', etatCible: 'b', titre: 'Souscription manuelle', ...surcharge }),
}

export const EMETTEUR = 'https://idp.exemple.test/realms/cadre'
export const AUDIENCE_MCP = 'cadre-mcp'
export const AUDIENCE_API = 'cadre-api'
export const URL_MCP = 'https://cadre.exemple.test/mcp'
const GROUPES = { architecte: ['g-arch'], decideur: ['g-dec'], porteur: ['g-por'], lecteur: ['g-lec'], responsable_production: ['g-prod'] }

/** Adaptateurs en mémoire derrière le vrai gestionnaire, et vrais jetons signés (clé locale, jamais d'IdP réel). */
export const demarrer = async (surcharge: Partial<OptionsServeurMcp> = {}, extensions?: readonly Extension[], ecriture = false) => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  const journalAcces = new JournalAccesMemoire()
  const lignes: Record<string, string | number | boolean>[] = []
  const lots = depotLotsMemoire()
  const paire = await generateKeyPair('RS256')
  const autre: CryptoKey = (await generateKeyPair('RS256')).privateKey
  const jwk: JWK = { ...(await exportJWK(paire.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }
  const authentifier = creerVerificateurJetons(
    { emetteur: EMETTEUR, audience: AUDIENCE_MCP, claimGroupes: 'groups', groupes: GROUPES },
    { cles: createLocalJWKSet({ keys: [jwk] }) },
  )
  const serveur = await creerServeurMcp({
    authentifier,
    fabriqueRegistre: fabriqueRegistre({ depot, index, horloge, journal: journalAcces, extensions }),
    url: URL_MCP,
    emetteur: EMETTEUR,
    scopes: ['cadre.lecture'],
    debit: { max: 1000, fenetreMs: 60_000 },
    journaliser: (l) => lignes.push(l),
    ...(ecriture ? { ecriture: { cas: fabriqueCasLots({ depot, index, horloge, journal: journalAcces, lots, extensions }), lienBase: 'https://cadre.exemple.test', scope: 'cadre.ecriture' } } : {}),
    ...surcharge,
  })
  const poser = async (...liste: Objet[]): Promise<void> => {
    for (const o of liste) {
      await depot.ecrire(o, 'a.durand')
      await index.indexer(o)
    }
  }
  const jeton = (groupes: readonly string[], o: { aud?: string; iss?: string; exp?: string | number; cle?: CryptoKey; sub?: string; scope?: string } = {}): Promise<string> =>
    new SignJWT({ groups: [...groupes], ...(o.scope === undefined ? {} : { scope: o.scope }) })
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuedAt()
      .setExpirationTime(o.exp ?? '5m')
      .setIssuer(o.iss ?? EMETTEUR)
      .setAudience(o.aud ?? AUDIENCE_MCP)
      .setSubject(o.sub ?? 'u-1')
      .sign(o.cle ?? paire.privateKey)

  const rpc = async (corps: unknown, entetes: Record<string, string> = {}) =>
    serveur.inject({ method: 'POST', url: '/mcp', headers: { 'content-type': 'application/json', ...entetes }, payload: typeof corps === 'string' ? corps : JSON.stringify(corps) })
  /** Appel avec un jeton valide du rôle donné (lecteur par défaut). */
  const avec = async (corps: unknown, groupes: readonly string[] = ['g-lec'], sub = 'u-1', scope?: string) => rpc(corps, { authorization: `Bearer ${await jeton(groupes, { sub, ...(scope === undefined ? {} : { scope }) })}` })
  const appel = (id: number, nom: string, args: unknown = {}) => ({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: nom, arguments: args } })
  const liste = (id = 1) => ({ jsonrpc: '2.0', id, method: 'tools/list' })
  return { serveur, lots, depot, index, journalAcces, lignes, poser, jeton, rpc, avec, appel, liste, autre }
}

export type Utilisateurs = Record<string, Utilisateur>

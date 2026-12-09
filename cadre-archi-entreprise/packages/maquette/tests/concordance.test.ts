import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Objet } from '@cadre/domaine'
import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
// Ce test est le seul à connaître à la fois le faux serveur et le vrai : il joue le même scénario sur les deux (garde-fou du cycle maquette).
// Il importe les sources par chemin relatif : la règle depcruise `maquette-isolee` interdit seulement à un paquet de production d'importer la maquette.
import { creerServeur } from '../../api/src/index.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
  RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur,
} from '../../application/src/index.ts'
import { ParametragePortefeuillesFichiers } from '../../adaptateurs/fichiers/src/index.ts'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '../../adaptateurs/xlsx/src/index.ts'
import { LecteurDocumentsFichiers } from '../../adaptateurs/documents/src/index.ts'
import { INSTANCES, ORIGINES, PORTEFEUILLES_INITIAUX } from '../src/donnees.ts'
import { creerFauxServeur } from '../src/serveur.ts'

type Reponse = { statut: number; corps: unknown }
type Joueur = (methode: 'GET' | 'POST', chemin: string, corps?: unknown) => Promise<Reponse>

/** Le jeu fictif de la maquette, écrit tel quel dans le `portefeuilles.yaml` du vrai serveur. */
const yamlDuJeu = (): string => {
  const ligne = (p: (typeof PORTEFEUILLES_INITIAUX)[number]) =>
    [`  - code: ${p.code}`, `    libelle: ${p.libelle}`, ...(p.proprietaire === null ? [] : [`    proprietaire: ${p.proprietaire}`]), ...(p.instance === null ? [] : [`    instance: ${p.instance}`]), ...(p.plafondP1 === null ? [] : [`    plafond_p1: ${p.plafondP1}`])].join('\n')
  return `origines: [${ORIGINES.join(', ')}]\nunite_planification: trimestre\nhorizon_mois: 24\nportefeuilles:\n${PORTEFEUILLES_INITIAUX.map(ligne).join('\n')}\n`
}

const fauxServeur = (s = creerFauxServeur()): Joueur => {
  return async (methode, chemin, corps) => {
    try {
      return { statut: 200, corps: await s.fetcher(`/api${chemin}`, { method: methode, ...(corps === undefined ? {} : { body: corps }) }) }
    } catch (e) {
      const { statusCode, data } = e as { statusCode: number; data: unknown }
      return { statut: statusCode, corps: data }
    }
  }
}

const racines: string[] = []
const vraiServeur = async (): Promise<Joueur> => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-concordance-'))
  racines.push(racine)
  await mkdir(join(racine, 'parametrage'), { recursive: true })
  await writeFile(join(racine, 'parametrage', 'portefeuilles.yaml'), yamlDuJeu(), 'utf8')
  const portefeuilles = new ParametragePortefeuillesFichiers(racine)
  const horloge = new HorlogeFixe()
  const index = new IndexMemoire()
  for (const [id, titre] of Object.entries(INSTANCES)) {
    await index.indexer(Objet.parse({ id, type: 'instance', statut: 'planifiee', typeInstance: 'comite_portefeuille', organe: null, date: '2027-01-12', dureeMin: 60, titre, tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }))
  }
  const architecte: Utilisateur = { id: 'a.durand', roles: ['architecte'] }
  const serveur = await creerServeur({
    authentifier: async () => architecte,
    application: {
      depot: new DepotObjetsMemoire(horloge), index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles, ecrivainPortefeuilles: portefeuilles,
    },
  })
  return async (methode, chemin, corps) => {
    const r = await serveur.inject({ method: methode, url: chemin, headers: { authorization: 'Bearer arch' }, ...(corps === undefined ? {} : { payload: corps as object }) })
    return { statut: r.statusCode, corps: r.json() }
  }
}

afterEach(async () => {
  await Promise.all(racines.map((r) => rm(r, { recursive: true, force: true })))
  racines.length = 0
})

/** Le même scénario, joué sur chaque serveur : lire, créer, créer un doublon, modifier, modifier un code inconnu, relire. */
const scenario = async (jouer: Joueur): Promise<Record<string, Reponse>> => {
  const cmd = (nom: string, corps: unknown) => jouer('POST', `/commandes/${nom}`, corps)
  const essai = { code: 'essai', libelle: 'Essai', proprietaire: 'Responsable fictif', instance: 'INS-01', plafondP1: 2 }
  const reponses: Record<string, Reponse> = {}
  reponses['lire'] = await jouer('GET', '/portefeuilles')
  reponses['creer'] = await cmd('creerPortefeuille', essai)
  reponses['creer_doublon'] = await cmd('creerPortefeuille', essai)
  reponses['creer_code_invalide'] = await cmd('creerPortefeuille', { ...essai, code: 'Pas Bon' })
  reponses['modifier'] = await cmd('modifierPortefeuille', { code: 'data', libelle: 'Données', proprietaire: null, instance: 'INS-02', plafondP1: 7 })
  reponses['modifier_inconnu'] = await cmd('modifierPortefeuille', { ...essai, code: 'inconnu' })
  reponses['modifier_plafond_negatif'] = await cmd('modifierPortefeuille', { ...essai, plafondP1: -1 })
  reponses['relire'] = await jouer('GET', '/portefeuilles')
  return reponses
}

describe('concordance du faux serveur de la maquette et du vrai serveur', () => {
  it('même statut, même code d\'erreur, même corps pour le scénario des portefeuilles', async () => {
    const faux = await scenario(fauxServeur())
    const vrai = await scenario(await vraiServeur())
    expect(Object.keys(faux)).toEqual(Object.keys(vrai))
    for (const etape of Object.keys(vrai)) expect(faux[etape], etape).toEqual(vrai[etape])
    // Garde-fou du garde-fou : le scénario joue bien les cas voulus sur le vrai serveur.
    expect(vrai['creer']?.statut).toBe(200)
    expect(vrai['creer_doublon']).toMatchObject({ statut: 400, corps: { erreur: { code: 'validation', chemin: 'code', detail: 'code_en_double' } } })
    expect(vrai['modifier_inconnu']).toMatchObject({ statut: 404, corps: { erreur: { code: 'objet_introuvable' } } })
    expect((vrai['relire']?.corps as { portefeuilles: unknown[] }).portefeuilles).toHaveLength(PORTEFEUILLES_INITIAUX.length + 1)
  })
})

/** Routes de socle : non rejouées dans le scénario, leur réponse simulée est validée contre la forme du vrai serveur (ou, pour le BFF, son contrat). */
type Socle = { methode: 'GET' | 'POST'; chemin: string; schema: (vrai: unknown) => z.ZodType }
/** Forme d'une réponse du vrai serveur : tout ce que la maquette renvoie doit exister chez lui, avec le même type ; les listes simulées vides sont admises. */
const formeDe = (vrai: unknown): z.ZodType => {
  if (Array.isArray(vrai)) return z.array(vrai.length > 0 ? formeDe(vrai[0]) : z.unknown())
  if (vrai !== null && typeof vrai === 'object') return z.object(Object.fromEntries(Object.entries(vrai).map(([k, v]) => [k, formeDe(v)]))).partial().strict()
  return vrai === null ? z.null() : z.custom((x) => typeof x === typeof vrai)
}
const ROUTES_SOCLE: Socle[] = [
  { methode: 'GET', chemin: '/api/moi', schema: formeDe },
  { methode: 'GET', chemin: '/api/extensions', schema: formeDe },
  { methode: 'GET', chemin: '/api/chat/etat', schema: formeDe },
  // BFF du front : le vrai serveur de l'API ne les porte pas ; leur contrat est celui que lit le front (`utils/session.ts`, `useSession`).
  { methode: 'GET', chemin: '/auth/session', schema: () => z.object({ connecte: z.boolean(), csrf: z.string(), utilisateur: z.object({ nom: z.string() }) }).strict() },
  { methode: 'POST', chemin: '/auth/deconnexion', schema: () => z.object({ redirection: z.string() }).strict() },
]
const ROUTES_REJOUEES = new Set(['GET /api/portefeuilles', 'POST /api/commandes/creerPortefeuille', 'POST /api/commandes/modifierPortefeuille'])

/** Routes du faux serveur sans couverture : ni rejouées dans le scénario, ni validées comme socle. */
const nonCouvertes = (routes: string[]): string[] =>
  routes.filter((r) => !ROUTES_REJOUEES.has(r) && !ROUTES_SOCLE.some((s) => `${s.methode} ${s.chemin}` === r))

describe('couverture des routes du faux serveur', () => {
  it('chaque route simulée est rejouée dans le scénario ou validée contre le vrai serveur', () => {
    expect(nonCouvertes(creerFauxServeur().routes)).toEqual([])
  })

  it('une route ajoutée au faux serveur sans couverture est détectée', () => {
    expect(nonCouvertes([...creerFauxServeur().routes, 'GET /api/nouvelle'])).toEqual(['GET /api/nouvelle'])
  })

  it('les routes de scénario sont bien celles que le scénario joue', async () => {
    const vu = new Set<string>()
    const s = creerFauxServeur()
    const base = s.fetcher
    const espion = { ...s, fetcher: (async (url: string, o?: { method?: string }) => { vu.add(`${(o?.method ?? 'GET').toUpperCase()} ${url.split('?')[0]}`); return base(url, o as never) }) as typeof base }
    await scenario(fauxServeur(espion))
    expect([...vu].sort()).toEqual([...ROUTES_REJOUEES].sort())
  })

  it.each(ROUTES_SOCLE.map((r) => [`${r.methode} ${r.chemin}`, r] as const))('socle %s : réponse simulée conforme', async (_nom, r) => {
    const s = creerFauxServeur()
    const simulee = await s.fetcher(r.chemin, { method: r.methode })
    const vraie = r.chemin.startsWith('/api/') ? (await (await vraiServeur())(r.methode, r.chemin.slice(4))).corps : null
    const verdict = r.schema(vraie).safeParse(simulee)
    expect(verdict.success, JSON.stringify(verdict.error?.issues)).toBe(true)
  })
})

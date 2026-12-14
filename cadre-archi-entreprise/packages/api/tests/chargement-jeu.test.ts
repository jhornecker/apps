import { enRequete } from './requete-commande.ts'
import { construireManifeste, Objet, type Manifeste } from '@cadre/domaine'
import {
  DepotObjetsMemoire, ExportReferentielMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalChargementMemoire, JournalExportMemoire, LecteurArchiveMemoire, NotificationMemoire,
  JournalEnvoisMemoire, ParametrageNotificationsMemoire, RemplacementReferentielMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { createHash } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  decideur: { id: 'd.dsi', roles: ['decideur'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })

const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const initiative = (id: string) => Objet.parse({ ...communs, id, type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'Initiative fictive' })
const octets = (t: string): Uint8Array => new TextEncoder().encode(t)

/** Jeu fictif sous une racine : deux initiatives et un manifeste concordant (le JSON est du YAML valide). */
const jeuFictif = (): { chemin: string; contenu: Uint8Array }[] => {
  const fichiers = ['INI-101', 'INI-102'].map((id) => ({ chemin: `initiatives/${id}.md`, contenu: octets(JSON.stringify(initiative(id))) }))
  const manifeste: Manifeste = construireManifeste({
    genereLe: '2026-12-01T09:00:00.000Z', generePar: 'ana.b', ignores: 0,
    fichiers: fichiers.map((f) => ({ chemin: f.chemin, taille: f.contenu.length, sha256: createHash('sha256').update(f.contenu).digest('hex') })),
  })
  return [...fichiers, { chemin: 'manifeste.yaml', contenu: octets(JSON.stringify(manifeste)) }].map((f) => ({ ...f, chemin: `cadre-export-2026-12-01/${f.chemin}` }))
}
const lecteurJson = {
  objet: (texte: string): Objet | undefined => {
    try {
      const lu = Objet.safeParse(JSON.parse(texte))
      return lu.success ? lu.data : undefined
    } catch {
      return undefined
    }
  },
  manifeste: (texte: string): unknown => {
    try {
      return JSON.parse(texte)
    } catch {
      return null
    }
  },
}

let serveur: FastifyInstance
let depot: DepotObjetsMemoire
let lecteurArchive: LecteurArchiveMemoire
let remplacement: RemplacementReferentielMemoire
let journalChargement: JournalChargementMemoire

const monter = async (debit?: { max: number; fenetreMs: number }, avecAdaptateurs = true) => {
  const horloge = new HorlogeFixe('2026-12-13T10:00:00.000Z')
  depot = new DepotObjetsMemoire(horloge)
  await depot.ecrire(initiative('INI-001'), 'a.durand')
  lecteurArchive = new LecteurArchiveMemoire()
  lecteurArchive.fichiers = jeuFictif()
  remplacement = new RemplacementReferentielMemoire(depot, lecteurJson)
  journalChargement = new JournalChargementMemoire()
  const exportReferentiel = new ExportReferentielMemoire()
  exportReferentiel.fichiers = [{ chemin: 'initiatives/INI-001.md', contenu: octets('ancien') }]
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    ...(debit === undefined ? {} : { debit }),
    application: {
      depot, index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      exportReferentiel, journalExport: new JournalExportMemoire(), journalChargement,
      ...(avecAdaptateurs ? { lecteurArchive, remplacementReferentiel: remplacement } : {}),
    },
  })
}
beforeEach(async () => monter())

const zip = Buffer.from('PK\u0003\u0004 zip fictif').toString('base64')
const corps = (extra: object = {}) => ({ nom: 'jeu-demo.zip', contenuBase64: zip, ...extra })
const post = (route: 'analyserJeuDonnees' | 'chargerJeuDonnees', payload: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ ...enRequete(route, payload as object), headers: auth(qui) })
const ids = async () => (await depot.lister('initiative')).map((o) => o.id).sort()

describe('chargement d\'un jeu de données (UX-E19, LLD § 8)', () => {
  it('l\'analyse rend l\'aperçu et n\'écrit rien', async () => {
    const r = await post('analyserJeuDonnees', corps())
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ nom: 'jeu-demo.zip', valide: true, totalAvant: 1, totalApres: 2, rejetes: 0 })
    expect(await ids()).toEqual(['INI-001'])
  })

  it('le chargement remplace le référentiel et rend la sauvegarde comme l\'export', async () => {
    const r = await post('chargerJeuDonnees', corps({ sauvegarde: true }))
    expect(r.statusCode).toBe(200)
    const v = r.json() as { charges: number; supprimes: number; sauvegarde?: { nom: string; type: string; contenuBase64: string; taille: number; totalObjets: number } }
    expect(v).toMatchObject({ charges: 2, supprimes: 1 })
    expect(v.sauvegarde).toMatchObject({ type: 'application/zip', totalObjets: 1 })
    expect(Buffer.from(v.sauvegarde?.contenuBase64 ?? '', 'base64').length).toBe(v.sauvegarde?.taille)
    expect(await ids()).toEqual(['INI-101', 'INI-102'])
    expect(JSON.stringify(journalChargement.traces)).not.toMatch(/jeu-demo|INI-/)
  })

  it('le chargement sans sauvegarde n\'en rend pas', async () => {
    const r = await post('chargerJeuDonnees', corps({ sauvegarde: false }))
    expect(r.statusCode).toBe(200)
    expect(r.json()).not.toHaveProperty('sauvegarde')
  })

  it('refuse les autres rôles (403) et le non authentifié (401) sans rien lire', async () => {
    for (const [route, payload] of [['analyserJeuDonnees', corps()], ['chargerJeuDonnees', corps({ sauvegarde: false })]] as const) {
      for (const qui of ['decideur', 'porteur', 'lecteur'] as const) expect((await post(route, payload, qui)).statusCode).toBe(403)
      expect((await serveur.inject({ method: 'POST', url: `/commandes/${route}`, payload })).statusCode).toBe(401)
    }
    expect(lecteurArchive.appels).toBe(0)
    expect(await ids()).toEqual(['INI-001'])
  })

  it('valide le corps : champ en trop, base64 invalide, nom sans .zip, sauvegarde absente (400)', async () => {
    expect((await post('analyserJeuDonnees', corps({ chemin: '../../etc' }))).statusCode).toBe(400)
    expect((await post('analyserJeuDonnees', corps({ contenuBase64: 'pas du base64 !' }))).statusCode).toBe(400)
    expect((await post('analyserJeuDonnees', corps({ contenuBase64: 'QUJD=' }))).statusCode).toBe(400)
    expect((await post('analyserJeuDonnees', corps({ nom: '../jeu.txt' }))).statusCode).toBe(400)
    expect((await post('chargerJeuDonnees', corps())).statusCode).toBe(400)
    expect(lecteurArchive.appels).toBe(0)
  })

  it('un corps de plus de 66 Mio est refusé (413) avant lecture', async () => {
    const r = await post('analyserJeuDonnees', corps({ contenuBase64: 'A'.repeat(67 * 1024 * 1024) }))
    expect(r.statusCode).toBe(413)
    expect(r.json()).toEqual({ erreur: { code: 'chargement_refuse', raison: 'trop_gros' } })
  })

  it('traduit chaque raison de refus en statut HTTP', async () => {
    const attendus = { trop_gros: 413, archive_invalide: 422, archive_dangereuse: 422 } as const
    for (const [raison, statut] of Object.entries(attendus)) {
      lecteurArchive.refus = raison as keyof typeof attendus
      const r = await post('analyserJeuDonnees', corps())
      expect(r.statusCode).toBe(statut)
      expect(r.json()).toMatchObject({ erreur: { code: 'chargement_refuse', raison } })
    }
    lecteurArchive.refus = undefined
    lecteurArchive.fichiers = []
    expect((await post('analyserJeuDonnees', corps())).statusCode).toBe(422)
  })

  it('sans adaptateur (CADRE_CHARGEMENT=inactif) : 503 indisponible', async () => {
    await monter(undefined, false)
    const r = await post('analyserJeuDonnees', corps())
    expect(r.statusCode).toBe(503)
    expect(r.json()).toMatchObject({ erreur: { code: 'chargement_refuse', raison: 'indisponible' } })
  })

  it('limites de débit strictes : 10 analyses, 2 chargements par minute', async () => {
    await monter({ max: 1000, fenetreMs: 60_000 })
    const analyses: number[] = []
    for (let i = 0; i < 11; i++) analyses.push((await post('analyserJeuDonnees', corps())).statusCode)
    expect(analyses.filter((c) => c === 429)).toHaveLength(1)
    const chargements: number[] = []
    for (let i = 0; i < 3; i++) chargements.push((await post('chargerJeuDonnees', corps({ sauvegarde: false }))).statusCode)
    expect(chargements[2]).toBe(429)
  })

  it('pendant un chargement, toute autre route rend 503 referentiel_en_chargement, sauf GET /moi et /sante', async () => {
    let liberer: () => void = () => undefined
    let commence: () => void = () => undefined
    const debut = new Promise<void>((r) => { commence = r })
    remplacement.pendantEchange = () => new Promise<void>((r) => { commence(); liberer = r })
    const chargement = post('chargerJeuDonnees', corps({ sauvegarde: false }))
    await debut
    const autre = await serveur.inject({ method: 'GET', url: '/objets/INI-001', headers: auth('arch') })
    expect(autre.statusCode).toBe(503)
    expect(autre.json()).toEqual({ erreur: { code: 'referentiel_en_chargement' } })
    expect((await post('analyserJeuDonnees', corps())).statusCode).toBe(503)
    expect((await serveur.inject({ method: 'GET', url: '/moi', headers: auth('arch') })).statusCode).toBe(200)
    expect((await serveur.inject({ method: 'GET', url: '/sante' })).statusCode).toBe(200)
    // Non authentifié : le 401 l'emporte (la garde vient après l'authentification).
    expect((await serveur.inject({ method: 'GET', url: '/objets/INI-001' })).statusCode).toBe(401)
    liberer()
    expect((await chargement).statusCode).toBe(200)
    expect((await serveur.inject({ method: 'GET', url: '/objets/INI-101', headers: auth('arch') })).statusCode).toBe(200)
  })
})

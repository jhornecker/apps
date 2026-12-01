import {
  DepotObjetsMemoire, ExportReferentielMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalExportMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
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
let serveur: FastifyInstance
let journalExport: JournalExportMemoire
let exportReferentiel: ExportReferentielMemoire

const monter = async (debit?: { max: number; fenetreMs: number }, avecExport = true) => {
  const horloge = new HorlogeFixe()
  journalExport = new JournalExportMemoire()
  exportReferentiel = new ExportReferentielMemoire()
  exportReferentiel.fichiers = [{ chemin: 'initiatives/INI-001.md', contenu: Uint8Array.from('abc', (c) => c.charCodeAt(0)) }]
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    ...(debit === undefined ? {} : { debit }),
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      ...(avecExport ? { exportReferentiel, journalExport } : {}),
    },
  })
}
beforeEach(async () => monter())

const post = (corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ method: 'POST', url: '/commandes/exporterReferentiel', headers: auth(qui), payload: corps as object })

describe('export complet du référentiel (L4-E06-F01)', () => {
  it('l\'architecte reçoit l\'archive en base64 avec son résumé ; l\'export est journalisé', async () => {
    const r = await post({})
    expect(r.statusCode).toBe(200)
    const v = r.json() as { nom: string; type: string; contenuBase64: string; taille: number; totalObjets: number; fichiers: number }
    expect(v).toMatchObject({ type: 'application/zip', totalObjets: 1, fichiers: 1 })
    expect(v.nom).toMatch(/^cadre-export-\d{4}-\d{2}-\d{2}\.zip$/)
    expect(Buffer.from(v.contenuBase64, 'base64').length).toBe(v.taille)
    expect(journalExport.traces).toMatchObject([{ utilisateur: 'a.durand', octets: v.taille }])
  })
  it('refuse les autres rôles (403) et le non authentifié (401)', async () => {
    for (const qui of ['decideur', 'porteur', 'lecteur'] as const) expect((await post({}, qui)).statusCode).toBe(403)
    expect((await serveur.inject({ method: 'POST', url: '/commandes/exporterReferentiel', payload: {} })).statusCode).toBe(401)
    expect(journalExport.traces).toEqual([])
  })
  it('n\'accepte aucune entrée : un chemin fourni est refusé (400), rien n\'est lu', async () => {
    expect((await post({ chemin: '../../etc/passwd' })).statusCode).toBe(400)
    expect(exportReferentiel.appels).toEqual([])
  })
  it('sans adaptateur d\'export : 503 ; contenu trop volumineux : 413', async () => {
    exportReferentiel.trop = true
    expect((await post({})).statusCode).toBe(413)
    await monter(undefined, false)
    expect((await post({})).statusCode).toBe(503)
  })
  it('limite de débit stricte : au plus 3 exports par minute', async () => {
    await monter({ max: 1000, fenetreMs: 60_000 })
    const codes: number[] = []
    for (let i = 0; i < 5; i++) codes.push((await post({})).statusCode)
    expect(codes).toEqual([200, 200, 200, 429, 429])
  })
})

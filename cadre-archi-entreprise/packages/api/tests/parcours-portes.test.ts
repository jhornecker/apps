import {
  DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type LecteurDocuments, type Utilisateur,
} from '@cadre/application'
import { err, ok } from '@cadre/domaine'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// UX-E35 : routes du parcours des portes (inscrire, replanifier, déposer et télécharger le dossier présenté), droits et en-têtes.

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  decideur: { id: 'd.dsi', roles: ['decideur'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  autre: { id: 'p.autre', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })
let serveur: FastifyInstance

// Le lecteur de pptx réel est testé dans l'adaptateur documents : ici un double qui reconnaît la signature d'un zip.
const lecteurDouble: LecteurDocuments = {
  lire: ({ octets }) => (octets[0] === 0x50 ? ok({ format: 'pptx', passages: [{ repere: 'diapositive 1', texte: 'Scénarios' }] }) : err({ code: 'import_refuse', raison: 'format' })),
}
const PPTX = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x66, 0x69, 0x63, 0x74, 0x69, 0x66])

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: lecteurDouble, gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      cliches: new DepotDocumentsFigesMemoire(),
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 5, enveloppeSquads: 3 }], origines: ['metier'] }),
    },
  })
})

type Qui = keyof typeof UTILISATEURS
const post = (url: string, corps: unknown, qui: Qui = 'arch') => serveur.inject({ method: 'POST', url, headers: auth(qui), payload: corps as object })
const get = (url: string, qui: Qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

/** Une initiative portée par `p.martin`, deux séances de comité, une porte A dont la décision est en brouillon (sans séance). */
const preparer = async () => {
  await post('/initiatives', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', porteur: 'p.martin' })
  const s1 = (await post('/reviews', { typeInstance: 'comite_investissement', date: '2027-01-26', dureeMin: 60 })).json().id as string
  const s2 = (await post('/reviews', { typeInstance: 'comite_investissement', date: '2027-03-02', dureeMin: 60 })).json().id as string
  await post('/initiatives/INI-001/reviews', { type: 'a' })
  const d = await post('/initiatives/INI-001/reviews/INI-001-E1/propose-decision', { issue: 'go' })
  expect(d.statusCode).toBe(200)
  return { s1, s2, decision: d.json().id as string }
}

describe('inscrire et replanifier : routes (UX-E35 § 4.1 et 4.2)', () => {
  it('inscrit une décision, puis la replanifie ; la séance de la revue suit ; le lecteur est refusé', async () => {
    const { s1, s2, decision } = await preparer()
    expect((await post(`/reviews/${s1}/register-decision`, { decision, dureeMin: 20 }, 'lecteur')).statusCode).toBe(403)
    expect((await post(`/reviews/${s1}/register-decision`, { decision, dureeMin: 20 }, 'porteur')).statusCode).toBe(403)
    const inscrite = await post(`/reviews/${s1}/register-decision`, { decision, dureeMin: 20 })
    expect(inscrite.statusCode).toBe(200)
    expect((await post(`/reviews/${s1}/register-decision`, { decision })).json()).toMatchObject({ erreur: { code: 'validation', detail: 'deja_inscrite' } })
    expect((await get(`/instances/${s1}/seance`)).json()).toMatchObject({ statut: 'planifiee', points: [{ decision, categorie: 'porte_a', dureeMin: 20, ordre: 1 }] })
    const replanifiee = await post(`/decisions/${decision}/reschedule`, { de: s1, vers: s2 })
    expect(replanifiee.statusCode).toBe(200)
    expect((await get(`/instances/${s2}/seance`)).json()).toMatchObject({ points: [{ decision, dureeMin: 20 }] })
    expect((await get('/initiatives/INI-001/reviews')).json().revues[0].seance.id).toBe(s2)
    expect((await post(`/decisions/${decision}/reschedule`, { de: s1, vers: s2 })).json()).toMatchObject({ erreur: { detail: 'point_introuvable' } })
    expect((await post(`/decisions/${decision}/reschedule`, { de: s2, vers: 'pas-un-id' })).statusCode).toBe(400)
  })
})

describe('dossier présenté : dépôt et téléchargement (UX-E35 § 4.4 et 4.6)', () => {
  it('dépose un pptx (porteur de l\'initiative), le télécharge en attachment, y compris après la clôture', async () => {
    const { s1, decision } = await preparer()
    await post(`/reviews/${s1}/register-decision`, { decision })
    const corps = { decision, nom: 'Dossier "choix".pptx', contenuBase64: PPTX.toString('base64') }
    expect((await post('/commandes/deposerDossierPresente', corps, 'lecteur')).statusCode).toBe(403)
    expect((await post('/commandes/deposerDossierPresente', corps, 'autre')).statusCode).toBe(403)
    const depose = await post('/commandes/deposerDossierPresente', corps, 'porteur')
    expect(depose.statusCode).toBe(200)
    expect(depose.json()).toMatchObject({ piece: { nom: 'Dossier "choix".pptx' }, document: { nature: 'fichier', par: 'p.martin' }, passages: 1 })
    expect((await post('/commandes/deposerDossierPresente', { ...corps, contenuBase64: Buffer.from('MZ pas un pptx').toString('base64') }, 'porteur')).statusCode).toBe(400)

    expect((await get(`/decisions/${decision}/geste`, 'lecteur')).json()).toMatchObject({ proposer: { permis: false, raison: 'role' }, document: { nature: 'fichier', nom: 'Dossier "choix".pptx' } })
    const fichier = await get(`/decisions/${decision}/presented-file`, 'lecteur')
    expect(fichier.statusCode).toBe(200)
    expect(fichier.headers['content-disposition']).toBe('attachment; filename="Dossier _choix_.pptx"')
    expect(fichier.headers['content-type']).toBe('application/vnd.openxmlformats-officedocument.presentationml.presentation')
    expect(fichier.rawPayload.equals(PPTX)).toBe(true)

    expect((await post(`/decisions/adr/${decision}/submit`, {})).statusCode).toBe(200)
    expect((await post(`/decisions/committee/${decision}/render`, { optionRetenue: 'O1', choix: 'valide' }, 'decideur')).statusCode).toBe(200)
    expect((await get(`/decisions/${decision}/presented-file`, 'lecteur')).rawPayload.equals(PPTX)).toBe(true)
    expect((await get('/initiatives/INI-001/reviews', 'lecteur')).json().revues[0].gestes.telechargerDossier).toEqual({ permis: true, raison: null, decision })
    expect((await post('/commandes/deposerDossierPresente', corps, 'arch')).json()).toMatchObject({ erreur: { code: 'decision_figee' } })
  })

  it('sans dossier : 404 ; identifiant mal formé : 400', async () => {
    const { decision } = await preparer()
    expect((await get(`/decisions/${decision}/presented-file`)).statusCode).toBe(404)
    expect((await get('/decisions/pas-un-id/presented-file')).statusCode).toBe(400)
  })
})

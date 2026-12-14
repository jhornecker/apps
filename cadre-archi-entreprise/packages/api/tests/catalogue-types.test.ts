import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, type Utilisateur,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// UX-E18-F09 : `decrire_type` est une lecture de l'API, ouverte à tout rôle reconnu.
const UTILISATEURS: Record<string, Utilisateur> = { lecteur: { id: 'l.petit', roles: ['lecteur'] } }
let serveur: FastifyInstance

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    },
  })
})

const lire = (type: string, jeton?: string) =>
  serveur.inject({ method: 'GET', url: `/catalogue/types/${type}`, ...(jeton === undefined ? {} : { headers: { authorization: `Bearer ${jeton}` } }) })

describe('GET /catalogue/types/:type', () => {
  it("décrit les champs d'un type, sans donnée d'objet", async () => {
    const r = await lire('initiative', 'lecteur')
    expect(r.statusCode).toBe(200)
    const d = r.json<{ type: string; modifiable: { nom: string }[] }>()
    expect(d.type).toBe('initiative')
    expect(d.modifiable.length).toBeGreaterThan(0)
  })
  it('refuse un type hors saisie', async () => {
    const r = await lire('inconnu', 'lecteur')
    expect(r.statusCode).toBe(400)
  })
  it('exige une authentification', async () => {
    expect((await lire('initiative')).statusCode).toBe(401)
  })
})

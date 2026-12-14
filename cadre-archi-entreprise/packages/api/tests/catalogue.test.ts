import {
  DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, PERMISSIONS,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeAll, describe, expect, it } from 'vitest'
import { catalogueDe, ROUTES_SANS_ACTION, routesDeclareesDe, routesFastifyDe } from '../src/catalogue.ts'
import { creerServeur } from '../src/index.ts'

// UX-E18-F02 : le catalogue d'API décrit chaque route, et seulement les routes qui existent.
let serveur: FastifyInstance
beforeAll(async () => {
  const horloge = new HorlogeFixe()
  serveur = await creerServeur({
    authentifier: async () => undefined,
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      cliches: new DepotDocumentsFigesMemoire(),
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 5, enveloppeSquads: 3 }], origines: ['metier'] }),
    },
  })
})

const cle = (e: { methode: string; chemin: string }) => `${e.methode} ${e.chemin}`

describe('catalogue d\'API', () => {
  it('toute route Fastify a une entrée au catalogue, et l\'inverse', () => {
    const catalogue = [...routesDeclareesDe(serveur)].sort()
    const fastify = [...routesFastifyDe(serveur)].sort()
    expect(catalogue.filter((c) => !fastify.includes(c))).toEqual([])
    expect(fastify.filter((f) => !catalogue.includes(f))).toEqual([])
    expect(new Set(catalogue).size).toBe(catalogue.length)
  })

  it('toute entrée a une action de PERMISSIONS, sauf les trois routes nommées', () => {
    const sans = catalogueDe(serveur).filter((e) => e.action === null).map(cle).sort()
    const connues = catalogueDe(serveur).filter((e) => e.action !== null && !(e.action in PERMISSIONS))
    expect(connues).toEqual([])
    expect(sans).toEqual([...ROUTES_SANS_ACTION].sort())
  })

  it('décrit l\'ensemble de l\'API (plus de 300 routes, tous domaines)', () => {
    const c = catalogueDe(serveur)
    expect(c.length).toBeGreaterThan(300)
    expect(new Set(c.map((e) => e.domaine)).size).toBeGreaterThan(15)
  })
  it('les exports en POST sont de nature lecture', () => {
    const exports = catalogueDe(serveur).filter((e) => e.methode === 'POST' && /exporter|telecharger/.test(e.operation + e.chemin))
    expect(exports.length).toBeGreaterThan(10)
    expect(exports.filter((e) => e.nature !== 'lecture').map(cle)).toEqual([])
  })
})

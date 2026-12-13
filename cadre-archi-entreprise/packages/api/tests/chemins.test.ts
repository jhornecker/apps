import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, type Utilisateur,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { catalogueDe, compteursAlias } from '../src/catalogue.ts'
import { CHEMINS, cheminFastify, cheminUrl, parametresDe } from '../src/chemins.ts'
import { creerServeur } from '../src/index.ts'

// UX-E18-F11 : chemins par ressource, alias déprécié sur le même gestionnaire.
const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
let serveur: FastifyInstance
const entetes = (j: string) => ({ authorization: `Bearer ${j}` })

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

describe('outils de chemin', () => {
  it('le deux-points littéral n’est pas un paramètre', () => {
    expect(parametresDe('/lots/:lot::changer-statut')).toEqual(['lot'])
    expect(cheminUrl('/lots/:lot::changer-statut')).toBe('/lots/:lot:changer-statut')
    expect(cheminFastify('/lots/:lot::changer-statut')).toBe('/lots/:lot([^/:]+)::changer-statut')
    expect(parametresDe('/initiatives/:initiative/lots')).toEqual(['initiative'])
  })
})

describe('toute commande migrée', () => {
  const migrees = () => catalogueDe(serveur).filter((e) => e.alias !== undefined)

  it('a une route à son nouveau chemin et une à son alias, et la table est entièrement enregistrée', () => {
    expect(migrees().map((e) => e.operation).sort()).toEqual(Object.keys(CHEMINS).sort())
    for (const e of migrees()) {
      expect(serveur.hasRoute({ method: e.methode, url: cheminFastify(e.chemin) }), e.operation).toBe(true)
      expect(serveur.hasRoute({ method: 'POST', url: e.alias ?? '' }), e.operation).toBe(true)
    }
  })

  it("le nouveau chemin et l'alias répondent de même (statut) à une entrée vide, sans erreur serveur", async () => {
    const ecarts: string[] = []
    for (const e of migrees()) {
      const url = cheminUrl(e.chemin.replaceAll(/(?<!:):([A-Za-z_]+)/g, 'X'))
      const nouveau = await serveur.inject({ method: e.methode, url, headers: entetes('arch'), ...(e.methode === 'DELETE' ? {} : { payload: {} }) })
      const ancien = await serveur.inject({ method: 'POST', url: e.alias ?? '', headers: entetes('arch'), payload: {} })
      if (nouveau.statusCode !== ancien.statusCode || nouveau.statusCode === 500) ecarts.push(`${e.operation} ${e.methode} ${url} : nouveau ${String(nouveau.statusCode)}, ancien ${String(ancien.statusCode)}`)
    }
    expect(ecarts).toEqual([])
  })
})

describe('chemins par ressource des lots', () => {
  const creer = async () => {
    const r = await serveur.inject({ method: 'POST', url: '/commandes/creerInitiative', headers: entetes('arch'), payload: { titre: 'Refonte CRM', categorie: 'evolution' } })
    return r.json<{ id: string }>().id
  }
  const corpsLot = { titre: 'Socle', livrables: null, dureeTrimestres: 1, demarrage: null, equipe: null }

  it("le nouveau chemin et l'ancien donnent la même réponse", async () => {
    const ini = await creer()
    const nouveau = await serveur.inject({ method: 'POST', url: `/initiatives/${ini}/lots`, headers: entetes('arch'), payload: corpsLot })
    const ancien = await serveur.inject({ method: 'POST', url: '/commandes/ajouterLot', headers: entetes('arch'), payload: { ...corpsLot, initiative: ini } })
    expect(nouveau.statusCode).toBe(200)
    expect(ancien.statusCode).toBe(200)
    expect(ancien.headers['deprecation']).toBe('true')
    expect(ancien.headers['link']).toContain('/initiatives/{initiative}/lots')
    expect(nouveau.headers['deprecation']).toBeUndefined()
    expect(Object.keys(nouveau.json<object>())).toEqual(Object.keys(ancien.json<object>()))
    expect(compteursAlias(serveur).get('/commandes/ajouterLot')).toBe(1)
  })

  it('modifie, change le statut puis supprime un lot par son chemin', async () => {
    const ini = await creer()
    const lot = (await serveur.inject({ method: 'POST', url: `/initiatives/${ini}/lots`, headers: entetes('arch'), payload: corpsLot })).json<{ lots: { id: string }[] }>().lots[0]?.id ?? ''
    expect(lot).toMatch(/-L1$/)
    expect((await serveur.inject({ method: 'PATCH', url: `/lots/${lot}`, headers: entetes('arch'), payload: { titre: 'Socle v2' } })).statusCode).toBe(200)
    expect((await serveur.inject({ method: 'POST', url: `/lots/${lot}:changer-statut`, headers: entetes('arch'), payload: { vers: 'en_cours' } })).statusCode).toBeLessThan(500)
    expect((await serveur.inject({ method: 'DELETE', url: `/lots/${lot}`, headers: entetes('arch') })).statusCode).toBe(200)
  })

  it("l'identifiant du chemin l'emporte sur celui du corps, et les droits restent ceux de la commande", async () => {
    const ini = await creer()
    const r = await serveur.inject({ method: 'POST', url: `/initiatives/${ini}/lots`, headers: entetes('lecteur'), payload: { ...corpsLot, initiative: 'INI-999' } })
    expect(r.statusCode).toBe(403)
    const autre = await serveur.inject({ method: 'PATCH', url: '/lots/pas-un-lot', headers: entetes('arch'), payload: {} })
    expect(autre.statusCode).toBe(400)
  })

  it('le catalogue porte le nouveau chemin et l’alias, sous le même nom d’opération', () => {
    const e = catalogueDe(serveur).find((x) => x.operation === 'modifierLot')
    expect(e).toMatchObject({ methode: 'PATCH', chemin: '/lots/:lot', alias: '/commandes/modifierLot' })
    for (const nom of Object.keys(CHEMINS)) expect(catalogueDe(serveur).filter((x) => x.operation === nom)).toHaveLength(1)
  })
})

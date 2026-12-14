import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { EcrivainCsv, EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// Lien direct initiative → enjeu, tags et export de la liste, bout en bout sur le vrai serveur (LLD initiative-enjeu-tags § 2.3).
const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] }, porteur: { id: 'p.martin', roles: ['porteur'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
let serveur: FastifyInstance

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      ecrivain: new EcrivainXlsx(), ecrivainCsv: new EcrivainCsv(),
    },
  })
})

const post = (url: string, corps: unknown, qui = 'arch') => serveur.inject({ ...enRequete(url, corps), headers: auth(qui) })
const commande = (usecase: string, corps: unknown, qui = 'arch') => post(`/commandes/${usecase}`, corps, qui)
const get = (url: string, qui = 'lecteur') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

const monter = async () => {
  await commande('creerEnjeu', { titre: 'Stratégie', niveau: 'strategique', horizon: 2028 })
  await commande('creerEnjeu', { titre: 'Opérationnel', strategique: 'ENJ-01' })
  await commande('creerInitiative', { titre: 'Portail', categorie: 'evolution' }, 'porteur')
  await commande('creerInitiative', { titre: 'Refonte', categorie: 'evolution' }, 'arch')
  await commande('modifierObjet', { id: 'INI-001', champs: { tags: ['Impact : finance', 'Data : produit'] } })
  await commande('modifierObjet', { id: 'INI-002', champs: { tags: ['Impact : ops'] } })
}

describe('enjeux servis (API)', () => {
  it('pose un lien direct par gererLien (porteur sur sa propre initiative), le lit, refuse la couverture', async () => {
    await monter()
    expect((await commande('gererLien', { id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' } }, 'porteur')).statusCode).toBe(200)
    expect((await commande('gererLien', { id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-01', couverture: 'totale' } }, 'porteur')).statusCode).toBe(400)
    const r = await get('/enjeux-servis?initiative=INI-001')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ lignes: [{ id: 'ENJ-02', code: 'O1.1', titre: 'Opérationnel', niveau: 'operationnel', statut: 'valide', lien: 'direct' }] })
    expect((await get('/objets?type=initiative&enjeu=ENJ-02')).json().map((l: { id: string }) => l.id)).toEqual(['INI-001'])
    expect((await commande('gererLien', { id: 'INI-002', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' } }, 'porteur')).statusCode).toBe(403)
  })

  it('valide l’entrée : initiative absente ou invalide (400), inconnue (404)', async () => {
    await monter()
    expect((await get('/enjeux-servis')).statusCode).toBe(400)
    expect((await get('/enjeux-servis?initiative=../x')).statusCode).toBe(400)
    expect((await get('/enjeux-servis?initiative=INI-099')).statusCode).toBe(404)
  })
})

describe('tags (API)', () => {
  it('la liste porte les tags ; le parc rend les familles', async () => {
    await monter()
    expect((await get('/objets?type=initiative')).json().map((l: { tags: string[] }) => l.tags)).toEqual([['Impact : finance', 'Data : produit'], ['Impact : ops']])
    expect((await get('/tags/parc?type=initiative')).json()).toEqual({
      familles: [
        { famille: 'Impact', nombre: 2, valeurs: [{ valeur: 'finance', nombre: 1 }, { valeur: 'ops', nombre: 1 }] },
        { famille: 'Data', nombre: 1, valeurs: [{ valeur: 'produit', nombre: 1 }] },
      ],
    })
    expect((await get('/tags/parc?type=application')).statusCode).toBe(400)
    expect((await get('/tags/parc')).statusCode).toBe(400)
  })

  it('transformerTags : architecte seulement, entrée stricte, bilan rendu', async () => {
    await monter()
    const entree = { type: 'initiative', transformation: { type: 'renommer_famille', de: 'impact', vers: 'Impacts' } }
    expect((await commande('transformerTags', entree, 'porteur')).statusCode).toBe(403)
    expect((await commande('transformerTags', entree, 'lecteur')).statusCode).toBe(403)
    expect((await commande('transformerTags', { ...entree, en_trop: 1 })).statusCode).toBe(400)
    expect((await commande('transformerTags', { ...entree, type: 'application' })).statusCode).toBe(400)
    expect((await commande('transformerTags', { type: 'initiative', transformation: { type: 'renommer_famille', de: 'a', vers: 'v'.repeat(41) } })).statusCode).toBe(400)
    const r = await commande('transformerTags', entree)
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ modifies: 2 })
    expect((await get('/tags/parc?type=initiative')).json().familles.map((f: { famille: string }) => f.famille)).toEqual(['Impacts', 'Data'])
  })

  it('modifierObjet refuse un tag de plus de 80 caractères (400)', async () => {
    await monter()
    expect((await commande('modifierObjet', { id: 'INI-001', champs: { tags: ['x'.repeat(81)] } })).statusCode).toBe(400)
  })
})

describe('export de la liste (API)', () => {
  const corps = { type: 'initiative', format: 'xlsx', colonnes: ['id', 'titre', 'enjeux_servis', 'tag:Impact'] }

  it('xlsx : un classeur valide en base64, les lignes filtrées par le serveur', async () => {
    await monter()
    await commande('gererLien', { id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' } })
    const r = await post('/exports/liste', { ...corps, tags: [{ famille: 'Impact', valeurs: ['finance'] }] }, 'lecteur')
    expect(r.statusCode).toBe(200)
    const sortie = r.json()
    expect(sortie).toMatchObject({ nom: 'initiatives-2026-11-29.xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', lignes: 1 })
    const classeur = new LecteurXlsx().lire(new Uint8Array(Buffer.from(sortie.contenuBase64, 'base64')))
    expect(classeur.ok && classeur.valeur.feuilles).toMatchObject([{ nom: 'initiatives', lignes: [['Identifiant', 'Titre', 'Enjeux servis', 'Impact'], ['INI-001', 'Portail', 'O1.1', 'finance']] }])
  })

  it('csv : UTF-8 avec BOM, séparateur « ; »', async () => {
    await monter()
    const r = await post('/exports/liste', { ...corps, format: 'csv', colonnes: ['id', 'tag:Impact'] }, 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ nom: 'initiatives-2026-11-29.csv', type: 'text/csv; charset=utf-8', lignes: 2 })
    const octets = Buffer.from(r.json().contenuBase64, 'base64')
    expect([...octets.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(octets.subarray(3).toString('utf8')).toBe('Identifiant;Impact\r\nINI-001;finance\r\nINI-002;ops\r\n')
  })

  it('refuse l’entrée hors schéma (400) : colonne inconnue, type, champ en plus, liste vide ; sans jeton (401)', async () => {
    await monter()
    for (const intrus of [{ colonnes: ['id', 'corps'] }, { type: 'application' }, { lignes: [] }, { colonnes: [] }, { format: 'pdf' }]) {
      expect((await post('/exports/liste', { ...corps, ...intrus }, 'lecteur')).statusCode, JSON.stringify(intrus)).toBe(400)
    }
    expect((await serveur.inject({ method: 'POST', url: '/exports/liste', payload: corps })).statusCode).toBe(401)
  })
})

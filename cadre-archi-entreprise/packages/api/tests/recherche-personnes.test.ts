import { AnnuairePersonnesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, ParametragePortefeuillesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, NotificationMemoire, ParametrageNotificationsMemoire, JournalEnvoisMemoire, type Utilisateur } from '@cadre/application'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import type { PersonneAnnuaire } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'u-cam', roles: ['architecte'] }, porteur: { id: 'u-por', roles: ['porteur'] }, lecteur: { id: 'u-lec', roles: ['lecteur'] }, sansRole: { id: 'u-sans', roles: [] } }
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const P = (id: string, role: PersonneAnnuaire['role'], nom = id, direction?: string): PersonneAnnuaire => ({ id, nom, adresse: `${id}@acme.exemple`, ...(direction === undefined ? {} : { direction }), role, origine: 'sso', derniereConnexion: null, invitationEnvoyeeLe: null })

const demarrer = async (annuaire = new AnnuairePersonnesMemoire([P('u-cam', 'architecte', 'Camille Durand', 'Architecture'), P('u-ines', 'porteur', 'Inès Roux'), P('u-lea', null, 'Léa Moreau')], ['acme.exemple']), authentifier?: (j: string) => Promise<Utilisateur | undefined>) => {
  const horloge = new HorlogeFixe('2026-12-11T10:00:00.000Z')
  const serveur = await creerServeur({
    authentifier: authentifier ?? (async (j) => UTILISATEURS[j]),
    personnes: { annuaire, nomClient: 'Acme' },
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [], origines: [] }), extensions: ['architecture'],
    },
  })
  const appel = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object, qui = 'arch') => serveur.inject({ method, url, headers: auth(qui), ...(payload === undefined ? {} : { payload }) })
  return { serveur, appel, annuaire }
}

describe('API : recherche d\'une personne à désigner (annuaire partout, famille B)', () => {
  it('rend id, nom et direction pour tout rôle, jamais l\'adresse ni le rôle', async () => {
    const { appel } = await demarrer()
    for (const qui of ['arch', 'porteur', 'lecteur']) {
      const r = await appel('GET', '/personnes/recherche?q=ines', undefined, qui)
      expect(r.statusCode, qui).toBe(200)
      expect(r.json()).toEqual({ personnes: [{ id: 'u-ines', nom: 'Inès Roux', direction: null }], annuaireActif: true })
    }
    const camille = (await appel('GET', '/personnes/recherche?q=camille')).json()
    expect(camille.personnes).toEqual([{ id: 'u-cam', nom: 'Camille Durand', direction: 'Architecture' }])
    expect(JSON.stringify(camille)).not.toMatch(/@|adresse|role/)
  })
  it('refuse sans jeton (401) et sans rôle (403)', async () => {
    const { appel, serveur } = await demarrer()
    expect((await serveur.inject({ method: 'GET', url: '/personnes/recherche?q=ines' })).statusCode).toBe(401)
    expect((await appel('GET', '/personnes/recherche?q=ines', undefined, 'sansRole')).statusCode).toBe(403)
  })
  it('valide q : de 2 à 80 caractères, aucun autre paramètre', async () => {
    const { appel } = await demarrer()
    for (const url of ['/personnes/recherche', '/personnes/recherche?q=', '/personnes/recherche?q=a', `/personnes/recherche?q=${'x'.repeat(81)}`, '/personnes/recherche?q=ines&limite=500']) {
      expect((await appel('GET', url)).statusCode, url).toBe(400)
    }
    expect((await appel('GET', `/personnes/recherche?q=${'x'.repeat(80)}`)).statusCode).toBe(200)
  })
  it('annuaire en échec : liste vide, annuaireActif faux', async () => {
    const { appel, annuaire } = await demarrer()
    annuaire.rendreIndisponible()
    expect((await appel('GET', '/personnes/recherche?q=ines')).json()).toEqual({ personnes: [], annuaireActif: false })
  })
})

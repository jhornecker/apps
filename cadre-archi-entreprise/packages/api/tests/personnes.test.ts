import { AnnuairePersonnesAucun, AnnuairePersonnesMemoire, DepotObjetsMemoire, ErreurDomaineNonAutorise, HorlogeFixe, IndexMemoire, JournalAccesMemoire, ParametragePortefeuillesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, NotificationMemoire, ParametrageNotificationsMemoire, JournalEnvoisMemoire, type Utilisateur } from '@cadre/application'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import type { PersonneAnnuaire } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'u-cam', roles: ['architecte'] }, porteur: { id: 'u-por', roles: ['porteur'] } }
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const P = (id: string, role: PersonneAnnuaire['role'], adresse = `${id}@acme.exemple`): PersonneAnnuaire => ({ id, nom: id, adresse, role, origine: 'sso', derniereConnexion: null, invitationEnvoyeeLe: null })

const demarrer = async (annuaire = new AnnuairePersonnesMemoire([P('u-cam', 'architecte'), P('u-hug', 'decideur'), P('u-man', null)], ['acme.exemple']), authentifier?: (j: string) => Promise<Utilisateur | undefined>) => {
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

describe('API personnes (UX-E15-F07)', () => {
  it('lit l\'écran : domaines, compteurs, à traiter, gestes servis', async () => {
    const { appel } = await demarrer()
    const r = await appel('GET', '/parametrage/personnes')
    expect(r.statusCode).toBe(200)
    const c = r.json()
    expect(c).toMatchObject({ client: 'Acme', domaines: ['acme.exemple'], total: 2, moi: 'u-cam', roleParDefaut: 'lecteur' })
    expect(c.aTraiter.map((p: { id: string }) => p.id)).toEqual(['u-man'])
    expect(c.personnes[0].gestes.changerRole).toEqual({ permis: false, raison: 'dernier_architecte' })
  })

  it('refuse un porteur (403), l\'absence de jeton (401) ; l\'annonce de l\'onglet est fermée pour lui sans erreur', async () => {
    const { appel, serveur } = await demarrer()
    expect((await appel('GET', '/parametrage/personnes', undefined, 'porteur')).statusCode).toBe(403)
    expect((await appel('POST', '/parametrage/personnes', { adresse: 'x@acme.exemple', nom: 'X', role: 'lecteur' }, 'porteur')).statusCode).toBe(403)
    expect((await serveur.inject({ method: 'GET', url: '/parametrage/personnes' })).statusCode).toBe(401)
    expect((await appel('GET', '/parametrage/personnes/acces', undefined, 'porteur')).json()).toEqual({ ouvert: false })
    expect((await appel('GET', '/parametrage/personnes/acces')).json()).toEqual({ ouvert: true })
  })

  it('invite (201), refuse hors domaine (422) et une entrée mal formée (400)', async () => {
    const { appel, annuaire } = await demarrer()
    const ok = await appel('POST', '/parametrage/personnes', { adresse: 'Jean@Acme.exemple', nom: 'Jean', role: 'lecteur' })
    expect(ok.statusCode).toBe(201)
    expect(ok.json()).toMatchObject({ adresse: 'jean@acme.exemple', role: 'lecteur', origine: 'invite' })
    const hors = await appel('POST', '/parametrage/personnes', { adresse: 'jean@gmail.com', nom: 'Jean', role: 'lecteur' })
    expect(hors.statusCode).toBe(422)
    expect(hors.json()).toEqual({ erreur: { code: 'personne_refusee', raison: 'domaine_non_autorise' } })
    expect(annuaire.appels.length).toBe(1)
    expect((await appel('POST', '/parametrage/personnes', { adresse: 'a@acme.exemple', nom: 'A', role: 'root' })).statusCode).toBe(400)
    expect((await appel('POST', '/parametrage/personnes', { adresse: 'a@acme.exemple', nom: 'A', role: 'lecteur', admin: true })).statusCode).toBe(400)
  })

  it('change un rôle (200), refuse le dernier architecte (409), retire (204), refuse une personne inconnue (404)', async () => {
    const { appel } = await demarrer()
    expect((await appel('PATCH', '/parametrage/personnes/u-hug', { role: 'porteur' })).json()).toMatchObject({ id: 'u-hug', role: 'porteur' })
    const dernier = await appel('PATCH', '/parametrage/personnes/u-cam', { role: 'lecteur' })
    expect(dernier.statusCode).toBe(409)
    expect(dernier.json()).toEqual({ erreur: { code: 'personne_refusee', raison: 'dernier_architecte' } })
    expect((await appel('DELETE', '/parametrage/personnes/u-cam')).statusCode).toBe(409)
    expect((await appel('DELETE', '/parametrage/personnes/u-hug')).statusCode).toBe(204)
    expect((await appel('DELETE', '/parametrage/personnes/u-zzz')).statusCode).toBe(404)
    expect((await appel('PATCH', '/parametrage/personnes/u-hug', { role: 'nimporte' })).statusCode).toBe(400)
  })

  it('sans annuaire (aucun) : lecture indisponible (503), annonce fermée', async () => {
    const { appel } = await demarrer(new AnnuairePersonnesAucun() as unknown as AnnuairePersonnesMemoire)
    expect((await appel('GET', '/parametrage/personnes')).statusCode).toBe(503)
    expect((await appel('GET', '/parametrage/personnes/acces')).json()).toEqual({ ouvert: false })
  })

  it('annuaire en panne : 503', async () => {
    const a = new AnnuairePersonnesMemoire([P('u-cam', 'architecte')], ['acme.exemple'])
    a.rendreIndisponible()
    const { appel } = await demarrer(a)
    expect((await appel('GET', '/parametrage/personnes')).statusCode).toBe(503)
  })
})

describe('API : domaine non autorisé à la connexion (UX-E15-F08)', () => {
  it('un jeton valide d\'une adresse hors domaines est refusé en 403 avec un code neutre', async () => {
    const { serveur } = await demarrer(undefined, async (j) => {
      if (j === 'gmail') throw new ErreurDomaineNonAutorise()
      return UTILISATEURS[j]
    })
    const r = await serveur.inject({ method: 'GET', url: '/moi', headers: auth('gmail') })
    expect(r.statusCode).toBe(403)
    expect(r.json()).toEqual({ erreur: 'domaine_non_autorise' })
    expect((await serveur.inject({ method: 'GET', url: '/moi', headers: auth('arch') })).statusCode).toBe(200)
    expect((await serveur.inject({ method: 'GET', url: '/moi', headers: auth('inconnu') })).statusCode).toBe(401)
  })
})

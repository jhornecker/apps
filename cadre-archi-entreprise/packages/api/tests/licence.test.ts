import { DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalMemoire, ObservatoireMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur, ParametragePortefeuillesMemoire, NotificationMemoire, ParametrageNotificationsMemoire, JournalEnvoisMemoire } from '@cadre/application'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { Objet, type Extension } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] }, decideur: { id: 'd.roux', roles: ['decideur'] } }
const auth = (j: string) => ({ authorization: `Bearer ${j}` })

const demarrer = async (extensions: readonly Extension[] = ['architecture'], paliersLicence?: readonly number[]) => {
  const horloge = new HorlogeFixe('2026-12-01T10:00:00.000Z')
  const observatoire = new ObservatoireMemoire()
  const journal = new JournalMemoire()
  const depot = new DepotObjetsMemoire(horloge)
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    telemetrie: { mesures: observatoire, journal, horloge },
    application: {
      depot, index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [], origines: [] }), extensions, observabilite: observatoire, ...(paliersLicence === undefined ? {} : { paliersLicence }),
    },
  })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  return { serveur, get, observatoire, journal, depot }
}

describe('API licence (L6-E01)', () => {
  const initiative = (surcharge: object = {}) =>
    Objet.parse({ id: 'INI-001', type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'Portail', tags: [], creeLe: '2026-11-20', creePar: 'jean.dupont', modifieLe: '2026-11-20', modifiePar: 'jean.dupont', ...surcharge })

  it('rend le comptage à l\'architecte, sans identifiant de personne, et refuse les autres', async () => {
    const h = await demarrer(['architecture'], [1, 5])
    await h.depot.ecrire(initiative(), 'jean.dupont')
    const ok = await h.get('/licence')
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toMatchObject({ jour: '2026-12-01', fenetreJours: 90, courant: 1, paliers: [1, 5], palier: { rang: 1, plafond: 1 } })
    expect(ok.json().historique).toHaveLength(12)
    expect(ok.body).not.toContain('dupont')
    expect((await h.get('/licence', 'lecteur')).statusCode).toBe(403)
    expect((await h.get('/licence', 'decideur')).statusCode).toBe(403)
    expect((await h.serveur.inject({ method: 'GET', url: '/licence' })).statusCode).toBe(401)
  })
  it('ne journalise aucune identité et utilise les paliers par défaut sans configuration', async () => {
    const h = await demarrer()
    await h.depot.ecrire(initiative(), 'jean.dupont')
    const r = await h.get('/licence')
    expect(r.json().paliers).toEqual([25, 50, 100, 250, 500])
    expect(JSON.stringify(h.journal)).not.toContain('dupont')
  })
})

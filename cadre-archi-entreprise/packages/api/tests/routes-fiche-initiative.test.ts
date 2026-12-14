import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, type Utilisateur,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const importDeps = () => ({
  preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
  notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(),
  courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
})

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
  decideur: { id: 'd.dsi', roles: ['decideur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })

let serveur: FastifyInstance
let depot: DepotObjetsMemoire
let journal: JournalAccesMemoire
let rendu: RenduFactice

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  depot = new DepotObjetsMemoire(horloge)
  journal = new JournalAccesMemoire()
  rendu = new RenduFactice()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: { depot, index: new IndexMemoire(), horloge, journal, documents: new StockageDocumentsMemoire(), rendu, tailleMaxDocument: 1024, ...importDeps() },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })
const patch = (url: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ method: 'PATCH', url, headers: auth(qui), payload: corps as object })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

describe('routes de la fiche initiative (UX-E20-F06, format cible)', () => {
  beforeEach(async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' }, 'porteur')
  })

  it('PATCH /initiatives/{id}/calendrier : début + durée, fin calculée', async () => {
    const r = await patch('/initiatives/INI-001/calendrier', { saisie: { mode: 'debut', debut: '2027-T2', duree: 4 } })
    expect(r.statusCode, r.body).toBe(200)
    expect(r.json()).toMatchObject({ origineDuree: 'saisie', calendrier: { debut: '2027-T2', duree: 4, fin: '2028-T1', provisoire: true } })
    const fiche = await get('/objets/INI-001')
    expect(fiche.json()).toMatchObject({ calendrier: { fin: '2028-T1' }, objet: { dateSouhaitee: '2027-T2', dureeTrimestres: 4 } })
  })

  it('refuse une entrée invalide en 400 sans rien écrire (champ inconnu, durée hors bornes, mode inconnu)', async () => {
    for (const corps of [
      { saisie: { mode: 'debut', debut: '2027-T2', duree: 4 }, inconnu: 1 },
      { saisie: { mode: 'debut', debut: '2027-T2', duree: 41 } },
      { saisie: { mode: 'debut', debut: '2027-T5', duree: 2 } },
      { saisie: { mode: 'autre', debut: '2027-T2', duree: 2 } },
    ]) {
      const r = await patch('/initiatives/INI-001/calendrier', corps)
      expect(r.statusCode, JSON.stringify(corps)).toBe(400)
    }
    expect((await get('/objets/INI-001')).json().calendrier).toMatchObject({ debut: null })
  })

  it('fin seule sans équipe : 422 calendrier_incomplet', async () => {
    const r = await patch('/initiatives/INI-001/calendrier', { saisie: { mode: 'fin', fin: '2027-T4', duree: null } })
    expect(r.statusCode).toBe(422)
    expect(r.json()).toMatchObject({ erreur: { code: 'calendrier_incomplet' } })
  })

  it('droits : lecteur et décideur 403, id inconnu 404, id mal formé 400', async () => {
    const saisie = { saisie: { mode: 'debut', debut: '2027-T2', duree: 4 } }
    expect((await patch('/initiatives/INI-001/calendrier', saisie, 'lecteur')).statusCode).toBe(403)
    expect((await patch('/initiatives/INI-001/calendrier', saisie, 'decideur')).statusCode).toBe(403)
    expect((await patch('/initiatives/INI-099/calendrier', saisie)).statusCode).toBe(404)
    expect((await patch('/initiatives/..%2Fx/calendrier', saisie)).statusCode).toBe(400)
  })

  it('GET /initiatives/{id}/calendrier/apercu : même calcul, rien n\'est écrit ; paramètres validés', async () => {
    const r = await get('/initiatives/INI-001/calendrier/apercu?mode=debut&debut=2027-T2&duree=4', 'lecteur')
    expect(r.statusCode, r.body).toBe(200)
    expect(r.json()).toMatchObject({ calendrier: { fin: '2028-T1' } })
    expect((await get('/objets/INI-001')).json().calendrier).toMatchObject({ debut: null })
    for (const q of ['mode=debut&debut=2027-T2', 'mode=fin&fin=2027-T4&debut=2027-T1', 'mode=autre', 'mode=debut&debut=2027-T2&duree=4&x=1']) {
      expect((await get(`/initiatives/INI-001/calendrier/apercu?${q}`)).statusCode, q).toBe(400)
    }
  })

  it('modifierObjet refuse les champs retirés en nommant l\'opération de remplacement', async () => {
    const attendu: Record<string, string> = {
      echeance: 'champ_non_modifiable:definirCalendrier', dateSouhaitee: 'champ_non_modifiable:definirCalendrier', dureeTrimestres: 'champ_non_modifiable:definirCalendrier',
      taille: 'champ_non_modifiable:champ_calcule',
    }
    for (const [champ, detail] of Object.entries(attendu)) {
      const r = await post('modifierObjet', { id: 'INI-001', champs: { [champ]: champ === 'taille' ? 'M' : '2027-T1' } })
      expect(r.statusCode, champ).toBe(400)
      expect(r.json()).toMatchObject({ erreur: { code: 'validation', detail } })
    }
    const cout = await post('modifierObjet', { id: 'INI-001', champs: { valeur: { cout: { montant: 10 } } } })
    expect(cout.json()).toMatchObject({ erreur: { code: 'validation', chemin: 'valeur.cout', detail: 'champ_non_modifiable:definirSousEnveloppes' } })
  })

  it('la fiche rend calendrier, calcules, maturité et réponses déduites', async () => {
    await post('modifierObjet', { id: 'INI-001', champs: { sponsor: 'Direction commerciale' } })
    const f = (await get('/objets/INI-001')).json()
    expect(f).toMatchObject({ maturiteChiffrage: 'indicative', calcules: {}, qualificationDeduite: { sponsor: 'Direction commerciale', nature: 'evolution' }, objet: { completude: 2 } })
  })
})

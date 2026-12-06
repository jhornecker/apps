import {
  DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { Extension } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] }, decideur: { id: 'c.bernard', roles: ['decideur'] },
  porteur: { id: 'm.martin', roles: ['porteur'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const PARAM = { portefeuilles: [{ code: 'digital', libelle: 'Digital' }], origines: ['metier'] }

/** Dépôt en mémoire dont les écritures de certains objets peuvent être mises en échec (panne de stockage simulée). */
class DepotCassable extends DepotObjetsMemoire {
  readonly echecs = new Set<string>()
  override async ecrire(...args: Parameters<DepotObjetsMemoire['ecrire']>): ReturnType<DepotObjetsMemoire['ecrire']> {
    if (this.echecs.has(args[0].id)) return { ok: false, erreur: { code: 'fichier_invalide', id: args[0].id, detail: '/var/cadre/secret/chemin-technique.md illisible' } }
    return super.ecrire(...args)
  }
}

const demarrer = async (extensions: readonly Extension[]) => {
  const horloge = new HorlogeFixe('2026-11-30T10:00:00.000Z')
  const depot = new DepotCassable(horloge)
  const serveur: FastifyInstance = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire(PARAM), extensions,
      compositions: new DepotDocumentsFigesMemoire(), cliches: new DepotDocumentsFigesMemoire(),
    },
  })
  const post = (usecase: string, corps: unknown, qui = 'arch') => serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  return { post, get, horloge, depot }
}

// UX-E04-F15 et F16 : routes de clôture et d'aperçu (montants fictifs).
describe('API clôture de campagne (F15) et aperçu d’ouverture (F16)', () => {
  it('aperçu d’ouverture, clôture d’une campagne de période, refus de l’annuelle tant qu’une période est en cours, aperçu de clôture, droits', async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 7_200_000 })
    await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', enveloppe: 900_000 })
    expect((await h.post('ouvrirCampagne', { exercice: 'EXE-2027', nature: 'annuelle' })).statusCode).toBe(200)
    const apercu = await h.get('/budget/exercices/EXE-2027/apercu-ouverture?nature=periode&debut=1&portefeuilles=digital', 'lecteur')
    expect(apercu.statusCode).toBe(200)
    expect(apercu.json()).toMatchObject({ campagne: 'EXE-2027-T1', portefeuilles: ['digital'], enveloppes: 900_000, base: 225_000, conflit: null })
    expect((await h.get('/budget/exercices/EXE-2027/apercu-ouverture?nature=periode&debut=9')).statusCode).toBe(400)
    expect((await h.post('ouvrirCampagne', { exercice: 'EXE-2027', nature: 'periode', debut: 1, portefeuilles: ['digital'] })).statusCode).toBe(200)
    const syntheses = (await h.get('/budget/exercices/EXE-2027/syntheses-campagnes', 'lecteur')).json()
    expect(syntheses).toMatchObject({ dernierTraite: 1, portefeuilles: [{ portefeuille: 'digital', campagne: 'EXE-2027-T1' }] })
    expect(syntheses.aOuvrir.map((x: { periode: string }) => x.periode)).toEqual(['t2', 't3', 't4'])
    const annuelle = await h.post('cloturerExercice', { exercice: 'EXE-2027', titre: 'Clôture 2027' })
    expect(annuelle.statusCode).toBe(409)
    expect(annuelle.json()).toMatchObject({ erreur: { code: 'campagnes_de_periode_ouvertes', exercice: 'EXE-2027', campagnes: ['EXE-2027-T1'] } })
    expect((await h.post('cloturerCampagne', { campagne: 'EXE-2027-T1', titre: 'Clôture T1' }, 'lecteur')).statusCode).toBe(403)
    expect((await h.post('cloturerCampagne', { campagne: 'EXE-2027-T1', titre: 'Clôture T1', inconnu: 1 })).statusCode).toBe(400)
    const close = await h.post('cloturerCampagne', { campagne: 'EXE-2027-T1', titre: 'Clôture T1', motif: 'Écart expliqué' }, 'decideur')
    expect(close.statusCode).toBe(200)
    expect(close.json()).toMatchObject({ campagne: 'EXE-2027-T1', dejaCloturee: false, cloture: { par: 'c.bernard', seance: null, bilan: { retenu: 0 } } })
    const vue = await h.get('/budget/campagnes/EXE-2027-T1/cloture', 'lecteur')
    expect(vue.statusCode).toBe(200)
    expect(vue.json()).toMatchObject({ fige: true, etApres: { campagne: 'EXE-2027-T2' } })
    const exercice = await h.post('cloturerExercice', { exercice: 'EXE-2027', titre: 'Clôture 2027' })
    expect(exercice.statusCode).toBe(200)
    expect(exercice.json().exercice.statut).toBe('clos')
  })

  it('sans l’extension Budget : routes refusées', async () => {
    const h = await demarrer(['architecture'])
    expect((await h.get('/budget/campagnes/EXE-2027-T1/cloture')).statusCode).toBe(422)
    expect((await h.post('cloturerCampagne', { campagne: 'EXE-2027-T1', titre: 'x' })).statusCode).toBe(422)
  })
})

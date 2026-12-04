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

describe('API historique et snapshots : extension Budget active', () => {
  it('historique par objet, snapshot d’ouverture, prise, comparaison, restauration, acte', async () => {
    const h = await demarrer(['architecture', 'budget'])
    expect((await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })).statusCode).toBe(200)
    await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 7_200_000 })

    // Le snapshot d'ouverture est officiel et ne se restaure pas.
    const liste0 = await h.get('/budget/exercices/EXE-2027/snapshots', 'lecteur')
    expect(liste0.statusCode).toBe(200)
    expect(liste0.json().snapshots).toHaveLength(1)
    expect(liste0.json().snapshots[0]).toMatchObject({ nature: 'ouverture_exercice', officiel: true, restaurable: false })

    // Prise manuelle puis modification de l'enveloppe.
    const pris = await h.post('prendreSnapshot', { exercice: 'EXE-2027', nom: 'Avant le comité' })
    expect(pris.statusCode).toBe(200)
    const id = pris.json().id as string
    expect(pris.json()).toMatchObject({ nature: 'manuel', officiel: false })
    h.horloge.avancer(60)
    await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 8_000_000 })

    const histo = await h.get('/objets/EXE-2027/historique', 'lecteur')
    expect(histo.statusCode).toBe(200)
    expect(histo.json()[0].note).toMatchObject({ action: 'definirParametresExercice' })
    expect((await h.get('/objets/EXE-2027/historique?limite=1')).json()).toHaveLength(1)
    expect((await h.get('/objets/EXE-2027/versions')).json()[0]).toHaveProperty('note')

    const campagne = await h.get('/budget/exercices/EXE-2027/historique', 'lecteur')
    expect(campagne.statusCode).toBe(200)
    expect(campagne.json()).toHaveProperty('depuisDernierSnapshot')

    expect((await h.get(`/budget/snapshots/${id}/comparaison`, 'lecteur')).statusCode).toBe(200)
    const apercu = await h.get(`/budget/snapshots/${id}/restauration`, 'lecteur')
    expect(apercu.statusCode).toBe(200)
    expect(apercu.json().snapshot.id).toBe(id)

    // /cliches enrichi.
    const cliches = (await h.get('/cliches', 'lecteur')).json() as { id: string; nature: string; officiel: boolean; exercice: string | null }[]
    expect(cliches.find((c) => c.id === id)).toMatchObject({ nature: 'manuel', officiel: false, exercice: 'EXE-2027' })

    // Restauration : rôle lecteur refusé, architecte accepté.
    expect((await h.post('restaurerSnapshot', { id }, 'lecteur')).statusCode).toBe(403)
    const resto = await h.post('restaurerSnapshot', { id })
    expect(resto.statusCode).toBe(200)
    expect(resto.json().enveloppes).toBe(1)
    expect((await h.get('/budget/exercices/EXE-2027')).json().synthese.detail.enveloppe).toBe(7_200_000)

    // Acte : séance requise, puis décision d'arbitrage.
    expect((await h.post('acterSnapshot', { id, seance: 'INS-404', titre: 'Arbitrage' })).statusCode).toBe(404)
    expect((await h.post('acterSnapshot', { id, seance: 'INS-001', titre: '' })).statusCode).toBe(400)
    expect((await h.post('acterSnapshot', { id, seance: 'INS-001', titre: 'x', inconnu: 1 })).statusCode).toBe(400)
    expect((await h.get('/budget/exercices/EXE-2027/arbitrages')).json()).toEqual([])
    expect((await h.get('/budget/exercices/n-importe-quoi/snapshots')).statusCode).toBe(400)
    expect((await h.get('/budget/snapshots/CLI-2099-99/comparaison')).statusCode).toBe(404)
  })

  it('prendre un snapshot : nom vide refusé, lecteur refusé (le porteur est autorisé)', async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    expect((await h.post('prendreSnapshot', { exercice: 'EXE-2027', nom: '  ' })).statusCode).toBe(400)
    expect((await h.post('prendreSnapshot', { exercice: 'EXE-2027', nom: 'x' }, 'lecteur')).statusCode).toBe(403)
    expect((await h.post('acterSnapshot', { id: 'CLI-2027-01', seance: 'INS-001', titre: 'x' }, 'lecteur')).statusCode).toBe(403)
    expect((await h.post('prendreSnapshot', { exercice: 'EXE-2027', nom: 'Du porteur' }, 'porteur')).statusCode).toBe(200)
  })
})

/** Campagne 2027 avec deux initiatives chiffrées et une séance : de quoi restaurer et acter. */
const campagne = async () => {
  const h = await demarrer(['architecture', 'budget'])
  await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
  await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 7_200_000 })
  for (const titre of ['Portail', 'Référentiel']) await h.post('creerInitiative', { titre, categorie: 'evolution', portefeuille: 'digital' })
  const chiffrer = async (montant: number): Promise<void> => {
    for (const id of ['INI-001', 'INI-002']) {
      const r = await h.post('definirSousEnveloppes', { id, sousEnveloppes: [{ montant, nature: 'capex', source: 'interne' }] })
      expect(r.statusCode, `definirSousEnveloppes ${id}`).toBe(200)
    }
  }
  await chiffrer(400_000)
  for (const id of ['INI-001', 'INI-002']) {
    expect((await h.post('definirStatutBudget', { id, statut: 'qualifiee' })).statusCode, `definirStatutBudget ${id}`).toBe(200)
    expect((await h.post('definirDemarrage', { id, demarrage: '2027-T1' })).statusCode, `definirDemarrage ${id}`).toBe(200)
  }
  const seance = await h.post('planifierRevue', { typeInstance: 'comite_portefeuille', portefeuille: 'digital', date: '2026-12-10', dureeMin: 60 })
  expect(seance.statusCode).toBe(200)
  return { h, chiffrer, seance: seance.json().id as string }
}

describe('API snapshots : refus 409, restauration partielle, acte', () => {
  it('409 : restaurer l’officiel, acter un automatique, un cliché sans budget, deux fois le même', async () => {
    const { h, chiffrer, seance } = await campagne()
    const officiel = (await h.get('/budget/exercices/EXE-2027/snapshots')).json().snapshots[0].id as string
    const r = await h.post('restaurerSnapshot', { id: officiel })
    expect(r.statusCode).toBe(409)
    expect(r.json().erreur.code).toBe('snapshot_officiel_non_restaurable')

    const photo = (await h.post('prendreSnapshot', { exercice: 'EXE-2027', nom: 'Avant le comité' })).json().id as string
    h.horloge.avancer(60)
    await chiffrer(250_000)
    const resto = await h.post('restaurerSnapshot', { id: photo })
    expect(resto.statusCode).toBe(200)
    const auto = resto.json().auto as string
    const refusAuto = await h.post('acterSnapshot', { id: auto, seance, titre: 'Auto' })
    expect(refusAuto.statusCode).toBe(409)
    expect(refusAuto.json().erreur).toMatchObject({ code: 'snapshot_non_actable', id: auto })

    const sansBudget = (await h.post('creerCliche', { motif: 'Roadmap seule' })).json().id as string
    const refusSansBudget = await h.post('acterSnapshot', { id: sansBudget, seance, titre: 'Sans budget' })
    expect(refusSansBudget.statusCode).toBe(409)
    expect(refusSansBudget.json().erreur.code).toBe('snapshot_non_actable')

    const acte = await h.post('acterSnapshot', { id: photo, seance, titre: 'Arbitrage' })
    expect(acte.statusCode).toBe(200)
    const deux = await h.post('acterSnapshot', { id: photo, seance, titre: 'Encore' })
    expect(deux.statusCode).toBe(409)
    expect(deux.json().erreur).toMatchObject({ code: 'snapshot_deja_acte', id: photo, decision: acte.json().id })
  })

  it('acte réussi : décision d’arbitrage budgétaire inscrite à la séance, présente dans les arbitrages de l’exercice', async () => {
    const { h, chiffrer, seance } = await campagne()
    const photo = (await h.post('prendreSnapshot', { exercice: 'EXE-2027', nom: 'Avant council' })).json().id as string
    h.horloge.avancer(60)
    await chiffrer(250_000)
    const previsu = await h.get(`/budget/snapshots/${photo}/acte`, 'lecteur')
    expect(previsu.statusCode).toBe(200)
    expect(previsu.json()).toMatchObject({ snapshot: { id: photo, actable: true }, reference: { officiel: true } })
    const acte = await h.post('acterSnapshot', { id: photo, seance, titre: 'Arbitrage du comité', corps: 'Décidé.' })
    expect(acte.statusCode).toBe(200)
    expect(acte.json()).toMatchObject({ typeDecision: 'arbitrage_budgetaire', statut: 'acceptee', titre: 'Arbitrage du comité' })
    expect(acte.json().liens).toContainEqual(expect.objectContaining({ type: 'inscrit_a', cible: seance }))
    const arbitrages = (await h.get('/budget/exercices/EXE-2027/arbitrages')).json()
    expect(arbitrages).toHaveLength(1)
    expect(arbitrages[0]).toMatchObject({ decision: acte.json().id, seance: { id: seance }, snapshot: { id: photo, nom: 'Avant council' } })
    expect((await h.get(`/budget/snapshots/${photo}/acte`)).statusCode).toBe(409)
  })

  it('500 restauration_partielle : un échec à la 2e initiative rend ce qui est écrit, l’automatique et l’échec, sans détail technique', async () => {
    const { h, chiffrer } = await campagne()
    const photo = (await h.post('prendreSnapshot', { exercice: 'EXE-2027', nom: 'Avant' })).json().id as string
    h.horloge.avancer(60)
    await chiffrer(250_000)
    h.depot.echecs.add('INI-002')
    const r = await h.post('restaurerSnapshot', { id: photo })
    expect(r.statusCode).toBe(500)
    expect(r.json()).toEqual({ erreur: { code: 'restauration_partielle', snapshot: photo, auto: expect.stringMatching(/^CLI-/), ecrits: ['INI-001'], echec: 'INI-002' } })
    expect(JSON.stringify(r.json())).not.toContain('chemin-technique')
    const autos = (await h.get('/cliches')).json().filter((c: { nature: string }) => c.nature === 'avant_restauration')
    expect(autos.map((c: { id: string }) => c.id)).toEqual([r.json().erreur.auto])
  })
})

describe('API historique et snapshots : extension Budget inactive, aucune trace', () => {
  it('commandes et lectures budget répondent extension_inactive ; /cliches masque les champs budget', async () => {
    const h = await demarrer(['architecture'])
    for (const [usecase, corps] of [['prendreSnapshot', { exercice: 'EXE-2027', nom: 'x' }], ['restaurerSnapshot', { id: 'CLI-2026-01' }], ['acterSnapshot', { id: 'CLI-2026-01', seance: 'INS-001', titre: 'x' }]] as const) {
      const r = await h.post(usecase, corps)
      expect(r.statusCode, usecase).toBe(422)
      expect(r.json().erreur.code, usecase).toBe('extension_inactive')
    }
    for (const url of ['/budget/exercices/EXE-2027/historique', '/budget/exercices/EXE-2027/snapshots', '/budget/exercices/EXE-2027/arbitrages', '/budget/snapshots/CLI-2026-01/comparaison', '/budget/snapshots/CLI-2026-01/restauration', '/budget/snapshots/CLI-2026-01/acte']) {
      const r = await h.get(url)
      expect(r.statusCode, url).toBe(422)
      expect(r.json().erreur.code, url).toBe('extension_inactive')
    }
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' })
    expect((await h.get('/objets/INI-001/historique')).statusCode).toBe(200)
    expect((await h.get('/cliches')).json()).toEqual([])
  })
})

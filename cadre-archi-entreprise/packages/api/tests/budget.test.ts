import { enRequete } from './requete-commande.ts'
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
const PARAM = { portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'data', libelle: 'Data' }], origines: ['metier'] }

/** `equipes` : les équipes du Paramétrage (la capacité staffée en ETP s'en déduit). */
const demarrer = async (extensions: readonly Extension[], equipes: readonly object[] = []) => {
  const horloge = new HorlogeFixe('2026-11-30T10:00:00.000Z')
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  const serveur: FastifyInstance = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire({ ...PARAM, equipes }), extensions, cliches: new DepotDocumentsFigesMemoire(),
    },
  })
  const post = (usecase: string, corps: unknown, qui = 'arch') => serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  /** Pose un statut d'initiative sans passer par les portes (le parcours de validation n'est pas l'objet de ces tests). */
  const poserStatut = async (id: string, statut: string) => {
    const lu = await depot.lire(id as never)
    if (!lu.ok || lu.valeur.type !== 'initiative') throw new Error(id)
    const o = { ...lu.valeur, statut } as typeof lu.valeur
    await depot.ecrire(o, 'a.durand')
    await index.indexer(o)
  }
  return { post, get, poserStatut }
}

describe('API Budget : extension active', () => {
  it('exercice : création, paramètres, portefeuille, transverse, lecture et liste', async () => {
    const h = await demarrer(['architecture', 'budget'])
    const c = await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    expect(c.statusCode).toBe(200)
    expect(c.json()).toMatchObject({ id: 'EXE-2027', statut: 'ouvert', accompagnementExternePct: 15 })
    expect(c.json()).not.toHaveProperty('tjInterne')
    expect((await h.post('creerExercice', { annee: 2027, titre: 'Doublon' })).statusCode).toBe(409)
    expect((await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 7_200_000, fraisStructure: 1_500_000, runExistant: 2_600_000 }, 'decideur')).json()).toMatchObject({ enveloppe: 7_200_000 })
    expect((await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', enveloppe: 900_000 })).json().portefeuilles).toHaveLength(1)
    expect((await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'inconnu', enveloppe: 1 })).statusCode).toBe(400)
    expect((await h.post('definirFonctionTransverse', { id: 'EXE-2027', code: 'pmo', pourcentage: 4 })).json().transverses.find((t: { code: string }) => t.code === 'pmo')).toMatchObject({ pourcentage: 4 })
    const lu = await h.get('/budget/exercices/EXE-2027', 'lecteur')
    expect(lu.statusCode).toBe(200)
    expect(lu.json().synthese.detail).toEqual({ enveloppe: 7_200_000, fraisStructure: 1_500_000, runExistant: 2_600_000, reliquatsEngages: 0, disponible: 3_100_000 })
    expect(lu.json().synthese.portefeuilles[0].capaciteEtp).toBeNull()
    expect(lu.json().modifiable).toBe(false)
    // Compléments de l'écran Paramètres : sans l'extension Capacité, aucun chiffre de capacité ne sort.
    expect(lu.json().complements).toEqual({
      reliquatsInitiatives: 0, chargesFixes: 4_100_000, disponibleParMois: 258_333, demande: 0, runNouveau: 0, portefeuilles: { digital: { demande: 0, consommation: { niveau: 'ok', pourcent: 0, ecart: 0 } }, data: { demande: 0, consommation: { niveau: 'ok', pourcent: 0, ecart: 0 } } },
      transverses: { pourcentage: 25, parFonction: { architecture: {}, securite: {}, devops: {}, production: {}, data: {}, pmo: {} } },
    })
    const resume = { id: 'EXE-2027', titre: 'Budget 2027', annee: 2027, debutMois: 1, statut: 'ouvert' }
    expect((await h.get('/budget/exercices', 'lecteur')).json()).toEqual({ exercices: [resume], peutCreer: false, campagneParDefaut: resume.id })
    expect((await h.get('/budget/exercices', 'decideur')).json()).toEqual({ exercices: [resume], peutCreer: true, campagneParDefaut: resume.id })
    expect((await h.get('/budget/exercices/EXE-2099')).statusCode).toBe(404)
    expect((await h.get('/budget/exercices/n-importe-quoi')).statusCode).toBe(400)
  })

  it('rôles : lecteur et porteur ne saisissent pas l’exercice ; entrées invalides refusées', async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    for (const qui of ['lecteur', 'porteur']) {
      expect((await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 1 }, qui)).statusCode).toBe(403)
      expect((await h.post('creerExercice', { annee: 2030, titre: 'x' }, qui)).statusCode).toBe(403)
    }
    expect((await h.post('definirParametresExercice', { id: 'EXE-2027', tjInterne: 700 })).statusCode).toBe(400)
    expect((await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', tj: 700 })).statusCode).toBe(400)
    expect((await h.post('definirParametresExercice', { id: 'EXE-2027', runExistantParPortefeuille: 1 })).statusCode).toBe(400)
    expect((await h.post('creerExercice', { annee: 2030, debutMois: 5, titre: 'x' })).statusCode).toBe(400)
  })

  it('initiative : sous-enveloppes, run, démarrage, statut, transverses ; montants et agrégats', async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', enveloppe: 900_000 })
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' }, 'porteur')
    const se = await h.post('definirSousEnveloppes', { id: 'INI-001', sousEnveloppes: [{ montant: 480_000, nature: 'capex', source: 'interne' }, { montant: 160_000, nature: 'opex', source: 'externe' }] }, 'porteur')
    expect(se.statusCode).toBe(200)
    expect(se.json().sousEnveloppes).toHaveLength(2)
    expect((await h.post('definirRunInitiative', { id: 'INI-001', run: { annuel: 60_000, debut: 'livraison', nature: 'tma' } }, 'porteur')).json().run).toMatchObject({ annuel: 60_000 })
    expect((await h.post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T1', dureeTrimestres: 4 }, 'porteur')).json()).toMatchObject({ demarrage: '2027-T1', dureeTrimestres: 4 })
    expect((await h.post('definirTransversesInitiative', { id: 'INI-001', transversesPct: { pmo: 4 } }, 'porteur')).json().transversesPct).toEqual({ pmo: 4 })
    // le porteur ne fixe pas le statut budget : architecte ou décideur
    expect((await h.post('definirStatutBudget', { id: 'INI-001', statut: 'qualifiee' }, 'porteur')).statusCode).toBe(403)
    const st = await h.post('definirStatutBudget', { id: 'INI-001', statut: 'qualifiee' }, 'decideur')
    expect(st.statusCode).toBe(200)
    expect(st.json().initiative.statutBudget).toBe('qualifiee')
    const m = await h.get('/budget/initiatives/INI-001/montants?exercice=EXE-2027', 'lecteur')
    expect(m.statusCode).toBe(200)
    expect(m.json().montants).toMatchObject({ coutTotalDemande: 664_000, accompagnement: { demande: 24_000 } })
    expect(m.json().montants.trimestresExercice[0].chargeInterneEtp).toBeUndefined()
    // Charge interne du coût total : 480 + 24 = 504 K€ au TJ du portefeuille (700) ; transverses sur le coût total accompagnement compris (664 K€), PMO surchargé à 4 %.
    expect(m.json().complements.chargeInterne).toEqual({ euros: 504_000, jh: 720 })
    // Composition du coût total (664 K€) et part de l'exercice (démarrage 2027-T1 sur 4 trimestres : tout l'exercice).
    expect(m.json().complements.composition).toEqual({ interne: 480_000, externe: 160_000, accompagnement: 24_000, capex: 504_000, opex: 160_000 })
    expect(m.json().complements.partsExercice).toEqual({ sousEnveloppes: [480_000, 160_000], accompagnement: 24_000 })
    expect(m.json().complements.transverses.find((x: { code: string }) => x.code === 'architecture')).toEqual({ code: 'architecture', pourcentage: 5, surcharge: false, euros: 33_200, jh: 47.43 })
    expect(m.json().complements.transverses.find((x: { code: string }) => x.code === 'pmo')).toMatchObject({ pourcentage: 4, surcharge: true })
    // Ce que le front affiche, annoncé par le serveur : lignes regroupées, huit trimestres, droits du lecteur.
    expect(m.json().complements.transversesAffichees.map((g: { codes: string[] }) => g.codes)).toEqual([['architecture'], ['securite'], ['devops', 'production', 'data'], ['pmo']])
    expect(m.json().complements.phasage.trimestres).toHaveLength(8)
    expect(m.json().complements.droits).toEqual({ chiffrer: false, statuer: false })
    const l = await h.get('/budget/exercices/EXE-2027/montants?portefeuille=digital', 'lecteur')
    expect(l.statusCode).toBe(200)
    expect(l.json().lignes.map((x: { id: string }) => x.id)).toEqual(['INI-001'])
    expect((await h.get('/budget/exercices/EXE-2027/montants?portefeuille=data', 'lecteur')).json().lignes).toEqual([])
    expect((await h.post('definirSousEnveloppes', { id: 'INI-001', sousEnveloppes: [{ montant: -1 }] }, 'porteur')).statusCode).toBe(400)
    expect((await h.post('definirSousEnveloppes', { id: 'INI-001', sousEnveloppes: [] }, 'lecteur')).statusCode).toBe(403)
  })

  it('les ETP sortent avec l’extension Capacité', async () => {
    const h = await demarrer(['architecture', 'capacite', 'budget'], [{ code: 'dig', libelle: 'Digital', portefeuille: 'digital', personnes: 9 }])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', enveloppe: 900_000 })
    expect((await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', capaciteEtp: 9 })).statusCode).toBe(400)
    const lu = (await h.get('/budget/exercices/EXE-2027')).json()
    expect(lu.synthese.portefeuilles[0].capaciteEtp).toBe(9)
    expect(lu.complements.capacite).toEqual({ etp: 9, jh: 1890, jhTrimestre: 473, euros: 1_323_000 })
    expect(lu.complements.portefeuilles.digital).toMatchObject({ capaciteJh: 1890, capaciteJhTrimestre: 473, capaciteEuros: 1_323_000 })
  })
})

describe('API Budget : extension inactive, aucune trace', () => {
  it('chaque route répond extension_inactive, l’exercice est invisible, les clés budget sont retirées', async () => {
    const h = await demarrer(['architecture'])
    for (const [usecase, corps] of [
      ['creerExercice', { annee: 2027, titre: 'x' }], ['definirParametresExercice', { id: 'EXE-2027', enveloppe: 1 }],
      ['definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital' }], ['definirFonctionTransverse', { id: 'EXE-2027', code: 'pmo', pourcentage: 1 }],
      ['definirSousEnveloppes', { id: 'INI-001', sousEnveloppes: [] }], ['definirRunInitiative', { id: 'INI-001', run: null }],
      ['definirStatutBudget', { id: 'INI-001', statut: null }], ['definirTransversesInitiative', { id: 'INI-001', transversesPct: {} }],
      ['arbitrerInitiatives', { exercice: 'EXE-2027', initiatives: ['INI-001'], priorite: 'p1' }],
      ['definirEtalement', { id: 'INI-001', exercice: 'EXE-2027', build: 1 }], ['acterAjustement', { id: 'INI-001', exercice: 'EXE-2027', coutTotal: 1 }],
      ['definirAnnotationArbitrage', { id: 'INI-001', annotation: 'x' }], ['retenirInitiative', { id: 'INI-001', exercice: 'EXE-2027' }],
      ['proposerLissageCampagne', { exercice: 'EXE-2027' }], ['ouvrirExerciceSuivant', { exercice: 'EXE-2027', titre: 'Suivant' }],
      ['appliquerLissageCampagne', { exercice: 'EXE-2027', decalages: [{ initiative: 'INI-001', empreinte: 'x', de: '2027-T1', a: '2027-T2' }] }],
      ['reviserResteAFaire', { id: 'INI-001', exercice: 'EXE-2027', resteAFaire: 1, dureeRestante: 1 }],
    ] as const) {
      const r = await h.post(usecase, corps)
      expect(r.statusCode, usecase).toBe(422)
      expect(r.json().erreur.code, usecase).toBe('extension_inactive')
    }
    for (const url of ['/budget/exercices', '/budget/exercices/EXE-2027', '/budget/exercices/EXE-2027/montants', '/budget/initiatives/INI-001/montants?exercice=EXE-2027',
      '/budget/initiatives/INI-001/apercu-arbitrage?exercice=EXE-2027&coutTotal=1',
      '/budget/initiatives/INI-001/fiche-arbitrage?exercice=EXE-2027', '/budget/exercices/EXE-2027/roadmap', '/budget/exercices/EXE-2027/roadmap-budget',
      '/budget/exercices/EXE-2027/roadmap-capacitaire', '/budget/exercices/EXE-2027/passage', '/budget/exercices/EXE-2027/syntheses-campagnes',
      '/budget/campagnes/EXE-2027-A/synthese', '/budget/campagnes/EXE-2027-A/grille', '/budget/campagnes/EXE-2027-A/cout-valeur', '/budget/initiatives/INI-001/reste-a-faire?exercice=EXE-2027']) {
      const r = await h.get(url)
      expect(r.json().erreur.code, url).toBe('extension_inactive')
    }
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' })
    const fiche = JSON.stringify((await h.get('/objets/INI-001')).json())
    expect(fiche).not.toMatch(/sousEnveloppes|statutBudget|transversesPct|coutTotalAlloue|annotationArbitrage/)
    expect((await h.get('/objets?type=exercice')).json()).toEqual([])
  })
})

describe('API Budget : cadre commun (F08) et grille d\'arbitrage (F05)', () => {
  const preparer = async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 7_200_000, fraisStructure: 1_500_000, runExistant: 2_600_000 })
    await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', enveloppe: 900_000 })
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' }, 'porteur')
    await h.post('definirSousEnveloppes', { id: 'INI-001', sousEnveloppes: [{ montant: 480_000, nature: 'capex', source: 'interne' }] }, 'porteur')
    await h.post('definirStatutBudget', { id: 'INI-001', statut: 'qualifiee' }, 'decideur')
    await h.post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T1', dureeTrimestres: 2 }, 'porteur')
    return h
  }

  it('arbitrerInitiatives : applique, refuse par initiative, 403 lecteur, 400 entrée invalide', async () => {
    const h = await preparer()
    const ok = await h.post('arbitrerInitiatives', { exercice: 'EXE-2027', initiatives: ['INI-001', 'INI-099'], priorite: 'p1' })
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toEqual({ appliquees: ['INI-001'], refusees: [{ initiative: 'INI-099', code: 'objet_introuvable' }] })
    const f = (await h.get('/budget/initiatives/INI-001/fiche-arbitrage?exercice=EXE-2027')).json()
    expect(f.arbitrage).toMatchObject({ priorite: 'p1' })
    expect((await h.post('arbitrerInitiatives', { exercice: 'EXE-2027', initiatives: ['INI-001'], priorite: 'p2' }, 'lecteur')).statusCode).toBe(403)
    for (const corps of [{ exercice: 'EXE-2027', initiatives: [], priorite: 'p1' }, { exercice: 'EXE-2027', initiatives: ['INI-001'] }, { exercice: 'EXE-2027', initiatives: ['INI-001'], priorite: 'p1', extra: 1 }]) {
      expect((await h.post('arbitrerInitiatives', corps)).statusCode, JSON.stringify(corps)).toBe(400)
    }
  })
})

describe('API Budget : étaler, réduire et fiche d\'arbitrage (F06, F07)', () => {
  const preparer = async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', enveloppe: 900_000 })
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' }, 'porteur')
    await h.post('definirSousEnveloppes', { id: 'INI-001', sousEnveloppes: [{ montant: 480_000, nature: 'capex', source: 'interne' }] }, 'porteur')
    await h.post('definirStatutBudget', { id: 'INI-001', statut: 'qualifiee' }, 'decideur')
    await h.post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T1', dureeTrimestres: 4 }, 'porteur')
    return h
  }

  it('definirEtalement : 200 et report ; 400 au-dessus du plafond ; 403 porteur et lecteur ; 400 entrée invalide ; 409 empreinte périmée', async () => {
    const h = await preparer()
    const r = await h.post('definirEtalement', { id: 'INI-001', exercice: 'EXE-2027', build: 360_000 })
    expect(r.statusCode).toBe(200)
    expect(r.json().etalement).toEqual({ exercice: 'EXE-2027', build: 360_000 })
    const fiche = (await h.get('/budget/initiatives/INI-001/fiche-arbitrage?exercice=EXE-2027')).json()
    expect(fiche.arbitrage).toMatchObject({ etalee: true, report: 120_000, dureeEffective: 6, plafondBuildExercice: 480_000 })
    const refus = await h.post('definirEtalement', { id: 'INI-001', exercice: 'EXE-2027', build: 900_000 })
    expect(refus.statusCode).toBe(400)
    expect(refus.json().erreur).toMatchObject({ code: 'validation', chemin: 'build', detail: 'build_superieur_au_plafond' })
    for (const qui of ['porteur', 'lecteur']) expect((await h.post('definirEtalement', { id: 'INI-001', exercice: 'EXE-2027', build: 100_000 }, qui)).statusCode).toBe(403)
    expect((await h.post('definirEtalement', { id: 'INI-001', exercice: 'EXE-2027', build: 1, extra: 1 })).statusCode).toBe(400)
    expect((await h.post('definirEtalement', { id: 'INI-001', exercice: 'EXE-2027', empreinte: 'perimee', build: 1000 })).statusCode).toBe(409)
    expect((await h.post('definirEtalement', { id: 'INI-001', exercice: 'EXE-2027', build: null })).json().etalement).toBeNull()
  })

  it('chiffrage et annotation avec l’exercice de la saisie : 200 sur un exercice ouvert, 404 sur un exercice inconnu, 400 sur un ID mal formé', async () => {
    const h = await preparer()
    expect((await h.post('definirSousEnveloppes', { id: 'INI-001', exercice: 'EXE-2027', sousEnveloppes: [{ montant: 400_000, nature: 'capex', source: 'interne' }] }, 'porteur')).statusCode).toBe(200)
    expect((await h.post('definirRunInitiative', { id: 'INI-001', exercice: 'EXE-2027', run: null }, 'porteur')).statusCode).toBe(200)
    expect((await h.post('definirTransversesInitiative', { id: 'INI-001', exercice: 'EXE-2027', transversesPct: {} }, 'porteur')).statusCode).toBe(200)
    expect((await h.post('definirAnnotationArbitrage', { id: 'INI-001', exercice: 'EXE-2027', annotation: 'Note' })).statusCode).toBe(200)
    expect((await h.post('definirAnnotationArbitrage', { id: 'INI-001', exercice: 'EXE-2099', annotation: 'Note' })).statusCode).toBe(404)
    expect((await h.post('definirSousEnveloppes', { id: 'INI-001', exercice: 'x', sousEnveloppes: [] }, 'porteur')).statusCode).toBe(400)
  })

  it('retenirInitiative : 200 avec statut et priorité en une écriture ; 409 si déjà retenue ; 403 porteur et lecteur ; 400 priorité inconnue', async () => {
    const h = await preparer()
    expect((await h.post('retenirInitiative', { id: 'INI-001', exercice: 'EXE-2027' })).statusCode).toBe(409)
    expect((await h.post('definirStatutBudget', { id: 'INI-001', statut: 'non_retenue' })).statusCode).toBe(200)
    for (const qui of ['porteur', 'lecteur']) expect((await h.post('retenirInitiative', { id: 'INI-001', exercice: 'EXE-2027' }, qui)).statusCode).toBe(403)
    expect((await h.post('retenirInitiative', { id: 'INI-001', exercice: 'EXE-2027', priorite: 'p9' })).statusCode).toBe(400)
    const r = await h.post('retenirInitiative', { id: 'INI-001', exercice: 'EXE-2027', priorite: 'p1' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ statutBudget: 'entrant_roadmap', priorite: 'p1' })
  })

  it('acterAjustement : 200 à la baisse et à la hausse, motif facultatif ; 400 aucun changement ; 403 porteur ; 404 sur l’ancienne route', async () => {
    const h = await preparer()
    const r = await h.post('acterAjustement', { id: 'INI-001', exercice: 'EXE-2027', coutTotal: 400_000, motif: 'Périmètre réduit' }, 'decideur')
    expect(r.statusCode).toBe(200)
    expect(r.json().coutTotalAlloue).toBe(400_000)
    const montants = async () => (await h.get('/budget/initiatives/INI-001/fiche-arbitrage?exercice=EXE-2027')).json().budget.montants
    expect(await montants()).toMatchObject({ coutTotalAlloue: 400_000, coutTotalDemande: 480_000 })
    const hausse = await h.post('acterAjustement', { id: 'INI-001', exercice: 'EXE-2027', coutTotal: 600_000 })
    expect(hausse.statusCode).toBe(200)
    expect(await montants()).toMatchObject({ coutTotalAlloue: 600_000 })
    expect((await h.post('acterAjustement', { id: 'INI-001', exercice: 'EXE-2027', coutTotal: 600_000 })).json().erreur).toMatchObject({ chemin: 'coutTotal', detail: 'aucun_changement' })
    expect((await h.post('acterAjustement', { id: 'INI-001', exercice: 'EXE-2027', coutTotal: 300_000, motif: 'Porteur' }, 'porteur')).statusCode).toBe(403)
    expect((await h.post('acterReduction', { id: 'INI-001', exercice: 'EXE-2027', coutTotal: 300_000, motif: 'Ancienne route' })).statusCode).toBe(404)
  })

  it('aperçu : chaîne de requête convertie, refus rendu, 400 valeur invalide, tout rôle', async () => {
    const h = await preparer()
    const r = await h.get('/budget/initiatives/INI-001/apercu-arbitrage?exercice=EXE-2027&build=360000', 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ refus: null, avant: { report: 0 }, apres: { report: 120_000, dureeEffective: 6 } })
    expect((await h.get('/budget/initiatives/INI-001/apercu-arbitrage?exercice=EXE-2027&coutTotal=480000')).json().refus).toBe('aucun_changement')
    expect((await h.get('/budget/initiatives/INI-001/apercu-arbitrage?exercice=EXE-2027&coutTotal=900000')).json()).toMatchObject({ refus: null, apres: { coutTotalAlloue: 900_000 } })
    expect((await h.get('/budget/initiatives/INI-001/apercu-arbitrage?exercice=EXE-2027&coutTotal=300000&duree=6')).json().apres.dureeReference).toBe(6)
    expect((await h.get('/budget/initiatives/INI-001/apercu-arbitrage?exercice=EXE-2027&build=null')).json().refus).toBeNull()
    for (const q of ['build=abc', 'coutTotal=', 'duree=99', 'demarrage=x']) expect((await h.get(`/budget/initiatives/INI-001/apercu-arbitrage?exercice=EXE-2027&${q}`)).statusCode, q).toBe(400)
    expect((await h.get('/budget/initiatives/INI-099/apercu-arbitrage?exercice=EXE-2027')).statusCode).toBe(404)
  })

  it('fiche : droits par rôle, annotation écrite par le porteur ; 404 et 400', async () => {
    const h = await preparer()
    expect((await h.post('definirAnnotationArbitrage', { id: 'INI-001', annotation: 'À revoir' }, 'porteur')).statusCode).toBe(200)
    expect((await h.post('definirAnnotationArbitrage', { id: 'INI-001', annotation: 'Lecteur' }, 'lecteur')).statusCode).toBe(403)
    const arch = (await h.get('/budget/initiatives/INI-001/fiche-arbitrage?exercice=EXE-2027')).json()
    expect(arch).toMatchObject({ initiative: 'INI-001', arbitrage: { annotation: 'À revoir' }, droits: { etalement: true, ajustement: true, annotation: true } })
    expect(arch.budget.montants.plafondBuildExercice).toBe(480_000)
    const lecteur = (await h.get('/budget/initiatives/INI-001/fiche-arbitrage?exercice=EXE-2027', 'lecteur')).json()
    expect(Object.values(lecteur.droits).every((d) => d === false)).toBe(true)
    expect((await h.get('/budget/initiatives/INI-099/fiche-arbitrage?exercice=EXE-2027')).statusCode).toBe(404)
    expect((await h.get('/budget/initiatives/INI-001/fiche-arbitrage')).statusCode).toBe(400)
  })
})

describe('API Budget : Roadmap de campagne (F09) et passage d\'exercice (F10)', () => {
  const preparer = async (extensions: readonly Extension[] = ['architecture', 'budget', 'capacite']) => {
    const h = await demarrer(extensions, [{ code: 'dig', libelle: 'Digital', portefeuille: 'digital', personnes: 4 }])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', enveloppe: 900_000 })
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' }, 'porteur')
    await h.post('definirSousEnveloppes', { id: 'INI-001', sousEnveloppes: [{ montant: 480_000, nature: 'capex', source: 'interne' }] }, 'porteur')
    await h.post('definirStatutBudget', { id: 'INI-001', statut: 'qualifiee' }, 'decideur')
    await h.post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T1', dureeTrimestres: 2 }, 'porteur')
    return h
  }

  it('les trois vues : 200 pour tout rôle ; 8 trimestres ; 404 exercice inconnu, 400 identifiant ou campagne invalide', async () => {
    const h = await preparer()
    for (const qui of ['arch', 'lecteur']) {
      const frise = (await h.get('/budget/exercices/EXE-2027/roadmap', qui)).json()
      expect(frise.trimestres).toHaveLength(8)
      expect((await h.get('/budget/exercices/EXE-2027/roadmap-budget', qui)).json().trimestres).toHaveLength(8)
      expect((await h.get('/budget/exercices/EXE-2027/roadmap-capacitaire', qui)).statusCode).toBe(200)
    }
    expect((await h.get('/budget/exercices/EXE-2027/roadmap-capacitaire', 'lecteur')).json().droits.lisser).toBe(false)
    expect((await h.get('/budget/exercices/EXE-2027/roadmap-capacitaire', 'arch')).json().droits.lisser).toBe(true)
    expect((await h.get('/budget/exercices/EXE-2099/roadmap')).statusCode).toBe(404)
    expect((await h.get('/budget/exercices/xx/roadmap-budget')).statusCode).toBe(400)
    expect((await h.get('/budget/exercices/EXE-2027/roadmap?campagne=T1')).statusCode).toBe(400)
    expect((await h.get('/budget/exercices/EXE-2027/roadmap-capacitaire?campagne=EXE-2028-T1')).statusCode).toBe(400)
  })

  it('Capacité inactive : la vue capacitaire répond extension_inactive, les autres restent servies', async () => {
    const h = await preparer(['architecture', 'budget'])
    expect((await h.get('/budget/exercices/EXE-2027/roadmap-capacitaire')).json().erreur.code).toBe('extension_inactive')
    expect((await h.get('/budget/exercices/EXE-2027/roadmap-budget')).statusCode).toBe(200)
    expect((await h.post('proposerLissageCampagne', { exercice: 'EXE-2027' })).json().erreur.code).toBe('extension_inactive')
  })

  it('lissage : proposition sans écriture ; 403 porteur, décideur, lecteur ; 400 entrée invalide', async () => {
    const h = await preparer()
    const ok = await h.post('proposerLissageCampagne', { exercice: 'EXE-2027' })
    expect(ok.statusCode).toBe(200)
    expect(ok.json().proposition).toBeDefined()
    for (const qui of ['porteur', 'decideur', 'lecteur']) {
      expect((await h.post('proposerLissageCampagne', { exercice: 'EXE-2027' }, qui)).statusCode, qui).toBe(403)
      expect((await h.post('appliquerLissageCampagne', { exercice: 'EXE-2027', decalages: [{ initiative: 'INI-001', empreinte: 'x', de: '2027-T1', a: '2027-T2' }] }, qui)).statusCode, qui).toBe(403)
    }
    expect((await h.post('appliquerLissageCampagne', { exercice: 'EXE-2027', decalages: [] })).statusCode).toBe(400)
    expect((await h.post('proposerLissageCampagne', { exercice: 'EXE-2027', campagne: 'T1' })).statusCode).toBe(400)
    expect((await h.post('proposerLissageCampagne', { exercice: 'EXE-2027', campagne: 'EXE-2027-T2' })).statusCode).toBe(404)
    expect((await h.post('appliquerLissageCampagne', { exercice: 'EXE-2027', decalages: [{ initiative: 'INI-001', empreinte: 'x', de: '2027-T1', a: '2027-T2', en_trop: 1 }] })).statusCode).toBe(400)
    const refus = await h.post('appliquerLissageCampagne', { exercice: 'EXE-2027', decalages: [{ initiative: 'INI-001', empreinte: 'périmée', de: '2027-T1', a: '2027-T2' }] })
    expect(refus.statusCode).toBe(200)
    expect(refus.json().appliquees).toEqual([])
  })

  it('passage : aperçu, ouverture, rejeu sans doublon ; 403 hors architecte ; 404 ; exercice clos refusé', async () => {
    const h = await preparer()
    const apercu = (await h.get('/budget/exercices/EXE-2027/passage', 'lecteur')).json()
    expect(apercu).toMatchObject({ depuis: 'EXE-2027', suivant: 'EXE-2028', etat: 'a_ouvrir' })
    expect((await h.get('/budget/exercices/EXE-2099/passage')).statusCode).toBe(404)
    for (const qui of ['porteur', 'decideur', 'lecteur']) expect((await h.post('ouvrirExerciceSuivant', { exercice: 'EXE-2027', titre: 'Budget 2028' }, qui)).statusCode, qui).toBe(403)
    expect((await h.post('ouvrirExerciceSuivant', { exercice: 'EXE-2027' })).statusCode).toBe(400)
    const r = await h.post('ouvrirExerciceSuivant', { exercice: 'EXE-2027', titre: 'Budget 2028' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ suivant: 'EXE-2028', dejaOuvert: false })
    const suivant = (await h.get('/budget/exercices/EXE-2028')).json()
    expect(suivant.exercice.reprise.depuis).toBe('EXE-2027')
    expect(suivant.reprise.depuis).toBe('EXE-2027')
    expect((await h.get('/budget/exercices/EXE-2027')).json()).toMatchObject({ exercice: { statut: 'clos' }, peutPasser: false })
    const rejeu = await h.post('ouvrirExerciceSuivant', { exercice: 'EXE-2027', titre: 'Budget 2028' })
    expect(rejeu.statusCode).toBe(200)
    expect(rejeu.json().dejaOuvert).toBe(true)
    expect((await h.get('/objets?type=exercice')).json()).toHaveLength(2)
    // L'exercice clos est figé, y compris pour un composant réutilisé (démarrage d'une initiative sur cet exercice).
    const fige = await h.post('definirDemarrage', { id: 'INI-001', exercice: 'EXE-2027', demarrage: '2027-T3' }, 'porteur')
    expect(fige.statusCode).toBe(409)
  })
})

describe('API Budget : budget ventilé CAPEX / OPEX (UX-E04-F21)', () => {
  const LIGNES = [{ libelle: null, nature: 'capex', montant: 3_000_000 }, { libelle: 'Fonctionnement', nature: 'opex', montant: 1_000_000 }]
  const preparer = async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    expect((await h.post('definirParametresExercice', { id: 'EXE-2027', ventilation: true, enveloppeLignes: LIGNES, fraisStructure: 500_000 })).statusCode).toBe(200)
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' }, 'porteur')
    await h.post('definirSousEnveloppes', { id: 'INI-001', sousEnveloppes: [{ montant: 900_000, nature: 'capex', source: 'interne' }, { montant: 300_000, nature: 'opex', source: 'interne' }] }, 'porteur')
    await h.post('definirStatutBudget', { id: 'INI-001', statut: 'engagee' }, 'decideur')
    await h.post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T1', dureeTrimestres: 4 }, 'porteur')
    expect((await h.post('ouvrirCampagne', { exercice: 'EXE-2027', nature: 'annuelle' })).statusCode).toBe(200)
    expect((await h.post('retenirDansCampagne', { id: 'INI-001', campagne: 'EXE-2027-A' })).statusCode).toBe(200)
    return h
  }

  it('saisie : lignes, exclusivité (400), schéma strict, droits ; la lecture rend option, lignes et total', async () => {
    const h = await preparer()
    const lu = await h.get('/budget/exercices/EXE-2027', 'lecteur')
    expect(lu.json().exercice).toMatchObject({ ventilation: true, enveloppe: 4_000_000, enveloppeLignes: LIGNES })
    expect(lu.json().synthese.detail).toMatchObject({ enveloppe: 4_000_000, disponible: 3_500_000 })
    expect((await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 1, enveloppeLignes: LIGNES })).statusCode).toBe(400)
    expect((await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppeLignes: [{ montant: -1 }] })).statusCode).toBe(400)
    expect((await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppeLignes: [{ montant: 1, nature: 'autre' }] })).statusCode).toBe(400)
    expect((await h.post('definirParametresExercice', { id: 'EXE-2027', ventilation: 'oui' })).statusCode).toBe(400)
    expect((await h.post('definirParametresExercice', { id: 'EXE-2027', ventilation: false }, 'lecteur')).statusCode).toBe(403)
    const p = await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', enveloppeLignes: LIGNES })
    expect(p.json().portefeuilles[0]).toMatchObject({ portefeuille: 'digital', enveloppe: 4_000_000, enveloppeLignes: LIGNES })
    expect((await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', enveloppe: 1, enveloppeLignes: LIGNES })).statusCode).toBe(400)
  })

  it('synthèse de l\'annuelle : bandeau.ventilation validé par le schéma, tout rôle ; null pour une campagne de période', async () => {
    const h = await preparer()
    // Budget : CAPEX 3 000, OPEX 1 000 − 500 de frais = 500 ; retenus : build 1 200 (900 capex), reste en dedans, aucun dépassement.
    for (const qui of ['lecteur', 'porteur', 'decideur']) {
      const r = await h.get('/budget/campagnes/EXE-2027-A/synthese', qui)
      expect(r.statusCode).toBe(200)
      expect(r.json().bandeau.ventilation).toEqual({
        budget: { total: 3_500_000, capex: 3_000_000, opex: 500_000 },
        retenus: { total: 1_200_000, capex: 900_000, opex: 300_000 },
        reste: { etat: 'dedans', total: 2_300_000, capex: { etat: 'dedans', montant: 2_100_000 }, opex: { etat: 'dedans', montant: 200_000 } },
        nonRetenues: { total: 0, capex: 0, opex: 0, nombre: 0, nonChiffrees: 0 },
      })
    }
    // Option désactivée : mêmes totaux, capex et opex nuls.
    await h.post('definirParametresExercice', { id: 'EXE-2027', ventilation: false })
    const sans = await h.get('/budget/campagnes/EXE-2027-A/synthese', 'lecteur')
    expect(sans.json().bandeau.ventilation.budget).toEqual({ total: 3_500_000, capex: null, opex: null })
    expect((await h.post('ouvrirCampagne', { exercice: 'EXE-2027', nature: 'periode', debut: 1, dureeTrimestres: 2, portefeuilles: ['digital'] })).statusCode).toBe(200)
    expect((await h.get('/budget/campagnes/EXE-2027-S1/synthese', 'lecteur')).json().bandeau.ventilation).toBeNull()
  })
})

describe('API Budget : calculs de période (F13) et reste à faire (F14)', () => {
  const preparer = async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 3_000_000 })
    await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'digital', enveloppe: 1_600_000 })
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' }, 'porteur')
    await h.post('definirSousEnveloppes', { id: 'INI-001', sousEnveloppes: [{ montant: 1_600_000, nature: 'capex', source: 'interne' }] }, 'porteur')
    await h.post('definirStatutBudget', { id: 'INI-001', statut: 'engagee' }, 'decideur')
    await h.post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T1', dureeTrimestres: 4 }, 'porteur')
    expect((await h.post('ouvrirCampagne', { exercice: 'EXE-2027', nature: 'periode', debut: 1, dureeTrimestres: 2, portefeuilles: ['digital'] })).statusCode).toBe(200)
    expect((await h.post('retenirDansCampagne', { id: 'INI-001', campagne: 'EXE-2027-S1' })).statusCode).toBe(200)
    return h
  }

  it('synthèses : 200 pour tout rôle, schéma validé ; campagne absente 404 ; identifiant invalide 400', async () => {
    const h = await preparer()
    const r = await h.get('/budget/exercices/EXE-2027/syntheses-campagnes', 'lecteur')
    expect(r.statusCode).toBe(200)
    // S1 : base = 1 600 × 2 ÷ 4 = 800 ; retenu = 400 + 400.
    expect(r.json().campagnes).toEqual([expect.objectContaining({ campagne: 'EXE-2027-S1', base: 800_000, retenu: 800_000, ecart: 0 })])
    expect(r.json().atterrissage.portefeuilles[0]).toMatchObject({ portefeuille: 'digital', total: 1_600_000, ecart: 0 })
    const une = await h.get('/budget/campagnes/EXE-2027-S1/synthese', 'porteur')
    expect(une.statusCode).toBe(200)
    expect(une.json().synthese).toMatchObject({ trimestres: ['2027-T1', '2027-T2'] })
    expect((await h.get('/budget/campagnes/EXE-2027-T3/synthese')).statusCode).toBe(404)
    expect((await h.get('/budget/campagnes/EXE-2027-X/synthese')).statusCode).toBe(400)
    expect((await h.get('/budget/exercices/x/syntheses-campagnes')).statusCode).toBe(400)
  })

  it('grille de campagne (F17) : 200 pour tout rôle, schéma validé, tri et affichage en paramètres ; 404, 400', async () => {
    const h = await preparer()
    const r = await h.get('/budget/campagnes/EXE-2027-S1/grille', 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json().blocs[0]).toMatchObject({ base: 800_000, retenu: 800_000, ecart: 0 })
    expect(r.json().blocs[0].groupes[1].lignes[0]).toMatchObject({ initiative: 'INI-001', partPeriode: 800_000, choix: { nature: 'case', coche: true }, modifiable: { choix: false } })
    const t = await h.get('/budget/campagnes/EXE-2027-S1/grille?affichage=portefeuille&tri=build:desc')
    expect(t.json().criteres).toEqual({ affichage: 'portefeuille', tri: { colonne: 'build', sens: 'desc' } })
    expect(t.json().blocs[0].groupes[1].lignes[0].modifiable.choix).toBe(true)
    expect((await h.get('/budget/campagnes/EXE-2027-T3/grille')).statusCode).toBe(404)
    expect((await h.get('/budget/campagnes/EXE-2027-S1/grille?tri=x')).statusCode).toBe(400)
    const f = await h.get('/budget/initiatives/INI-001/fiche-arbitrage?exercice=EXE-2027&campagne=EXE-2027-S1')
    expect(f.json().campagne).toMatchObject({ retenueDans: 'EXE-2027-S1', droits: { retenir: true } })
  })

  it('vue Coût × valeur (UX-E08-F04) : 200 pour tout rôle, schéma validé, filtre en paramètre ; 404, 400', async () => {
    const h = await preparer()
    const r = await h.get('/budget/campagnes/EXE-2027-S1/cout-valeur?portefeuille=digital', 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ campagne: 'EXE-2027-S1', ordrePortefeuilles: expect.arrayContaining(['digital']), seuilValeur: 3, effectifs: { quick_wins: 0, projets_majeurs: 0, petits_gains: 0, a_questionner: 0 } })
    expect(r.json().nonPlacees.map((x: { initiative: string }) => x.initiative)).toContain('INI-001')
    expect((await h.get('/budget/campagnes/EXE-2027-T3/cout-valeur')).statusCode).toBe(404)
    expect((await h.get('/budget/campagnes/EXE-2027-S1/cout-valeur?portefeuille=../x')).statusCode).toBe(400)
  })

  it('reste à faire : aperçu, commande (porteur sur la sienne), refus 400 ; corps inconnu 400 ; lecteur 403', async () => {
    const h = await preparer()
    const a = await h.get('/budget/initiatives/INI-001/reste-a-faire?exercice=EXE-2027&campagne=EXE-2027-S1&resteAFaire=1000000&duree=2', 'lecteur')
    expect(a.statusCode).toBe(200)
    expect(a.json()).toMatchObject({ arrete: '2027-T2', passe: 800_000, coutTotalRevu: 1_800_000, ecart: 200_000, refus: null })
    for (const q of ['resteAFaire=abc', 'duree=0', 'campagne=X']) expect((await h.get(`/budget/initiatives/INI-001/reste-a-faire?exercice=EXE-2027&${q}`)).statusCode, q).toBe(400)
    expect((await h.post('reviserResteAFaire', { id: 'INI-001', exercice: 'EXE-2027', resteAFaire: 1, dureeRestante: 1, inconnu: 1 })).statusCode).toBe(400)
    expect((await h.post('reviserResteAFaire', { id: 'INI-001', exercice: 'EXE-2027', resteAFaire: 1, dureeRestante: 1 }, 'lecteur')).statusCode).toBe(403)
    const refus = await h.post('reviserResteAFaire', { id: 'INI-001', exercice: 'EXE-2027', campagne: 'EXE-2027-S1', resteAFaire: 1, dureeRestante: 9 })
    expect(refus.statusCode).toBe(400)
    expect(refus.json().erreur).toMatchObject({ chemin: 'dureeRestante', detail: 'duree_invalide' })
    await h.poserStatut('INI-001', 'en_realisation')
    const r = await h.post('reviserResteAFaire', { id: 'INI-001', exercice: 'EXE-2027', campagne: 'EXE-2027-S1', resteAFaire: 1_000_000, dureeRestante: 2, featuresLivreesPct: 40, motif: 'Lot 2' }, 'porteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ statut: 'en_realisation', coutTotalAlloue: 1_800_000, resteAFaire: { arrete: '2027-T2', featuresLivreesPct: 40 } })
    expect((await h.post('definirEtalement', { id: 'INI-001', exercice: 'EXE-2027', build: 1_000_000 })).json().erreur).toMatchObject({ detail: 'reste_a_faire_revu' })
  })
})

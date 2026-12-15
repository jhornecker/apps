import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, AssistantFactice, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'
import { lireGrappes } from '../src/agregats.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })

let serveur: FastifyInstance
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const touche = { type: 'touche', cible: 'APP-001', nature: 'modifie' }

const monter = async (assistant?: AssistantFactice): Promise<void> => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  for (const o of [
    Objet.parse({ ...communs, id: 'APP-001', type: 'application', statut: 'actuelle', nature: 'progiciel', hebergement: 'on_premise', criticite: 'haute', titre: 'Gestion des contrats' }),
    Objet.parse({ ...communs, id: 'INI-001', type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'Portail', portefeuille: 'digital', liens: [touche], porteur: 'p.martin' }),
    Objet.parse({ ...communs, id: 'INI-002', type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'ERP', portefeuille: 'digital', liens: [touche] }),
  ]) {
    await depot.ecrire(o, 'a.durand')
    await index.indexer(o)
  }
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }], origines: ['metier'], adherences: { seuil: 2 } }),
      ...(assistant === undefined ? {} : { assistant }),
    },
  })
}

beforeEach(async () => monter())

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

describe('adhérences dans la grappe d\'une initiative (UX-E33-F05)', () => {
  it('la partie adherences rend la paire avec l\'autre initiative, son titre, l\'état et les signaux ; `parmi` ne garde que les paires de l\'initiative', async () => {
    const lecteur = async (chemin: string) => { const r = await get(chemin); return { statut: r.statusCode, corps: r.body } }
    const [g] = JSON.parse(await lireGrappes({ ids: ['INI-002'] }, lecteur)) as { parties: { partie: string; etat: string; donnee?: { adherences: Record<string, unknown>[] } }[] }[]
    const p = g?.parties.find((x) => x.partie === 'adherences')
    expect(p).toMatchObject({ etat: 'ok', donnee: { seuil: 2, adherences: [{ a: 'INI-001', b: 'INI-002', aTitre: 'Portail', bTitre: 'ERP', etat: 'proposee', qualification: null, signaux: [{ code: 'meme_application', elements: ['APP-001'] }] }] } })
  })
})

describe('adhérences (L4-E03)', () => {
  it('GET /adherences rend les paires proposées avec score et signaux, à tout rôle ; 401 sans jeton', async () => {
    for (const qui of ['arch', 'lecteur'] as const) {
      const r = await get('/adherences', qui)
      expect(r.statusCode).toBe(200)
      expect(r.json()).toMatchObject({ seuil: 2, adherences: [{ a: 'INI-001', b: 'INI-002', score: 2, etat: 'proposee', signaux: [{ code: 'meme_application', poids: 2, elements: ['APP-001'] }], qualifiee: null }] })
    }
    expect((await serveur.inject({ method: 'GET', url: '/adherences' })).statusCode).toBe(401)
    expect((await get('/adherences?parmi=../INI-001')).statusCode).toBe(400)
  })

  it('GET /adherences/matrice rend la matrice calculée, filtrable (listes séparées par des virgules) ; filtre mal formé : 400', async () => {
    const r = await get('/adherences/matrice', 'lecteur')
    expect(r.json().assistantActif).toBe(false)
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ total: 2, filtreObligatoire: false, initiatives: [{ id: 'INI-001' }, { id: 'INI-002' }], adherences: [{ score: 2, conflitOuvert: false }], bandeau: { nonQualifiees: 1 } })
    expect((await get('/adherences/matrice?portefeuilles=autre')).json().initiatives).toEqual([])
    expect((await get('/adherences/matrice?statuts=brouillon,en_instruction')).statusCode).toBe(200)
    expect((await get('/adherences/matrice?portefeuilles=../x')).statusCode).toBe(400)
    expect((await get('/adherences/matrice?statuts=inconnu')).statusCode).toBe(400)
    // Portée : « adhérentes » garde les deux initiatives liées, « en difficulté » aucune ; portée inconnue : 400
    expect((await get('/adherences/matrice?portee=adherentes')).json().initiatives.map((i: { id: string }) => i.id)).toEqual(['INI-001', 'INI-002'])
    expect((await get('/adherences/matrice?portee=en_difficulte')).json().initiatives).toEqual([])
    expect((await get('/adherences/matrice?portee=nimporte')).statusCode).toBe(400)
  })

  it('GET /adherences/parametrage rend le seuil et les poids appliqués', async () => {
    expect((await get('/adherences/parametrage', 'lecteur')).json()).toEqual({ parametrage: { seuil: 2, poidsSansRecouvrement: 2, poids: [] } })
  })

  it('POST qualifierAdherence écrit le lien ; entrée invalide refusée (400) ; lecteur refusé (403)', async () => {
    expect((await post('qualifierAdherence', { a: 'INI-001', b: 'INI-002', qualification: 'amitie' })).statusCode).toBe(400)
    expect((await post('qualifierAdherence', { a: 'INI-001', b: 'INI-002', qualification: 'voisinage', extra: 1 })).statusCode).toBe(400)
    expect((await post('qualifierAdherence', { a: 'INI-001', b: 'INI-002', qualification: 'voisinage' }, 'lecteur')).statusCode).toBe(403)
    const r = await post('qualifierAdherence', { a: 'INI-001', b: 'INI-002', qualification: 'voisinage' }, 'porteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ lien: { type: 'adherence', cible: 'INI-002', qualification: 'voisinage', score: 2, qualifiePar: 'p.martin' }, decision: null, adherence: { etat: 'qualifiee' } })
    expect((await get('/adherences')).json().adherences[0]).toMatchObject({ etat: 'qualifiee', qualification: 'voisinage' })
  })

  it('POST proposerQualificationAdherence : sans assistant, proposition nulle', async () => {
    const r = await post('proposerQualificationAdherence', { a: 'INI-001', b: 'INI-002' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ proposition: null, raison: 'assistant_inactif' })
  })

  it('POST genererNoteArbitrage joint la note versionnée à l\'initiative ; réservé à l\'architecte', async () => {
    expect((await post('genererNoteArbitrage', { a: 'INI-001', b: 'INI-002' }, 'porteur')).statusCode).toBe(403)
    expect((await post('genererNoteArbitrage', { a: 'INI-001', b: '../x' })).statusCode).toBe(400)
    const r = await post('genererNoteArbitrage', { a: 'INI-001', b: 'INI-002' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ version: 1, piece: { nom: 'note-arbitrage-INI-001-INI-002-v1.pptx' } })
  })

  it('POST proposerQualificationAdherence : avec assistant, rend la proposition sans rien écrire', async () => {
    await monter(new AssistantFactice([JSON.stringify({ qualification: 'doublon', justification: 'Mêmes applications. Besoin proche.' })]))
    const r = await post('proposerQualificationAdherence', { a: 'INI-001', b: 'INI-002' })
    expect(r.json()).toEqual({ proposition: { qualification: 'doublon', justification: 'Mêmes applications. Besoin proche.', dependance: null }, raison: null })
    expect((await get('/adherences')).json().adherences[0].etat).toBe('proposee')
  })

  it('POST proposerQualificationAdherence : dépendance complète, autre suggestion avec exclusions ; exclusions mal formées : 400', async () => {
    const assistant = new AssistantFactice([JSON.stringify({ qualification: 'dependance', justification: 'Le portail attend l\'ERP.', sens: 'premiere_depend_de_seconde', nature: 'fin_debut', criticite: 'bloquante' })])
    await monter(assistant)
    expect((await get('/adherences/matrice')).json().assistantActif).toBe(true)
    const exclure = [{ qualification: 'conflit' }]
    const r = await post('proposerQualificationAdherence', { a: 'INI-002', b: 'INI-001', exclure })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ proposition: { qualification: 'dependance', justification: 'Le portail attend l\'ERP.', dependance: { sens: 'b_depend_de_a', source: 'INI-001', cible: 'INI-002', nature: 'fin_debut', criticite: 'bloquante' } }, raison: null })
    expect(assistant.demandes[0]?.donnees.find((d) => d.nom === 'exclusions')?.contenu).toBe('- conflit')
    for (const mauvais of [[{ qualification: 'amitie' }], [{ qualification: 'conflit', sens: 'x' }], [{ qualification: 'conflit', id: 'INI-003' }], Array.from({ length: 6 }, () => ({ qualification: 'conflit' }))]) {
      expect((await post('proposerQualificationAdherence', { a: 'INI-001', b: 'INI-002', exclure: mauvais })).statusCode).toBe(400)
    }
    const tout = [{ qualification: 'conflit' }, { qualification: 'doublon' }, { qualification: 'voisinage' }, { qualification: 'dependance' }]
    expect((await post('proposerQualificationAdherence', { a: 'INI-001', b: 'INI-002', exclure: tout })).json()).toEqual({ proposition: null, raison: 'aucune_autre' })
  })
})

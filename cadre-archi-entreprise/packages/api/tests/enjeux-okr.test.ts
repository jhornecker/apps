import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametrageEnjeuxMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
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
      parametrageEnjeux: new ParametrageEnjeuxMemoire({ maxStrategiques: 1 }),
    },
  })
})

const post = (usecase: string, corps: unknown, qui = 'arch') => serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })

describe('enjeux en OKR (API)', () => {
  it('crée, rattache, mesure et lit l’arbre', async () => {
    expect((await post('creerEnjeu', { titre: 'Stratégie', niveau: 'strategique', horizon: 2028 })).statusCode).toBe(200)
    expect((await post('creerEnjeu', { titre: 'Opé', strategique: 'ENJ-01' })).statusCode).toBe(200)
    const kr = await post('ajouterResultatCle', { enjeu: 'ENJ-02', libelle: 'Précision', mode: 'saisi', unite: 'pourcentage', depart: 85, actuel: 91, cible: 97 })
    expect(kr.statusCode).toBe(200)
    expect((await post('modifierResultatCle', { enjeu: 'ENJ-02', resultat: 'KR-1', actuel: 94 })).statusCode).toBe(200)
    const arbre = await serveur.inject({ method: 'GET', url: '/enjeux/arbre', headers: auth('lecteur') })
    expect(arbre.statusCode).toBe(200)
    expect(arbre.json()).toMatchObject({
      maxStrategiques: 1,
      strategiques: [{ code: 'S1', operationnels: [{ code: 'O1.1', resultatsCles: [{ code: 'KR-1', actuel: 94, progression: 75 }] }] }],
      nonRattaches: [],
    })
  })

  it('refuse un stratégique au-delà du plafond (409) et l’écriture à un lecteur (403)', async () => {
    await post('creerEnjeu', { titre: 'A', niveau: 'strategique' })
    const trop = await post('creerEnjeu', { titre: 'B', niveau: 'strategique' })
    expect(trop.statusCode).toBe(409)
    expect(trop.json()).toEqual({ erreur: { code: 'maximum_strategiques_atteint', max: 1 } })
    expect((await post('creerEnjeu', { titre: 'C' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('ajouterResultatCle', { enjeu: 'ENJ-01', libelle: 'x', mode: 'saisi', cible: 3 }, 'lecteur')).statusCode).toBe(403)
  })

  it('refuse en entrée les codes d’affichage, l’ID, la date et la progression d’un résultat clé, et les valeurs non numériques (400)', async () => {
    await post('creerEnjeu', { titre: 'A', niveau: 'strategique' })
    await post('creerEnjeu', { titre: 'O', strategique: 'ENJ-01' })
    expect((await post('creerEnjeu', { titre: 'X', code: 'S2' })).statusCode).toBe(400)
    expect((await post('creerEnjeu', { titre: 'X', strategique: 'S1' })).statusCode).toBe(400)
    const kr = { enjeu: 'ENJ-02', libelle: 'x', mode: 'saisi', cible: 3 }
    for (const intrus of [{ id: 'KR-7' }, { code: 'KR-1' }, { misAJourLe: '2020-01-01' }, { progression: 80 }, { actuel: '12' }, { calcul: { code: 'formule_libre', expression: '1+1' } }]) {
      expect((await post('ajouterResultatCle', { ...kr, ...intrus })).statusCode, JSON.stringify(intrus)).toBe(400)
    }
    expect((await post('ajouterResultatCle', { ...kr, calcul: { code: 'part_applications_etiquette', etiquette: 'x' } })).statusCode).toBe(400)
    expect((await post('modifierResultatCle', { enjeu: 'ENJ-02', resultat: 'O1.1', actuel: 2 })).statusCode).toBe(400)
    expect((await post('retirerResultatCle', { enjeu: 'ENJ-02', resultat: 'KR-1' }, 'lecteur')).statusCode).toBe(403)
  })
})


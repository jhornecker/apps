import { enRequete } from './requete-commande.ts'
import {
  DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'
import { appelerOutil, OUTILS, outilsOfferts, type ContexteOutils } from '../src/outils-catalogue.ts'

// UX-E34 (T4) : tool `valoriser_charge`, lecture seule adossée à GET /daily-rates/valuation. Données fictives.

const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
const PARAM = {
  portefeuilles: [{ code: 'finance', libelle: 'Finance et achats' }, { code: 'digital', libelle: 'Digital' }], origines: ['metier'],
  equipes: [{ code: 'offshore', libelle: 'Équipe Offshore', portefeuille: 'finance', personnes: 3, active: true }],
}
const contexte = (jeton: string, roles: Utilisateur['roles'], provenance: ContexteOutils['provenance'] = 'autre'): ContexteOutils => ({ roles, provenance, reglageAutre: 'lecture', entetes: { authorization: `Bearer ${jeton}` } })

const demarrer = async () => {
  const horloge = new HorlogeFixe('2026-11-30T10:00:00.000Z')
  const pf = new ParametragePortefeuillesMemoire(PARAM)
  const serveur: FastifyInstance = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: pf, ecrivainTjm: pf, extensions: ['architecture', 'budget'], cliches: new DepotDocumentsFigesMemoire(),
    },
  })
  const regler = async (corps: object, usecase = 'definirTjmGlobal') => { expect((await serveur.inject({ ...enRequete(usecase, corps), headers: { authorization: 'Bearer arch' } })).statusCode).toBe(200) }
  return { serveur, regler }
}

describe('tool valoriser_charge (UX-E34 T4)', () => {
  it('est le dernier tool du tableau, nommé verbe_objet, avec une description métier sans écriture', () => {
    const o = OUTILS.at(-1)
    expect(o?.name).toBe('valoriser_charge')
    expect(o?.description).toMatch(/calculé par Cadre/)
    expect(o?.description).toMatch(/tjm_non_renseigne/)
    expect(o?.inputSchema).toMatchObject({ required: ['jours', 'nature'], additionalProperties: false })
  })

  it('est offert à tout rôle, y compris à un client « autre » (la lecture est toujours permise) ; absent sans rôle', async () => {
    const { serveur } = await demarrer()
    for (const [roles, provenance] of [[['architecte'], 'autre'], [['lecteur'], 'autre'], [['lecteur'], 'assistant']] as const) {
      expect(outilsOfferts(serveur, { roles, provenance, reglageAutre: 'lecture' }).map((o) => o.name)).toContain('valoriser_charge')
    }
    expect(outilsOfferts(serveur, { roles: [], provenance: 'autre', reglageAutre: 'lecture' }).map((o) => o.name)).not.toContain('valoriser_charge')
  })

  it('« valorise 120 j au tarif moyen des externes » : TJM externe renseigné, montant calculé par le serveur avec son origine', async () => {
    const { serveur, regler } = await demarrer()
    await regler({ interne: 600, externe: 680 })
    const r = await appelerOutil(serveur, 'valoriser_charge', { jours: 120, nature: 'externe' }, contexte('lecteur', ['lecteur']))
    expect(r).toMatchObject({ erreur: false, statut: 'ok' })
    expect(JSON.parse(r.texte)).toMatchObject({ jours: 120, nature: 'externe', unite: 'EUR', tjm: { valeur: 680, origine: 'global' }, montant: 81_600, origineLibelle: 'TJM externe global' })
  })

  it('une surcharge de portefeuille ou d\'équipe l\'emporte ; le libellé (sans casse ni accents) est accepté ; l\'origine est lisible', async () => {
    const { serveur, regler } = await demarrer()
    await regler({ interne: 600, externe: 680 })
    await regler({ code: 'finance', externe: 700 }, 'definirTjmPortefeuille')
    const pf = await appelerOutil(serveur, 'valoriser_charge', { jours: 10, nature: 'externe', portefeuille: 'finance et achats' }, contexte('arch', ['architecte']))
    expect(JSON.parse(pf.texte)).toMatchObject({ montant: 7000, tjm: { valeur: 700, origine: 'portefeuille' }, origineLibelle: 'TJM externe du portefeuille Finance et achats' })
    await regler({ code: 'offshore', externe: 520 }, 'definirTjmEquipe')
    const eq = await appelerOutil(serveur, 'valoriser_charge', { jours: 10.5, nature: 'externe', equipe: 'offshore' }, contexte('arch', ['architecte']))
    expect(JSON.parse(eq.texte)).toMatchObject({ montant: 5460, tjm: { valeur: 520, origine: 'equipe' }, origineLibelle: "TJM externe de l'équipe Équipe Offshore" })
  })

  it('TJM externe non renseigné : le code tjm_non_renseigne est rendu au modèle, aucun montant, jamais de TJM supposé', async () => {
    const { serveur, regler } = await demarrer()
    await regler({ interne: 600 })
    const r = await appelerOutil(serveur, 'valoriser_charge', { jours: 120, nature: 'externe' }, contexte('lecteur', ['lecteur']))
    expect(r).toEqual({ texte: 'tjm_non_renseigne', erreur: true, statut: 'erreur' })
    // L'interne reste valorisable.
    expect(JSON.parse((await appelerOutil(serveur, 'valoriser_charge', { jours: 120, nature: 'interne' }, contexte('lecteur', ['lecteur']))).texte).montant).toBe(72_000)
  })

  it('portefeuille ou équipe inconnus : code rendu ; arguments invalides refusés avant tout appel', async () => {
    const { serveur } = await demarrer()
    const ctx = contexte('lecteur', ['lecteur'])
    expect((await appelerOutil(serveur, 'valoriser_charge', { jours: 5, nature: 'interne', portefeuille: 'rien' }, ctx)).texte).toBe('portefeuille_inconnu')
    expect((await appelerOutil(serveur, 'valoriser_charge', { jours: 5, nature: 'interne', equipe: 'rien' }, ctx)).texte).toBe('equipe_inconnue')
    for (const args of [{ jours: 0, nature: 'interne' }, { jours: 1.234, nature: 'interne' }, { jours: 100_001, nature: 'interne' }, { jours: 5 }, { jours: 5, nature: 'autre' }, { jours: 5, nature: 'interne', inconnu: 1 }, { jours: '5', nature: 'interne' }]) {
      expect(await appelerOutil(serveur, 'valoriser_charge', args, ctx)).toEqual({ texte: 'arguments_invalides', erreur: true, statut: 'invalide' })
    }
  })

  it('sans rôle : outil inconnu, rien n\'est appelé', async () => {
    const { serveur } = await demarrer()
    const r = await appelerOutil(serveur, 'valoriser_charge', { jours: 5, nature: 'interne' }, contexte('lecteur', []))
    expect(r).toMatchObject({ statut: 'inconnu', erreur: true })
  })
})

import { enRequete } from './requete-commande.ts'
import {
  DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { Extension } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'
import { lireGrappes, type Lecteur } from '../src/agregats.ts'

// UX-E33-F01 : totaux d'une initiative, par la route et par le tool `lire`. Données fictives.
const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] }, decideur: { id: 'c.bernard', roles: ['decideur'] }, porteur: { id: 'm.martin', roles: ['porteur'] }, sansRole: { id: 'x.inconnu', roles: [] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const PARAM = { portefeuilles: [{ code: 'soins', libelle: 'Soins et médico-technique' }, { code: 'finance', libelle: 'Finance' }], origines: ['metier'] }

const demarrer = async (extensions: readonly Extension[] = ['architecture', 'budget']) => {
  const horloge = new HorlogeFixe('2026-11-30T10:00:00.000Z')
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    authentifierMcp: async (j) => UTILISATEURS[j.replace('mcp-', '')],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire({ ...PARAM, equipes: [] }), extensions, cliches: new DepotDocumentsFigesMemoire(),
    },
    mcp: {},
  })
  const post = (usecase: string, corps: unknown, qui = 'arch') => serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  const outil = async (jeton: string, nom: string, args: Record<string, unknown>) => {
    const r = await serveur.inject({ method: 'POST', url: '/mcp', headers: { authorization: `Bearer mcp-${jeton}`, 'content-type': 'application/json' }, payload: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: nom, arguments: args } } })
    const res = r.json<{ result?: { content: { text: string }[]; isError: boolean } }>()
    return JSON.parse(res.result?.content[0]?.text.replace(/^<donnee>|<\/donnee>$/g, '') ?? 'null') as unknown
  }
  return { post, get, outil }
}

/** INI-001 : 480 k€ capex interne + 160 k€ opex externe, accompagnement 15 % des externes (24 k€), portefeuille soins, démarrage 2027-T1 sur 4 trimestres. */
const preparer = async (extensions?: readonly Extension[]) => {
  const h = await demarrer(extensions)
  await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
  await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'soins', enveloppe: 900_000 })
  await h.post('creerInitiative', { titre: 'Dossier patient', categorie: 'evolution', portefeuille: 'soins' }, 'porteur')
  await h.post('definirSousEnveloppes', { id: 'INI-001', sousEnveloppes: [{ libelle: 'Développement', montant: 480_000, nature: 'capex', source: 'interne' }, { montant: 160_000, nature: 'opex', source: 'externe' }] }, 'porteur')
  await h.post('definirRunInitiative', { id: 'INI-001', run: { annuel: 60_000, debut: 'livraison', nature: 'tma' } }, 'porteur')
  await h.post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T1', dureeTrimestres: 4 }, 'porteur')
  return h
}

type Totaux = {
  unite: string; exercice: { id: string; titre: string }; periode: { debut: string; fin: string }; accorde: number | null; capex: number; opex: number; consomme: null; consommeSuivi: boolean
  demande: { total: number; accompagnement: number; sousEnveloppes: { libelle: string; nature: string; montant: number }[] }; statutBudget: { code: string; libelle: string } | null; run: { annuel: number } | null
}

describe('F01 : GET /budget/initiatives/:id/totals', () => {
  it('le total demandé inclut l’accompagnement ; non arbitrée : accordé nul ; exercice par défaut = le plus récent', async () => {
    const h = await preparer()
    const r = await h.get('/budget/initiatives/INI-001/totals', 'porteur')
    expect(r.statusCode).toBe(200)
    const t = r.json<Totaux>()
    expect(t).toMatchObject({ unite: 'EUR', exercice: { id: 'EXE-2027', titre: 'Budget 2027' }, periode: { debut: '2027-T1', fin: '2027-T4' }, accorde: null, consomme: null, consommeSuivi: false, statutBudget: null, run: { annuel: 60_000 } })
    expect(t.demande.total).toBe(664_000)
    expect(t.demande.accompagnement).toBe(24_000)
    expect(t.demande.sousEnveloppes.map((x) => x.libelle)).toEqual(['Développement', 'externe (forfait, centre de services), opex (fonctionnement)'])
    expect(t.capex).toBe(504_000)
    expect(t.opex).toBe(160_000)
  })

  it('arbitrée (engagée) : accordé = coût total alloué, statut avec code et libellé ; exercice demandé explicitement', async () => {
    const h = await preparer()
    await h.post('definirStatutBudget', { id: 'INI-001', statut: 'engagee' }, 'decideur')
    const t = (await h.get('/budget/initiatives/INI-001/totals?exercice=EXE-2027', 'porteur')).json<Totaux>()
    expect(t.accorde).toBe(664_000)
    expect(t.statutBudget).toEqual({ code: 'engagee', libelle: 'engagée' })
    expect((await h.get('/budget/initiatives/INI-001/totals?exercice=EXE-2099', 'porteur')).statusCode).toBe(404)
    expect((await h.get('/budget/initiatives/INI-001/totals?exercice=x', 'porteur')).statusCode).toBe(400)
    expect((await h.get('/budget/initiatives/INI-099/totals', 'porteur')).statusCode).toBe(404)
  })

  it('refus : sans rôle 403 ; extension Budget inactive 422', async () => {
    const h = await preparer()
    expect((await h.get('/budget/initiatives/INI-001/totals', 'sansRole')).statusCode).toBe(403)
    const sans = await demarrer(['architecture'])
    await sans.post('creerInitiative', { titre: 'Dossier patient', categorie: 'evolution' }, 'porteur')
    expect((await sans.get('/budget/initiatives/INI-001/totals', 'porteur')).statusCode).toBe(422)
  })

  it('lire INI- : la partie `totaux` remplace `budget` et sort en ok', async () => {
    const h = await preparer()
    const [g] = await h.outil('arch', 'lire', { ids: ['INI-001'] }) as { parties: { partie: string; etat: string; donnee?: Totaux }[] }[]
    expect(g?.parties.find((p) => p.partie === 'budget')).toBeUndefined()
    expect(g?.parties.find((p) => p.partie === 'totaux')).toMatchObject({ etat: 'ok', donnee: { demande: { total: 664_000 } } })
  })

  it('lire : une route de totaux qui refuse (403) sort `non_autorise`, sans contenu ni compte ; aucun droit n’est décidé dans agregats.ts', async () => {
    const refuse: Lecteur = async (chemin) => (chemin.includes('/totals') ? { statut: 403, corps: '{"erreur":{"code":"non_autorise"}}' } : { statut: 200, corps: '{"objet":{}}' })
    const [ini] = JSON.parse(await lireGrappes({ ids: ['INI-001'] }, refuse)) as { parties: { partie: string; etat: string }[] }[]
    expect(ini?.parties.find((p) => p.partie === 'totaux')).toEqual({ partie: 'totaux', etat: 'non_autorise' })
    expect(ini?.parties.find((p) => p.partie === 'fiche')).toMatchObject({ etat: 'ok' })
  })
})

describe('chercher initiative : coût total, montant accordé, tri par coût (rejeu du 16 décembre, Q30 et Q17)', () => {
  type Liste = { lignes: { id: string; colonnes: { coutTotal?: number | null; montantAccorde?: number | null } }[] }
  const avecDeuxInitiatives = async () => {
    const h = await preparer()
    await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'soins' }, 'porteur')
    await h.post('definirSousEnveloppes', { id: 'INI-002', sousEnveloppes: [{ libelle: 'Développement', montant: 100_000, nature: 'capex', source: 'interne' }] }, 'porteur')
    await h.post('definirDemarrage', { id: 'INI-002', demarrage: '2027-T1', dureeTrimestres: 2 }, 'porteur')
    await h.post('definirStatutBudget', { id: 'INI-001', statut: 'engagee' }, 'decideur')
    return h
  }

  it('chaque ligne porte les chiffres du service des totaux ; accordé nul tant que rien n\'est arbitré', async () => {
    const h = await avecDeuxInitiatives()
    const l = (await h.outil('arch', 'chercher', { agregat: 'initiative' })) as Liste
    const totaux = (id: string) => h.get(`/budget/initiatives/${id}/totals`).then((r) => r.json<Totaux>())
    expect(l.lignes.find((x) => x.id === 'INI-001')?.colonnes).toMatchObject({ coutTotal: (await totaux('INI-001')).demande.total, montantAccorde: 664_000 })
    expect(l.lignes.find((x) => x.id === 'INI-002')?.colonnes).toMatchObject({ coutTotal: 100_000, montantAccorde: null })
  })

  it('tri par coût décroissant, et plage sur le coût', async () => {
    const h = await avecDeuxInitiatives()
    const t = (await h.outil('arch', 'chercher', { agregat: 'initiative', tri: { colonne: 'coutTotal', ordre: 'desc' } })) as Liste
    expect(t.lignes.map((x) => x.id)).toEqual(['INI-001', 'INI-002'])
    const a = (await h.outil('arch', 'chercher', { agregat: 'initiative', tri: { colonne: 'coutTotal', ordre: 'asc' } })) as Liste
    expect(a.lignes.map((x) => x.id)).toEqual(['INI-002', 'INI-001'])
    const p = (await h.outil('arch', 'chercher', { agregat: 'initiative', criteres: { plages: [{ colonne: 'coutTotal', de: '500000' }] } })) as Liste
    expect(p.lignes.map((x) => x.id)).toEqual(['INI-001'])
  })

  it('sans l\'extension Budget, la liste reste lisible sans colonnes de coût', async () => {
    const h = await demarrer(['architecture'])
    await h.post('creerInitiative', { titre: 'Dossier patient', categorie: 'evolution' }, 'porteur')
    const l = (await h.outil('arch', 'chercher', { agregat: 'initiative' })) as Liste
    expect(l.lignes.map((x) => x.id)).toEqual(['INI-001'])
    expect(l.lignes[0]?.colonnes.coutTotal).toBeUndefined()
  })
})

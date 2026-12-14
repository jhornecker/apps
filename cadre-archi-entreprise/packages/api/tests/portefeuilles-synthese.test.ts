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

// UX-E33-F02 : synthèse budgétaire par portefeuille, par les routes et par les tools `lire` / `chercher`. Données fictives.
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

type Synthese = {
  code: string; libelle: string; budget: string; unite: string; enveloppe: number | null; arbitre: number | null; etat: string | null; reste: number | null; depassement: number | null
  exercice: { id: string } | null; initiatives: { statut: string; libelle: string; nombre: number }[]; equipes: { nombre: number } | null
}

describe('F02 : synthèse budgétaire par portefeuille', () => {
  it('libellé, enveloppe, arbitré et reste ; initiatives par statut ; un portefeuille par son code', async () => {
    const h = await preparer()
    await h.post('definirStatutBudget', { id: 'INI-001', statut: 'engagee' }, 'decideur')
    const tous = (await h.get('/portfolios/summaries', 'porteur')).json<Synthese[]>()
    expect(tous.map((p) => p.code)).toEqual(['soins', 'finance'])
    const soins = tous[0]
    expect(soins).toMatchObject({ libelle: 'Soins et médico-technique', unite: 'EUR', budget: 'ok', exercice: { id: 'EXE-2027' }, enveloppe: 900_000, etat: 'dedans', etatLibelle: "dans l'enveloppe" })
    expect(soins?.arbitre).toBeGreaterThan(0)
    expect((soins?.arbitre ?? 0) + (soins?.reste ?? 0)).toBe(900_000)
    expect(soins?.initiatives).toEqual([{ statut: 'brouillon', libelle: 'brouillon', nombre: 1 }])
    expect(tous[1]).toMatchObject({ code: 'finance', budget: 'hors_exercice', enveloppe: null, arbitre: null, initiatives: [] })
    const un = (await h.get('/portfolios/soins/summary?exercice=EXE-2027', 'porteur')).json<Synthese[]>()
    expect(un).toHaveLength(1)
    expect(un[0]?.libelle).toBe('Soins et médico-technique')
    expect((await h.get('/portfolios/inconnu/summary', 'porteur')).statusCode).toBe(404)
  })

  it('dépassement : l’arbitré au-delà de l’enveloppe donne `depasse` et le montant du dépassement', async () => {
    const h = await preparer()
    await h.post('definirParametresPortefeuilleExercice', { id: 'EXE-2027', portefeuille: 'soins', enveloppe: 300_000 })
    await h.post('definirStatutBudget', { id: 'INI-001', statut: 'engagee' }, 'decideur')
    const [soins] = (await h.get('/portfolios/soins/summary', 'porteur')).json<Synthese[]>()
    expect(soins).toMatchObject({ etat: 'depasse', etatLibelle: "au-dessus de l'enveloppe", reste: 0 })
    expect(soins?.depassement).toBe((soins?.arbitre ?? 0) - 300_000)
    expect(soins?.depassement).toBeGreaterThan(0)
  })

  it('extension Budget inactive : le reste est rendu, la partie budget sort `non_autorise` sans chiffre', async () => {
    const h = await demarrer(['architecture'])
    await h.post('creerInitiative', { titre: 'Dossier patient', categorie: 'evolution', portefeuille: 'soins' }, 'porteur')
    const [soins] = (await h.get('/portfolios/summaries', 'porteur')).json<Synthese[]>()
    expect(soins).toMatchObject({ libelle: 'Soins et médico-technique', budget: 'non_autorise', enveloppe: null, arbitre: null, etat: null, exercice: null })
    expect(soins?.initiatives).toEqual([{ statut: 'brouillon', libelle: 'brouillon', nombre: 1 }])
    expect((await h.get('/portfolios/summaries', 'sansRole')).statusCode).toBe(403)
  })

  it('lire PTF:soins rend la synthèse ; PTF inconnu : introuvable', async () => {
    const h = await preparer()
    const [g] = await h.outil('arch', 'lire', { ids: ['PTF:soins'] }) as { id: string; agregat: string; parties: { partie: string; etat: string; donnee?: Synthese[] }[] }[]
    expect(g).toMatchObject({ id: 'PTF:soins', agregat: 'portefeuille' })
    expect(g?.parties[0]).toMatchObject({ partie: 'fiche', etat: 'ok' })
    expect(g?.parties[0]?.donnee?.[0]).toMatchObject({ code: 'soins', libelle: 'Soins et médico-technique', enveloppe: 900_000 })
    expect(await h.outil('arch', 'lire', { ids: ['PTF:inconnu'] })).toEqual([{ id: 'PTF:inconnu', etat: 'introuvable' }])
  })

  it('lire PTF: : une synthèse refusée (403) sort `non_autorise`, sans contenu ; aucun droit n’est décidé dans agregats.ts', async () => {
    const refuse: Lecteur = async () => ({ statut: 403, corps: '{"erreur":{"code":"non_autorise"}}' })
    const [ptf] = JSON.parse(await lireGrappes({ ids: ['PTF:soins'] }, refuse)) as { parties: unknown[] }[]
    expect(ptf?.parties).toEqual([{ partie: 'fiche', etat: 'non_autorise' }])
  })

  it('chercher portefeuille : une ligne par portefeuille, retrouvée par son libellé (titre)', async () => {
    const h = await preparer()
    const r = await h.outil('arch', 'chercher', { agregat: 'portefeuille', criteres: { egalite: { titre: 'soins et médico-technique' } } }) as { total: number; lignes: { id: string; titre: string; statut: string; colonnes: Record<string, unknown> }[] }
    expect(r.total).toBe(1)
    expect(r.lignes[0]).toMatchObject({ id: 'PTF:soins', titre: 'Soins et médico-technique', statut: 'dedans', colonnes: { enveloppe: 900_000 } })
    const tous = await h.outil('arch', 'chercher', { agregat: 'portefeuille' }) as { total: number }
    expect(tous.total).toBe(2)
  })
})

describe('lire EXE : total unique de l\'exercice calculé par le serveur (rejeu du 14 décembre)', () => {
  type Total = {
    exercice: { id: string }; enveloppeGlobale: number | null; disponible: number | null; enveloppesPortefeuilles: number | null; reserveNonAffectee: number | null
    arbitre: number; engage: number; projete: number; etat: string; resteAAffecter: number | null; sommeRestesPortefeuilles: number | null; definitions: Record<string, string>
  }
  it('disponible = enveloppe − frais − run existant ; il dépasse la somme des enveloppes de portefeuille de la réserve ; reste à affecter = disponible − arbitré', async () => {
    const h = await preparer()
    await h.post('definirParametresExercice', { id: 'EXE-2027', enveloppe: 2_000_000, fraisStructure: 100_000, runExistant: 200_000 })
    await h.post('definirStatutBudget', { id: 'INI-001', statut: 'engagee' }, 'decideur')
    const t = (await h.get('/budget/fiscal-years/EXE-2027/summary', 'porteur')).json<Total>()
    expect(t).toMatchObject({ exercice: { id: 'EXE-2027' }, enveloppeGlobale: 2_000_000, enveloppesPortefeuilles: 900_000, etat: 'dedans', etatLibelle: "dans l'enveloppe" })
    expect(t.disponible).toBe(2_000_000 - 100_000 - 200_000 - 0)
    expect(t.reserveNonAffectee).toBe((t.disponible ?? 0) - 900_000)
    expect(t.arbitre).toBe(t.engage + t.projete)
    expect(t.arbitre).toBeGreaterThan(0)
    expect(t.resteAAffecter).toBe((t.disponible ?? 0) - t.arbitre)
    // Même chiffre que la synthèse du portefeuille : une seule source.
    const [soins] = (await h.get('/portfolios/soins/summary', 'porteur')).json<Synthese[]>()
    expect(soins?.arbitre).toBe(t.arbitre)
    expect(t.definitions['disponible']).toContain('réserve')
    // `lire EXE-2027` rend le total en première partie.
    const [g] = await h.outil('arch', 'lire', { ids: ['EXE-2027'] }) as { parties: { partie: string; etat: string; donnee?: Total }[] }[]
    expect(g?.parties.find((x) => x.partie === 'synthese')).toMatchObject({ etat: 'ok', donnee: { disponible: t.disponible, arbitre: t.arbitre } })
  })
  it('extension Budget inactive : refusé, sans chiffre', async () => {
    const h = await demarrer(['architecture'])
    expect((await h.get('/budget/fiscal-years/EXE-2027/summary', 'porteur')).statusCode).toBe(422)
  })
})

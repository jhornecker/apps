import { enRequete } from './requete-commande.ts'
import {
  AleatoireFixe, AssistantFactice, ConnaissanceMemoire, DepotConversationsMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, JournalIaMemoire,
  NotificationMemoire, ParametrageNotificationsMemoire, ParametragePortefeuillesMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type TourScripte, type Utilisateur,
} from '@cadre/application'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurCsv, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// UX-E13-L5 (n° 23) : la chaîne **réelle** d'un tableau déposé (csv, xlsx) : lecture par `LecteurCsv` et `LecteurXlsx`, fichier d'arbitrage écrit par `EcrivainXlsx`, redéposé et relu,
// jusqu'à la confirmation. Données fictives ; le référentiel, les conversations et le paramétrage sont en mémoire.

const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] } }
const auth = { authorization: 'Bearer arch' }
const b64 = (o: Uint8Array | string): string => Buffer.from(o).toString('base64')

const COLONNES = JSON.stringify({ colonnes: [
  { rang: 1, role: 'identifiant', champ: null }, { rang: 2, role: 'champ', champ: 'priorite' }, { rang: 3, role: 'champ', champ: 'valeurMetier' }, { rang: 4, role: 'champ', champ: 'portefeuille' },
] })
const lire = (fichier: string): TourScripte => ({ appels: [{ nom: 'preparer_masse_source', entree: { source: { genre: 'document', fichier } } }] })

const demarrer = async (tours: readonly TourScripte[]) => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const assistant = new AssistantFactice([COLONNES], true, tours)
  const conversations = new DepotConversationsMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }], origines: ['metier'] })
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), preparation: new ZonePreparationMemoire(),
      lecteur: new LecteurXlsx(), lecteurCsv: new LecteurCsv(), ecrivain: new EcrivainXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), assistant, traces: new JournalIaMemoire(),
      rendu: new RenduFactice(), notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      conversationnel: assistant, conversations, connaissance: new ConnaissanceMemoire(), aleatoire: new AleatoireFixe(), portefeuilles, ecrivainPortefeuilles: portefeuilles,
    },
  })
  const post = (url: string, payload: unknown) => serveur.inject({ ...enRequete(url, payload), headers: auth })
  const get = (url: string) => serveur.inject({ method: 'GET', url, headers: auth })
  const initiatives = async (n: number): Promise<void> => {
    for (let i = 0; i < n; i++) await post('/commandes/creerInitiative', { titre: `Initiative ${String(i + 1)}`, categorie: 'evolution', portefeuille: 'digital' })
  }
  const creer = async (): Promise<string> => (await post('/commandes/creerConversation', {})).json<{ id: string }>().id
  const deposer = async (conversation: string, nom: string, contenu: Uint8Array | string): Promise<void> => {
    const r = await post('/commandes/deposerFichierChat', { conversation, nom, contenuBase64: b64(contenu) })
    expect(r.statusCode).toBe(200)
  }
  const ecrire = async (conversation: string, texte = 'Voici le tableau') => post('/chat/messages', { conversation, texte })
  const conv = async (id: string) => conversations.lire('a.durand', id as never)
  const valeur = async (id: string): Promise<Record<string, unknown>> => {
    const l = await depot.lire(id as never)
    return l.ok ? (l.valeur as unknown as Record<string, unknown>) : {}
  }
  return { post, get, creer, deposer, ecrire, conv, valeur, initiatives, depot, portefeuilles }
}

type Vue = { propositions: { id: string; jeton: string | null; statut: string; masse: { alertes: { code: string }[]; origine: { source: { arbitrage: string; depuisArbitrage: boolean; comptes: Record<string, number> } } } }[] }

const csv = (lignes: readonly string[]): string => ['ID;Priorité;Valeur métier;Portefeuille', ...lignes].join('\n')

describe('csv de bout en bout', () => {
  it('lit un csv déposé (windows-1252 accepté), applique les lignes sûres et laisse les autres sans correspondance', async () => {
    const a = await demarrer([lire('F1')])
    await a.initiatives(3)
    const id = await a.creer()
    await a.deposer(id, 'suivi.csv', csv(['INI-001;p1;4;digital', 'INI-002;p2;5;digital', 'INI-003;p1;3;digital', 'INI-777;p1;3;digital']))
    expect((await a.ecrire(id)).statusCode).toBe(200)
    const vue = (await a.get(`/chat/conversations/${id}`)).json<Vue>()
    const p = vue.propositions[0]
    expect(p?.masse.origine.source).toMatchObject({ arbitrage: 'aucun', depuisArbitrage: false, comptes: { lues: 4, sures: 3, sansCorrespondance: 1, problemes: 0, ignorees: 0 } })
    expect((await a.post('/commandes/confirmerMasse', { conversation: id, proposition: 'PRO-1', jeton: p?.jeton })).json()).toMatchObject({ statut: 'executee', masse: { bilan: { appliquees: 3 } } })
    expect(await a.valeur('INI-001')).toMatchObject({ priorite: 'p1' })
    expect(await a.valeur('INI-002')).toMatchObject({ priorite: 'p2' })
  })
})

describe('fichier d’arbitrage redéposé, avec les lecteurs et l’écrivain xlsx réels', () => {
  it('appliquer, créer la valeur, un identifiant invisible, une ligne ajoutée : seules les lignes du fichier sont reprises', async () => {
    const a = await demarrer([lire('F1'), lire('F2')])
    await a.initiatives(30)
    const id = await a.creer()
    // 21 lignes sûres, 6 valeurs illisibles, 3 portefeuilles inconnus (une décision), un identifiant qui n'existe pas : 7 décisions, donc un fichier.
    await a.deposer(id, 'suivi.csv', csv([
      'INI-001;p1;4;digital', 'INI-002;p1;4;digital', 'INI-003;p1;4;digital',
      ...[4, 5, 6, 7, 8, 9].map((n) => `INI-00${String(n)};p1;bof;digital`),
      ...[10, 11, 12].map((n) => `INI-0${String(n)};p1;4;Nouveau PF`),
      ...Array.from({ length: 18 }, (_, i) => `INI-0${String(13 + i)};p1;4;digital`),
      'INI-777;p1;4;digital',
    ]))
    const rr = await a.ecrire(id)
    expect(rr.statusCode).toBe(200)
    const vue = (await a.get(`/chat/conversations/${id}`)).json<Vue>()
    const premiere = vue.propositions[0]
    expect(premiere?.masse.origine.source).toMatchObject({ arbitrage: 'fichier', comptes: { lues: 31, sures: 21, problemes: 9, sansCorrespondance: 1, decisions: 7, lignesFichier: 10 } })

    // Le fichier à modifier : un vrai classeur xlsx, relu par le lecteur réel.
    const telecharge = await a.get(`/chat/conversations/${id}/propositions/PRO-1/arbitrage.xlsx`)
    expect(telecharge.statusCode).toBe(200)
    expect(telecharge.headers['content-disposition']).toContain("filename*=UTF-8''arbitrage-suivi.xlsx")
    const lu = new LecteurXlsx().lire(new Uint8Array(telecharge.rawPayload))
    if (!lu.ok) throw new Error('xlsx illisible')
    const classeur = lu.valeur
    expect(classeur.feuilles.map((f) => f.nom)).toEqual(['arbitrage_initiative', 'listes', 'lisez-moi'])
    const feuille = classeur.feuilles[0]
    expect(feuille?.lignes[0]).toEqual(['ligne', 'id', 'titre', 'priorite', 'valeurMetier', 'portefeuille', 'probleme', 'decision'])
    expect(String(feuille?.lignes[1]?.[4])).toContain('Valeur métier')
    expect(feuille?.lignes).toHaveLength(2 + 10)
    // Les lignes sans objet sont en fin de feuille, décision « ignorer » d'office, avec leur texte.
    expect(String(feuille?.lignes.at(-1)?.[6])).toBe('Aucun objet de cet ID ou de ce nom dans Cadre')
    expect(feuille?.lignes.at(-1)?.[7]).toBe('ignorer')
    // Les listes donnent les décisions et les valeurs permises ; le « lisez-moi » garde les comptes et la lecture.
    expect(classeur.feuilles[1]?.lignes.slice(1, 4).map((l) => l[0])).toEqual(['appliquer', 'ignorer', 'creer_valeur'])
    expect(JSON.stringify(classeur.feuilles[2]?.lignes)).toContain('Lignes à arbitrer')
    expect(JSON.stringify(classeur.feuilles[2]?.lignes)).toContain('TAB-1')

    // « oui » : les trois lignes sûres sont appliquées une fois, avant le redépôt.
    await a.post('/commandes/confirmerMasse', { conversation: id, proposition: 'PRO-1', jeton: premiere?.jeton })
    const versionsAvant = (await a.depot.versions('INI-001' as never)).length

    // L'utilisateur tranche.
    // Copie modifiable : les lignes lues sont en lecture seule.
    const lignes: (string | number | boolean | null)[][] = (feuille?.lignes ?? []).map((l) => [...l])
    const rangDe = (n: number): number => lignes.findIndex((l, i) => i >= 2 && l[1] === `INI-00${String(n)}`)
    const decision = lignes[0]?.indexOf('decision') ?? -1
    const iValeur = lignes[0]?.indexOf('valeurMetier') ?? -1
    for (const n of [4, 5]) { const l = lignes[rangDe(n)]; if (l) { l[iValeur] = 4; l[decision] = 'appliquer' } }
    const l6 = lignes[rangDe(6)]; if (l6) l6[decision] = 'ignorer'
    const l7 = lignes[rangDe(7)]; if (l7) l7[decision] = 'appliquer'
    // INI-008 : aucune décision. INI-009 : un identifiant qui n'est pas visible.
    const l9 = lignes[rangDe(9)]; if (l9) { l9[1] = 'INI-778'; l9[decision] = 'appliquer' }
    for (const n of [10, 11, 12]) {
      const l = lignes.find((x, i) => i >= 2 && x[1] === `INI-0${String(n)}`)
      if (l) l[decision] = n === 12 ? 'ignorer' : 'creer_valeur'
    }
    // Une ligne ajoutée à la main, sans numéro de ligne : l'identifiant la désigne.
    lignes.push([null, 'INI-002', null, 'p2', null, null, null, 'appliquer'])
    const ecrit = new EcrivainXlsx().ecrire({ feuilles: [{ ...(feuille ?? { nom: 'arbitrage_initiative', lignes: [] }), lignes }, ...classeur.feuilles.slice(1)] })
    await a.deposer(id, 'arbitre.xlsx', ecrit)
    expect((await a.ecrire(id, 'Voilà le fichier arbitré')).statusCode).toBe(200)

    const apres = (await a.get(`/chat/conversations/${id}`)).json<Vue>()
    const seconde = apres.propositions.find((p) => p.id === 'PRO-2')
    expect(seconde?.masse.origine.source).toMatchObject({
      depuisArbitrage: true, arbitrage: 'aucun',
      comptes: { lues: 11, sures: 5, problemes: 2, sansCorrespondance: 1, ignorees: 3 },
    })
    const stocke = await a.conv(id)
    expect(stocke?.propositions.find((p) => p.id === 'PRO-2')?.masse?.lignes.map((l) => l.cible).toSorted()).toEqual(['INI-002', 'INI-004', 'INI-005', 'INI-010', 'INI-011'])
    // Une nouvelle lecture sans modèle ; la valeur à créer est une correspondance retenue, le préalable est posé.
    expect(stocke?.tableaux.at(-1)).toMatchObject({ depuisArbitrage: true, modele: null, versionPrompt: null })
    expect(stocke?.propositions.find((p) => p.id === 'PRO-2')?.prealables).toMatchObject([{ genre: 'creer_portefeuille', libelle: 'Nouveau PF' }])
    // Rien n'est créé avant le « oui ».
    expect((await a.portefeuilles.lire()).parametrage.portefeuilles.map((p) => p.libelle)).not.toContain('Nouveau PF')

    const confirme = await a.post('/commandes/confirmerMasse', { conversation: id, proposition: 'PRO-2', jeton: apres.propositions.find((p) => p.id === 'PRO-2')?.jeton })
    expect(confirme.json()).toMatchObject({ statut: 'executee', masse: { bilan: { appliquees: 5 } } })
    expect(await a.valeur('INI-004')).toMatchObject({ wsjf: { valeurMetier: 4 } })
    expect(await a.valeur('INI-002')).toMatchObject({ priorite: 'p2' })
    expect((await a.portefeuilles.lire()).parametrage.portefeuilles.map((p) => p.libelle)).toContain('Nouveau PF')
    expect(await a.valeur('INI-010')).toMatchObject({ portefeuille: 'nouveau_pf' })
    // Les lignes sûres déjà appliquées n'ont pas été réécrites par le redépôt (INI-001 : une seule version de plus, celle du « oui »).
    expect((await a.depot.versions('INI-001' as never)).length).toBe(versionsAvant)
  })
})

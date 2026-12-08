import { Conversation } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, LecteurDocumentsMemoire, resumeCorrespondances } from '../src/index.ts'
import { masquerTableau } from '../src/chat/tableau/texte.ts'
import { tableauDepuisFeuille, tableauDepuisTexteBrut } from '../src/chat/tableau/lire-tableau.ts'
import { monde } from './outils.ts'

// UX-E13-L5, non-fuite (A9) : jamais une cellule d'un tableau vers le modèle de conversation. Données fictives.

const T = '2026-12-08T10:00:00.000Z'
const CELLULES = ['Jean Dupont', 'Marie Curie', 'Paul Secret', 'INI-001', 'INI-004', '100 k€', '400 k€']
const TABLEAU = 'ID;Budget;Porteur\nINI-001;100 k€;Jean Dupont\nINI-002;200 k€;Marie Curie\nINI-003;300 k€\nINI-004;400 k€;Paul Secret'

const demarrer = () => {
  const m = monde(['architecte'], 'a.durand')
  const assistant = new AssistantFactice(['ok'], true, [{ texte: 'ok' }, { texte: 'ok' }])
  const conversations = new DepotConversationsMemoire()
  const deps = { ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() }
  return { assistant, conversations, cas: composerUseCases(deps as never) }
}
const nouvelle = async (e: ReturnType<typeof demarrer>): Promise<string> => {
  const r = await e.cas.creerConversation()
  return r.ok ? r.valeur.id : ''
}
const envoyer = async (e: ReturnType<typeof demarrer>, conversation: string, texte: string): Promise<void> => {
  const pret = await e.cas.envoyerMessage({ conversation, texte })
  if (pret.ok) await pret.valeur.executer(() => undefined)
}
const aucuneCellule = (texte: string): void => {
  for (const c of CELLULES) expect(texte).not.toContain(c)
}

describe('un document texte qui contient un tableau', () => {
  it('collage.txt : le tableau ne part jamais en clair, la prose oui, la source reste lisible par le code', async () => {
    const e = demarrer()
    const id = await nouvelle(e)
    const octets = LecteurDocumentsMemoire.octetsDe({ format: 'txt', passages: [{ repere: '§ 1', texte: `Voici mes projets de l'année :\n${TABLEAU}\nMerci d'avance.` }] })
    const depot = await e.cas.deposerFichierChat({ conversation: id, nom: 'collage.txt', contenu: octets })
    expect(depot.ok).toBe(true)
    await envoyer(e, id, 'Que contient le fichier ?')
    const bloc = e.assistant.demandesTours[0]?.donnees.find((d) => d.nom === 'fichier_1')?.contenu ?? ''
    expect(bloc).toContain('Voici mes projets')
    expect(bloc).toContain('Merci d\'avance')
    expect(bloc).toContain('tableau lu par Cadre, non transmis')
    aucuneCellule(bloc)
    aucuneCellule(JSON.stringify([e.assistant.demandesTours[0]?.donnees, e.assistant.demandesTours[0]?.messages]))
    // Le code, lui, relit toujours le tableau complet.
    const stocke = await e.conversations.lire('a.durand', id)
    expect(stocke?.fichiers[0]?.passages[0]?.texte).toContain('Paul Secret')
  })

  it('un document sans tableau part comme avant', async () => {
    const e = demarrer()
    const id = await nouvelle(e)
    const octets = LecteurDocumentsMemoire.octetsDe({ format: 'md', passages: [{ repere: '§ Cible', texte: 'Le portail partenaires est une initiative.' }] })
    await e.cas.deposerFichierChat({ conversation: id, nom: 'note.md', contenu: octets })
    await envoyer(e, id, 'Résume')
    expect(e.assistant.demandesTours[0]?.donnees.find((d) => d.nom === 'fichier_1')?.contenu).toContain('[§ Cible] Le portail partenaires')
  })
})

describe('un message qui colle un tableau', () => {
  it('est marqué `tableauMasque` pour le client et masqué dans la copie du modèle ; un message ordinaire ne l\'est pas', async () => {
    const e = demarrer()
    const id = await nouvelle(e)
    await envoyer(e, id, `Mets à jour :\n${TABLEAU}`)
    await envoyer(e, id, 'Merci')
    const vue = await e.cas.lireConversation({ id })
    expect(vue.ok && vue.valeur.messages.filter((m) => m.role === 'utilisateur').map((m) => (m.role === 'utilisateur' ? m.tableauMasque : null))).toEqual([true, false])
    const tour = e.assistant.demandesTours.at(-1)
    aucuneCellule(JSON.stringify(tour?.messages))
    expect(JSON.stringify(tour?.messages)).toContain('[tableau collé')
  })
})

describe('resumeCorrespondances : jamais une cellule', () => {
  const base = { id: 'CNV-0123456789ab', proprietaire: 'a.durand', titre: 't', creeLe: T, modifieLe: T, enCours: null, fichiers: [] }
  const corr = (surcharge: object) => ({
    id: 'COR-1', type: 'initiative', champ: 'portefeuille', brut: 'Digitalisation-Secrete', famille: 'parametrable', parametre: 'portefeuilles',
    objet: { type: 'initiative', id: 'INI-001', titre: 'Portail' }, proche: null, existantes: [{ code: 'finance', nombre: null }],
    creation: { possible: true, raison: null, code: 'digit', libelle: 'Libelle-Secret' }, occurrences: 1, statut: 'retenue', choix: { genre: 'creer' }, creeLe: T, ...surcharge,
  })
  it('une correspondance portée par plusieurs lignes ne rend ni brut ni libellé de création', () => {
    const r = resumeCorrespondances(Conversation.parse({ ...base, messages: [], correspondances: [corr({ occurrences: 3 })] })) ?? ''
    expect(r).toContain('COR-1 (portefeuille)')
    expect(r).not.toMatch(/Secret/)
  })
  it('dans une conversation où un tableau a été lu, une valeur absente des messages visibles est masquée', () => {
    const tableaux = [{ id: 'TAB-1', genre: 'texte_colle', fichier: null, message: 0, nom: null, feuille: null, type: 'initiative', empreinte: 'e', lignes: 1, profils: [], colonnes: [], questions: [], depuisArbitrage: false, modele: null, versionPrompt: null, creeLe: T }]
    const r = resumeCorrespondances(Conversation.parse({
      ...base, tableaux, correspondances: [corr({ statut: 'en_attente', choix: null })],
      messages: [{ role: 'utilisateur', date: T, texte: `Mets à jour :\nID;Portefeuille\nINI-001;Digitalisation-Secrete\nINI-002;Finance`, fichiers: [], contexte: null, tableau: 'TAB-0' }],
    }), masquerTableau) ?? ''
    expect(r).toContain('COR-1 (portefeuille) : question posée')
    expect(r).not.toMatch(/Secret/)
  })
  it('une valeur que l\'utilisateur a écrite lui-même reste citée', () => {
    const r = resumeCorrespondances(Conversation.parse({
      ...base, correspondances: [corr({ brut: 'Digital' })],
      messages: [{ role: 'utilisateur', date: T, texte: 'Mets INI-001 dans Digital', fichiers: [], contexte: null, tableau: null }],
    })) ?? ''
    expect(r).toContain('"Digital" (initiative, portefeuille)')
  })
})

describe('lecture des en-têtes (jamais une cellule envoyée comme en-tête)', () => {
  it('une liste de noms sans en-têtes n\'a pas de première ligne prise pour en-tête', () => {
    const r = tableauDepuisTexteBrut('Préparé par;Jean Dupont\nMarie Curie;Digital\nPaul Secret;Finance\nJean Dupont;Finance')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.sansEntetes).toBe(true)
    expect(r.valeur.entetes.every((x) => x === '')).toBe(true)
    expect(r.valeur.lignes).toHaveLength(4)
  })
  it('de vrais en-têtes sont gardés', () => {
    const r = tableauDepuisTexteBrut('ID;Budget;Porteur\nINI-001;100;Jean\nINI-002;200;Marie')
    expect(r.ok && r.valeur.entetes).toEqual(['ID', 'Budget', 'Porteur'])
  })
  it('un en-tête égal à une valeur de sa colonne est vidé, même quand la ligne reste crédible', () => {
    const feuille = { nom: 'Projets', lignes: [['Projet', 'Équipe', 'Digital', 'Phase'], ['Alpha', 'Bravo', 'Digital', 'x'], ['Charlie', 'Delta', 'Echo', 'y']] }
    const r = tableauDepuisFeuille(feuille as never)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.entetes).toEqual(['Projet', 'Équipe', '', 'Phase'])
  })
  it('une ligne dont les cellules sont des valeurs des lignes suivantes n\'est pas un en-tête', () => {
    const feuille = { nom: 'Projets', lignes: [['Alpha', 'Digital'], ['Alpha', 'Digital'], ['Bravo', 'Finance'], ['Charlie', 'Digital']] }
    const r = tableauDepuisFeuille(feuille as never)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.sansEntetes).toBe(true)
    expect(r.valeur.entetes).toEqual(['', ''])
  })
})

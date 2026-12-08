import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, LecteurDocumentsMemoire } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E13-L5, non-fuite (A9) : jamais une cellule d'un tableau vers le modèle de conversation. Données fictives.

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


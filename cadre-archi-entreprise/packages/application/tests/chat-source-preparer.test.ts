import { describe, expect, it } from 'vitest'
import { AssistantFactice, AleatoireFixe, composerUseCases, DepotConversationsMemoire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { initiative, jouer, PARAMETRAGE, type Env } from './chat-masse-outils.ts'
import { monde } from './outils.ts'

// UX-E13-L5 : `preparer_masse_source` de bout en bout (adaptateurs en mémoire, assistant factice scripté).

const COLONNES = JSON.stringify({ colonnes: [{ rang: 1, role: 'identifiant', champ: null }, { rang: 2, role: 'champ', champ: 'priorite' }, { rang: 3, role: 'champ', champ: 'valeurMetier' }] })
const appel = (entree: unknown = { source: { genre: 'texte_colle', message: 0 } }) => ({ appels: [{ nom: 'preparer_masse_source', entree }] })

// Classeur en mémoire : les octets sont le JSON du classeur (les adaptateurs xlsx ont leurs propres tests).
const enOctets = (v: unknown): Uint8Array => Uint8Array.from(JSON.stringify(v).replaceAll(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`), (ch) => ch.charCodeAt(0))
const ECRIVAIN = { ecrire: (c: unknown) => enOctets(c) }
const LECTEUR = { lire: (o: Uint8Array) => ({ ok: true as const, valeur: JSON.parse(String.fromCharCode(...o)) as never }) }

const demarrerSource = (reponses: string[], tours = [appel()], lecteur: unknown = LECTEUR): Env => {
  const m = monde(['architecte'], 'a.durand')
  const assistant = new AssistantFactice(reponses, true, tours)
  const conversations = new DepotConversationsMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire(PARAMETRAGE)
  const diagnostics: Record<string, unknown>[] = []
  const deps = { ...m.deps, ecrivain: ECRIVAIN, lecteur, portefeuilles, ecrivainPortefeuilles: portefeuilles, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe(), diagnostic: (e: Record<string, unknown>) => { diagnostics.push(e) } }
  return { m, assistant, conversations, portefeuilles, diagnostics, cas: composerUseCases(deps as never), utilisateur: 'a.durand' } as unknown as Env
}

const TABLEAU = 'Mets à jour :\nID;Priorité;Valeur métier\nINI-101;p1;4\nINI-102;p2;5\nINI-103;p3;3\nINI-999;p1;2'

describe('preparer_masse_source', () => {
  it('dépôt refusé : le chat donne la raison du tableau libre (trop de colonnes), pas celle du gabarit de collecte (formule)', async () => {
    // Lecture stricte (gabarit de collecte) : refus « formule » ; lecture en valeur en cache (tableau libre) : refus « taille ».
    const lecteur = { lire: (_o: Uint8Array, opt?: { formules?: string }) => ({ ok: false as const, erreur: { code: 'import_refuse', raison: opt?.formules === 'valeur_en_cache' ? 'taille' : 'formule' } }) }
    const e = demarrerSource([], [], lecteur)
    const conv = await e.cas.creerConversation()
    if (!conv.ok) throw new Error('conversation')
    const depose = await e.cas.deposerFichierChat({ conversation: conv.valeur.id, nom: 'large.xlsx', contenu: new Uint8Array([1, 2, 3]) })
    expect(depose).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison: 'taille' } })
  })

  it('lit un tableau collé, classe les lignes et range une proposition de source', async () => {
    const e = demarrerSource([COLONNES])
    for (const n of [101, 102, 103]) await e.m.poser(initiative(n))
    const r = await jouer(e, TABLEAU)
    expect(r.retour.ok).toBe(true)
    const p = r.stocke?.propositions.at(-1)
    expect(p?.masse?.origine.genre).toBe('source')
    if (p?.masse?.origine.genre !== 'source') return
    const s = p.masse.origine.source
    expect(s.comptes.lues).toBe(4)
    expect(s.comptes.sures).toBe(3)
    expect(s.comptes.sansCorrespondance).toBe(1)
    expect(s.arbitrage).toBe('aucun')
    // Le modèle n'a reçu que des comptes et des codes : ni titre ni identifiant.
    const brut = JSON.stringify(r.retour)
    expect(brut).not.toContain('INI-101')
    expect(brut).not.toContain('Initiative fictive')
  })

  it('l’appel au modèle d’analyse ne porte aucune cellule', async () => {
    const e = demarrerSource([COLONNES])
    for (const n of [101, 102, 103]) await e.m.poser(initiative(n))
    await jouer(e, TABLEAU)
    const envoye = JSON.stringify(e.assistant.demandes)
    expect(envoye).not.toContain('INI-101')
    expect(envoye).not.toContain('p1;4')
  })

  it('un objet invisible est sans correspondance, jamais refusé', async () => {
    const e = demarrerSource([COLONNES])
    await e.m.poser(initiative(101))
    const r = await jouer(e, 'ID;Priorité;Valeur métier\nINI-101;p1;4\nINI-777;p1;4\nINI-778;p2;3')
    const p = r.stocke?.propositions.at(-1)
    if (p?.masse?.origine.genre !== 'source') throw new Error('source attendue')
    expect(p.masse.origine.source.comptes.sansCorrespondance).toBe(2)
    expect(p.masse.lignes.some((l) => l.issue === 'refusee')).toBe(false)
  })

  const gros = (mauvaises: number): string => {
    const l = ['ID;Priorité;Valeur métier']
    for (let i = 0; i < 40; i++) l.push(`INI-${String(101 + i)};p1;${i < mauvaises ? 'bof' : '4'}`)
    return l.join('\n')
  }
  const poserSerie = async (e: Env): Promise<void> => { for (let i = 0; i < 40; i++) await e.m.poser(initiative(101 + i)) }

  it('seuil : 5 décisions se règlent dans le chat, une question à la fois', async () => {
    const e = demarrerSource([COLONNES])
    await poserSerie(e)
    const r = await jouer(e, gros(5))
    expect(r.stocke?.tableaux.at(-1)?.questions).toHaveLength(1)
    expect(r.stocke?.propositions).toHaveLength(0)
    expect(r.bruts.some((b) => b.type === 'question_tableau' || JSON.stringify(b).includes('question_tableau'))).toBe(true)
  })

  it('seuil : 6 décisions donnent un fichier à compléter, sans question de ligne', async () => {
    const e = demarrerSource([COLONNES])
    await poserSerie(e)
    const r = await jouer(e, gros(6))
    expect(r.stocke?.tableaux.at(-1)?.questions).toHaveLength(0)
    const p = r.stocke?.propositions.at(-1)
    if (p?.masse?.origine.genre !== 'source') throw new Error('source attendue')
    expect(p.masse.origine.source.arbitrage).toBe('fichier')
    expect(p.masse.origine.source.comptes.problemes).toBe(6)
    expect(p.masse.origine.source.comptes.sures).toBe(34)
  })

  it('une réponse cliquée est retenue par le code, sans appel au modèle, et la question suivante est posée', async () => {
    const e = demarrerSource([COLONNES])
    await poserSerie(e)
    const r1 = await jouer(e, gros(5))
    const q1 = r1.stocke?.tableaux.at(-1)?.questions[0]
    const lecture = r1.stocke?.tableaux.at(-1)?.id ?? ''
    expect(q1?.choix.map((c) => c.cle)).toEqual(['ignorer_champ', 'ignorer_ligne'])
    const toursAvant = e.assistant.demandesTours.length
    const pret = await e.cas.envoyerMessage({ conversation: r1.id, texte: 'Ignorer la valeur', reponseQuestion: { lecture, question: q1?.id ?? '', choix: 'ignorer_champ' } as never })
    expect(pret.ok).toBe(true)
    if (pret.ok) await pret.valeur.executer(() => undefined)
    expect(e.assistant.demandesTours.length).toBe(toursAvant)
    const apres = await e.conversations.lire('a.durand', r1.id)
    const t = apres?.tableaux.at(-1)
    expect(t?.questions[0]?.reponse).toBe('ignorer_champ')
    expect(t?.questions).toHaveLength(2)
  })

  it('une clé qui n’est pas un choix de la question est refusée', async () => {
    const e = demarrerSource([COLONNES])
    await poserSerie(e)
    const r1 = await jouer(e, gros(5))
    const t = r1.stocke?.tableaux.at(-1)
    const pret = await e.cas.envoyerMessage({ conversation: r1.id, texte: 'x', reponseQuestion: { lecture: t?.id ?? '', question: t?.questions[0]?.id ?? '', choix: 'inventee' } as never })
    expect(pret.ok).toBe(false)
  })

  it('fichier d’arbitrage : écrit seulement les lignes à problème, relu au redépôt sans appel au modèle', async () => {
    const e = demarrerSource([COLONNES], [appel(), appel({ source: { genre: 'document', fichier: 'F1' } })])
    await poserSerie(e)
    const r1 = await jouer(e, gros(6))
    const pro = r1.stocke?.propositions.at(-1)?.id ?? ''
    const fichier = await e.cas.telechargerArbitrage({ id: r1.id, proposition: pro })
    expect(fichier.ok).toBe(true)
    if (!fichier.ok) return
    const classeur = JSON.parse(String.fromCharCode(...fichier.valeur.octets)) as { feuilles: { nom: string; lignes: unknown[][] }[] }
    expect(classeur.feuilles.map((f) => f.nom)).toEqual(['arbitrage_initiative', 'listes', 'lisez-moi'])
    const feuille = classeur.feuilles[0]
    // Clés (ligne 1), libellés (ligne 2), puis une ligne par problème.
    expect(feuille?.lignes).toHaveLength(8)
    expect(feuille?.lignes[0]).toEqual(['ligne', 'id', 'titre', 'priorite', 'valeurMetier', 'probleme', 'decision'])
    expect(feuille?.lignes[2]?.[4]).toBe('bof')
    expect(feuille?.lignes[2]?.[5]).toBe('Valeur illisible : « bof »')
    expect(classeur.feuilles[2]?.lignes.at(-1)).toEqual(['lecture', r1.stocke?.tableaux.at(-1)?.id])
    // L'utilisateur tranche : corrige trois valeurs et ignore les trois autres.
    const iDecision = (feuille?.lignes[0] ?? []).indexOf('decision')
    const iValeur = (feuille?.lignes[0] ?? []).indexOf('valeurMetier')
    for (const [i, l] of (feuille?.lignes ?? []).slice(2).entries()) {
      l[iDecision] = i < 3 ? 'appliquer' : 'ignorer'
      if (i < 3) l[iValeur] = 4
    }
    const depose = await e.cas.deposerFichierChat({ conversation: r1.id, nom: 'arbitre.xlsx', contenu: enOctets(classeur) })
    expect(depose.ok).toBe(true)
    const toursAvant = e.assistant.demandesTours.length
    const demandesAvant = e.assistant.demandes.length
    const r2 = await jouer(e, 'Voilà le fichier arbitré', { conv: r1.id })
    expect(e.assistant.demandesTours.length).toBe(toursAvant + 1)
    expect(e.assistant.demandes.length).toBe(demandesAvant)
    const p = r2.stocke?.propositions.at(-1)
    if (p?.masse?.origine.genre !== 'source') throw new Error('source attendue')
    const s = p.masse.origine.source
    expect(s.depuisArbitrage).toBe(true)
    expect(s.arbitrage).toBe('aucun')
    // Seules les lignes du fichier sont reprises : les 34 lignes sûres ne sont ni relues ni réécrites.
    expect(s.comptes).toMatchObject({ lues: 6, sures: 3, ignorees: 3, problemes: 0, sansCorrespondance: 0 })
    expect(p.masse.lignes.map((l) => l.cible)).toEqual(['INI-101', 'INI-102', 'INI-103'])
    // Une nouvelle lecture, sans modèle, rangée à côté de l'ancienne.
    const lectures = r2.stocke?.tableaux ?? []
    expect(lectures).toHaveLength(2)
    expect(lectures.at(-1)).toMatchObject({ depuisArbitrage: true, modele: null, versionPrompt: null, fichier: 'F1' })
  })

  it('une colonne sensible n’est jamais envoyée au modèle ni utilisée', async () => {
    const e = demarrerSource([COLONNES])
    for (const n of [101, 102, 103]) await e.m.poser(initiative(n))
    const r = await jouer(e, 'ID;Priorité;Valeur métier;Contact\nINI-101;p1;4;jean.dupont@exemple.fr\nINI-102;p2;5;marie.martin@exemple.fr\nINI-103;p3;3;paul.durand@exemple.fr')
    const envoye = JSON.stringify(e.assistant.demandes)
    expect(envoye).not.toContain('Contact')
    expect(envoye).not.toContain('exemple.fr')
    const t = r.stocke?.tableaux.at(-1)
    expect(t?.colonnes.find((c) => c.rang === 4)?.raison).toBe('colonne_sensible')
    expect(JSON.stringify(r.stocke?.tableaux)).not.toContain('exemple.fr')
  })
})

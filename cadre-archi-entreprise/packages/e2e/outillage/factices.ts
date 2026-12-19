import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'

/**
 * Services factices du banc, sur le poste, sans aucun appel sortant :
 * - **AssistantFactice HTTP** : un fournisseur « compatible OpenAI » (`POST /v1/chat/completions`) scripté. L'API garde son adaptateur
 *   `openai` réel ; seul le modèle est remplacé par des réponses déterministes, choisies d'après le dernier message de l'utilisateur.
 * - **Miroir endoflife.date** : `GET /api/all.json` et `GET /api/<produit>.json` pour quelques produits connus ; tout autre produit : 404.
 */

type Message = { role: string; content?: string | null; tool_calls?: unknown[] }
type Appel = { nom: string; entree: unknown }

const ids = (texte: string): string[] => [...new Set(texte.match(/\b[A-Z]{2,3}-\d{2,4}\b/g) ?? [])]

/** Texte propre de l'utilisateur : le premier message porte les données délimitées (contexte, page) avant une ligne vide. */
const texteUtilisateur = (m: Message | undefined): string => (m?.content ?? '').split('\n\n').at(-1)?.trim() ?? ''

/** Script du modèle : un tour d'outils pour une demande reconnue, sinon un texte. */
export const scriptModele = (messages: readonly Message[]): { texte?: string; appels?: Appel[] } => {
  const dernier = messages.at(-1)
  if (dernier?.role === 'tool') {
    const contenu = dernier.content ?? ''
    if (contenu.includes('"objets_proches"')) {
      // Des objets proches existent : le script crée quand même (doublons vus), comme le ferait l'utilisateur après la question.
      const precedent = [...messages].reverse().find((m) => m.role === 'assistant' && Array.isArray(m.tool_calls))
      const appel = (precedent?.tool_calls?.[0] ?? {}) as { function?: { name?: string; arguments?: string } }
      if (appel.function?.name === 'proposer_creation') {
        const entree = JSON.parse(appel.function.arguments ?? '{}') as Record<string, unknown>
        return { appels: [{ nom: 'proposer_creation', entree: { ...entree, doublonsVus: true } }] }
      }
    }
    if (contenu.includes('"ok":false') || contenu.includes('"erreur"')) return { texte: 'Je ne prépare aucune modification : la demande ne peut pas être appliquée telle quelle.' }
    return { texte: 'La proposition est prête. Je confirme ?' }
  }
  const texte = texteUtilisateur([...messages].reverse().find((m) => m.role === 'user'))
  const titres = [...texte.matchAll(/«\s*([^»]+?)\s*»/g)].map((m) => m[1] ?? '')
  if (/^crée/i.test(texte) && titres.length > 0) {
    return {
      appels: [{
        nom: 'proposer_creation',
        entree: { objets: titres.map((titre, i) => ({ cle: `o${String(i + 1)}`, type: 'initiative', champs: { titre, categorie: 'evolution', portefeuille: 'digital' } })) },
      }],
    }
  }
  const cibles = ids(texte)
  if (/ne rien changer/i.test(texte)) return { texte: 'Entendu, je ne prépare aucune modification.' }
  if (cibles.length >= 2) {
    const segment = { genre: 'liste', ids: cibles }
    const priorite = /priorit[ée]\s+(P[1-4])/i.exec(texte)
    if (priorite !== null) return { appels: [{ nom: 'proposer_masse', entree: { segment, changements: [{ champ: 'priorite', valeur: priorite[1] }] } }] }
    const demarrage = /d[ée]marrage\b.*?\b(T[1-4]\s+\d{4})/i.exec(texte)
    if (demarrage !== null) return { appels: [{ nom: 'proposer_masse', entree: { segment, changements: [{ champ: 'demarrage', valeur: demarrage[1] }] } }] }
    if (/d[ée]cale/i.test(texte)) return { appels: [{ nom: 'proposer_masse', entree: { segment, changements: [{ champ: 'demarrage', regle: { genre: 'decalage', trimestres: 1 } }] } }] }
    const tag = /tag\s+«\s*([^»]+?)\s*»/i.exec(texte)
    if (tag !== null) return { appels: [{ nom: 'proposer_masse', entree: { segment, changements: [{ champ: 'tags', valeur: tag[1] }], mode: 'ajouter' } }] }
    const portefeuille = /portefeuille\s+(\S+)/i.exec(texte)
    if (portefeuille !== null) return { appels: [{ nom: 'proposer_masse', entree: { segment, changements: [{ champ: 'portefeuille', valeur: portefeuille[1]?.replace(/[.,;]$/, '') }] } }] }
  }
  return { texte: 'Je n\'ai pas compris la demande.' }
}

const reponseModele = (corps: { messages?: Message[] }) => {
  const { texte, appels } = scriptModele(corps.messages ?? [])
  const message = appels === undefined
    ? { role: 'assistant', content: texte ?? '' }
    : { role: 'assistant', content: null, tool_calls: appels.map((a, i) => ({ id: `appel_${String(Date.now())}_${String(i)}`, type: 'function', function: { name: a.nom, arguments: JSON.stringify(a.entree) } })) }
  return { model: 'factice', choices: [{ message, finish_reason: appels === undefined ? 'stop' : 'tool_calls' }], usage: { prompt_tokens: 0, completion_tokens: 0 } }
}

/** Produits connus du miroir endoflife : quelques cycles fixes, dates lointaines pour ne pas dépendre du jour. */
export const PRODUITS_ENDOFLIFE: Readonly<Record<string, readonly Record<string, unknown>[]>> = {
  postgresql: [
    { cycle: '17', releaseDate: '2024-09-26', eol: '2029-11-08', latest: '17.2' },
    { cycle: '12', releaseDate: '2019-10-03', eol: '2024-11-14', latest: '12.22' },
  ],
  nodejs: [
    { cycle: '22', releaseDate: '2024-04-24', eol: '2027-04-30', support: '2025-10-21', lts: '2024-10-29', latest: '22.12.0' },
    { cycle: '16', releaseDate: '2021-04-20', eol: '2023-09-11', support: '2022-10-18', lts: '2021-10-26', latest: '16.20.2' },
  ],
}

const lireCorps = async (req: IncomingMessage): Promise<string> => {
  const morceaux: Buffer[] = []
  for await (const m of req) morceaux.push(m as Buffer)
  return Buffer.concat(morceaux).toString('utf8')
}

const envoyer = (res: ServerResponse, statut: number, corps: unknown): void => {
  res.writeHead(statut, { 'content-type': 'application/json' })
  res.end(JSON.stringify(corps))
}

export const demarrerFactices = async (port: number): Promise<Server> => {
  const serveur = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (req.method === 'POST' && url.pathname === '/v1/chat/completions') {
        envoyer(res, 200, reponseModele(JSON.parse(await lireCorps(req)) as { messages?: Message[] }))
        return
      }
      if (req.method === 'GET' && url.pathname === '/api/all.json') {
        envoyer(res, 200, Object.keys(PRODUITS_ENDOFLIFE))
        return
      }
      const produit = /^\/api\/([a-z0-9._-]+)\.json$/.exec(url.pathname)?.[1]
      if (req.method === 'GET' && produit !== undefined && PRODUITS_ENDOFLIFE[produit] !== undefined) {
        envoyer(res, 200, PRODUITS_ENDOFLIFE[produit])
        return
      }
      envoyer(res, 404, { erreur: 'inconnu' })
    })().catch(() => envoyer(res, 500, { erreur: 'factice' }))
  })
  await new Promise<void>((ok, ko) => {
    serveur.once('error', ko)
    serveur.listen(port, '127.0.0.1', () => ok())
  })
  return serveur
}

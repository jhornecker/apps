import { getRouterParam, readRawBody, sendStream, setResponseHeader, setResponseStatus } from 'h3'
import type { H3Event } from 'h3'
import { construireEntetesAmont, delaiAmont, enteteTelechargement, erreurAmont, estFlux, limiteCorps, reponseEstFlux, urlAmont } from '../bff/proxy'

/** Proxy BFF → API : l'API n'est jamais jointe par le navigateur ; le jeton d'accès est ajouté ici. */
export default defineEventHandler(async (event) => {
  const bff = useBff()
  const req = versRequeteBff(event)
  const refus = await bff.controlerEcriture(req)
  if (refus !== undefined) {
    setResponseStatus(event, refus.statut)
    return refus.corps
  }
  const acces = await bff.jetonPourApi(req)
  if (acces === undefined) {
    setResponseStatus(event, 401)
    return { erreur: 'non_authentifie' }
  }
  const cible = urlAmont(useRuntimeConfig().apiUrl, getRouterParam(event, 'chemin') ?? '', req.url.search)
  if (cible === undefined) {
    setResponseStatus(event, 400)
    return { erreur: 'chemin_invalide' }
  }
  const chemin = getRouterParam(event, 'chemin') ?? ''
  const config = useRuntimeConfig()
  const LIMITE = limiteCorps(chemin, config.documentsTailleMax, config.importTailleMax)
  if (Number(req.entete('content-length') ?? 0) > LIMITE) {
    setResponseStatus(event, 413)
    return { erreur: 'corps_trop_grand' }
  }
  const corps = ['GET', 'HEAD'].includes(event.method) ? undefined : await readRawBody(event, false)
  if (corps !== undefined && corps.length > LIMITE) {
    setResponseStatus(event, 413)
    return { erreur: 'corps_trop_grand' }
  }
  const flux = estFlux(event.method, chemin)
  // Le chat répond en flux : il garde la connexion de longues minutes, avec son propre délai. Si le navigateur part, l'amont est abandonné
  // côté BFF ; l'API, elle, mène le tour à terme et l'enregistre (reprise par la lecture de la conversation).
  const client = new AbortController()
  if (flux) event.node.res.on('close', () => { if (!event.node.res.writableFinished) client.abort() })
  const delai = delaiAmont(config, event.method, chemin, flux)
  let reponse: Response
  try {
    reponse = await fetch(cible, {
      method: event.method,
      headers: construireEntetesAmont(req.entete, acces.jeton),
      ...(corps === undefined ? {} : { body: new Uint8Array(corps) }),
      redirect: 'manual',
      signal: flux ? AbortSignal.any([AbortSignal.timeout(delai), client.signal]) : AbortSignal.timeout(delai),
    })
  } catch (e) {
    // API arrêtée, mauvais port ou délai : une réponse claire au front, pas une exception non gérée.
    const panne = erreurAmont(e)
    console.error(JSON.stringify({ evenement: panne.code, cause: panne.cause }))
    setResponseStatus(event, panne.statut)
    return { erreur: { code: panne.code } }
  }
  if (reponse.status === 401) await bff.terminerSession(req)
  return relayer(event, reponse, flux)
})

/** Relaie la réponse amont : flux d'événements du chat par morceaux, sinon le corps entier avec son type et son nom de téléchargement. */
const relayer = async (event: H3Event, reponse: Response, flux: boolean) => {
  setResponseStatus(event, reponse.status)
  setResponseHeader(event, 'cache-control', 'no-store')
  const type = reponse.headers.get('content-type')
  if (flux && reponse.body !== null && reponseEstFlux(reponse.status, type)) {
    setResponseHeader(event, 'content-type', 'text/event-stream; charset=utf-8')
    setResponseHeader(event, 'cache-control', 'no-store, no-transform')
    setResponseHeader(event, 'x-accel-buffering', 'no')
    return sendStream(event, reponse.body)
  }
  if (type !== null) setResponseHeader(event, 'content-type', type)
  const telechargement = enteteTelechargement(reponse.headers.get('content-disposition'))
  if (telechargement !== undefined) setResponseHeader(event, 'content-disposition', telechargement)
  return new Uint8Array(await reponse.arrayBuffer())
}

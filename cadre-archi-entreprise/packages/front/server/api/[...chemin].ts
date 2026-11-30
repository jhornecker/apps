import { getRouterParam, readRawBody, setResponseHeader, setResponseStatus } from 'h3'
import { construireEntetesAmont, enteteTelechargement, erreurAmont, limiteCorps, urlAmont } from '../bff/proxy'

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
  const LIMITE = limiteCorps(getRouterParam(event, 'chemin') ?? '', useRuntimeConfig().documentsTailleMax, useRuntimeConfig().importTailleMax)
  if (Number(req.entete('content-length') ?? 0) > LIMITE) {
    setResponseStatus(event, 413)
    return { erreur: 'corps_trop_grand' }
  }
  const corps = ['GET', 'HEAD'].includes(event.method) ? undefined : await readRawBody(event, false)
  if (corps !== undefined && corps.length > LIMITE) {
    setResponseStatus(event, 413)
    return { erreur: 'corps_trop_grand' }
  }
  const config = useRuntimeConfig()
  const delaiAmont = event.method === 'POST' && (getRouterParam(event, 'chemin') ?? '').startsWith('commandes/') ? Number(config.delaiCommandesMs) : Number(config.delaiApiMs)
  let reponse: Response
  try {
    reponse = await fetch(cible, {
      method: event.method,
      headers: construireEntetesAmont(req.entete, acces.jeton),
      ...(corps !== undefined ? { body: new Uint8Array(corps) } : {}),
      redirect: 'manual',
      signal: AbortSignal.timeout(delaiAmont),
    })
  } catch (e) {
    // API arrêtée, mauvais port ou délai : une réponse claire au front, pas une exception non gérée.
    const panne = erreurAmont(e)
    console.error(JSON.stringify({ evenement: panne.code, cause: panne.cause }))
    setResponseStatus(event, panne.statut)
    return { erreur: { code: panne.code } }
  }
  if (reponse.status === 401) await bff.terminerSession(req)
  setResponseStatus(event, reponse.status)
  setResponseHeader(event, 'cache-control', 'no-store')
  const type = reponse.headers.get('content-type')
  if (type !== null) setResponseHeader(event, 'content-type', type)
  const telechargement = enteteTelechargement(reponse.headers.get('content-disposition'))
  if (telechargement !== undefined) setResponseHeader(event, 'content-disposition', telechargement)
  return new Uint8Array(await reponse.arrayBuffer())
})

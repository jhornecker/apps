import { getRouterParam, readRawBody, setResponseHeader, setResponseStatus } from 'h3'
import { construireEntetesAmont, urlAmont } from '../bff/proxy'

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
  const corps = ['GET', 'HEAD'].includes(event.method) ? undefined : await readRawBody(event, false)
  const reponse = await fetch(cible, {
    method: event.method,
    headers: construireEntetesAmont(req.entete, acces.jeton),
    ...(corps !== undefined ? { body: new Uint8Array(corps) } : {}),
    redirect: 'manual',
  })
  setResponseStatus(event, reponse.status)
  setResponseHeader(event, 'cache-control', 'no-store')
  const type = reponse.headers.get('content-type')
  if (type !== null) setResponseHeader(event, 'content-type', type)
  return new Uint8Array(await reponse.arrayBuffer())
})

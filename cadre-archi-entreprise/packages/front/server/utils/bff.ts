import { getCookie, getRequestHeader, getRequestURL, type H3Event } from 'h3'
import { creerBff, type Bff, type ReponseBff, type RequeteBff } from '../bff/bff'
import { lireConfigurationBff } from '../bff/config'
import { creerClientOidc } from '../bff/oidc'
import { MagasinSessionsMemoire } from '../bff/sessions'

let instance: Bff | undefined

/** Compose le BFF au premier appel ; lève `ErreurConfigurationBff` si un paramètre manque (voir plugins/demarrage). */
export const useBff = (): Bff => {
  if (instance === undefined) {
    const config = lireConfigurationBff(process.env)
    const maintenantS = (): number => Math.floor(Date.now() / 1000)
    const magasin = new MagasinSessionsMemoire()
    setInterval(() => magasin.purger(maintenantS()), 60_000).unref()
    instance = creerBff({ config, oidc: creerClientOidc(config, maintenantS), magasin, maintenantS })
  }
  return instance
}

export const versRequeteBff = (event: H3Event): RequeteBff => ({
  methode: event.method,
  url: getRequestURL(event),
  cookie: (nom) => getCookie(event, nom),
  entete: (nom) => getRequestHeader(event, nom),
})

/** Écrit la réponse du BFF : statut, en-têtes, cookies bruts (déjà sérialisés), corps JSON. */
export const repondre = (event: H3Event, r: ReponseBff): unknown => {
  event.node.res.statusCode = r.statut
  for (const [nom, valeur] of Object.entries(r.entetes)) event.node.res.setHeader(nom, valeur)
  if (r.cookies.length > 0) event.node.res.setHeader('set-cookie', [...r.cookies])
  return r.corps === undefined ? '' : r.corps
}

import { setResponseHeaders } from 'h3'
import { enTetesSecurite } from '../bff/securite'

/** En-têtes de sécurité sur toutes les réponses du BFF (pages, auth, proxy). Le mode développement n'assouplit que la CSP. */
export default defineEventHandler((event) => {
  setResponseHeaders(event, enTetesSecurite(process.env['CADRE_URL_PUBLIQUE']?.startsWith('https:') === true, import.meta.dev))
})

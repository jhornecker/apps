/**
 * Diagnostic de l'annuaire Entra du hub : rejoue les appels Graph du hub, un par un, et affiche pour chacun le code HTTP et le
 * code d'erreur Graph. N'affiche JAMAIS le jeton, le secret ni d'adresse (seulement des comptes).
 *   node --env-file=.env --experimental-strip-types scripts/diagnostic-annuaire.ts <client_id de l'appli du client> [domaine]
 */
import { readFileSync } from 'node:fs'
import { assertionClient, lireCertificat } from '../src/annuaire/assertion.ts'

const [appId, domaine] = process.argv.slice(2)
const tenant = process.env['CADRE_HUB_ENTRA_TENANT']
const clientId = process.env['CADRE_HUB_ENTRA_CLIENT_ID']
const secret = process.env['CADRE_HUB_ENTRA_CLIENT_SECRET']
const cheminCertificat = process.env['CADRE_HUB_ENTRA_CERTIFICAT']
if (appId === undefined || tenant === undefined || clientId === undefined || (secret === undefined && cheminCertificat === undefined)) {
  console.error('Usage : node --env-file=.env --experimental-strip-types scripts/diagnostic-annuaire.ts <client_id> [domaine]  (CADRE_HUB_ENTRA_* requis : secret ou certificat)')
  process.exit(1)
}
const pointJeton = `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`
// Même identification que le hub : certificat (assertion signée) si CADRE_HUB_ENTRA_CERTIFICAT, sinon secret.
const identification: Record<string, string> = cheminCertificat !== undefined
  ? { client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer', client_assertion: assertionClient(lireCertificat(readFileSync(cheminCertificat, 'utf8')), clientId, pointJeton, Math.floor(Date.now() / 1000)) }
  : { client_secret: secret ?? '' }
const GRAPH = 'https://graph.microsoft.com/v1.0'
const codeErreur = (corps: unknown): string => {
  const e = (corps as { error?: { code?: string; message?: string } } | undefined)?.error
  return e === undefined ? '' : ` ${e.code ?? ''} : ${(e.message ?? '').slice(0, 200)}`
}
const jetonRep = await fetch(pointJeton, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, ...identification, scope: 'https://graph.microsoft.com/.default' }),
})
const jetonCorps = (await jetonRep.json()) as { access_token?: string; error?: string; error_description?: string }
if (jetonCorps.access_token === undefined) {
  console.log(`0. Jeton Graph : ÉCHEC HTTP ${String(jetonRep.status)} ${jetonCorps.error ?? ''} ${(jetonCorps.error_description ?? '').split('\n')[0]}`)
  process.exit(1)
}
const roles = (JSON.parse(Buffer.from(jetonCorps.access_token.split('.')[1] ?? '', 'base64url').toString()) as { roles?: string[] }).roles ?? []
console.log(`0. Jeton Graph (${cheminCertificat !== undefined ? 'certificat' : 'secret'}) : OK, droits d'application présents dans le jeton : ${roles.length > 0 ? roles.join(', ') : 'AUCUN (consentement non accordé ?)'}`)
const reduits = !roles.includes('AppRoleAssignment.ReadWrite.All')
if (reduits) console.log('   -> MODE DROITS RÉDUITS (sans AppRoleAssignment.ReadWrite.All) : les rôles ne s\'attribuent que sur les applis dont le hub est PROPRIÉTAIRE (étape 1b).')
const appel = async (etape: string, chemin: string, avance = false): Promise<unknown> => {
  const r = await fetch(`${GRAPH}${chemin}`, { headers: { authorization: `Bearer ${jetonCorps.access_token ?? ''}`, ...(avance ? { consistencylevel: 'eventual' } : {}) } })
  const corps = (await r.json().catch(() => undefined)) as unknown
  console.log(`${etape} : HTTP ${String(r.status)}${r.ok ? ' OK' : codeErreur(corps)}`)
  return r.ok ? corps : undefined
}
const sp = (await appel('1. Appli du client (servicePrincipals)', `/servicePrincipals?$filter=appId eq '${appId}'&$select=id,appRoles`)) as { value?: { id: string; appRoles: { value: string }[] }[] } | undefined
const principal = sp?.value?.[0]
if (sp !== undefined && principal === undefined) console.log('   -> aucune appli avec ce client_id dans le tenant')
if (principal !== undefined) {
  console.log(`   -> rôles d'application : ${principal.appRoles.map((r) => r.value).join(', ') || 'AUCUN'}`)
  // 1b. Le hub est-il propriétaire du principal de service de l'appli ? (condition des droits réduits : appli créée par le hub, ou hub ajouté comme propriétaire)
  const hub = (await appel('1b. Principal de service du hub', `/servicePrincipals(appId='${clientId}')?$select=id`)) as { id?: string } | undefined
  const proprietaires = (await appel('1b. Propriétaires du principal de service du client', `/servicePrincipals/${principal.id}/owners?$select=id`)) as { value?: { id: string }[] } | undefined
  if (hub?.id !== undefined && proprietaires?.value !== undefined) {
    const proprietaire = proprietaires.value.some((o) => o.id === hub.id)
    console.log(`   -> le hub ${proprietaire ? 'EST' : 'N\'EST PAS'} propriétaire${!proprietaire && reduits ? ' : en droits réduits, l\'attribution de rôles sera refusée (ajouter le hub comme propriétaire, voir README)' : ''}`)
  }
  const a = (await appel('2. Attributions de rôles (appRoleAssignedTo)', `/servicePrincipals/${principal.id}/appRoleAssignedTo?$top=100`)) as { value?: unknown[] } | undefined
  if (a?.value !== undefined) console.log(`   -> ${String(a.value.length)} attribution(s)`)
}
if (domaine !== undefined) {
  const d = domaine.replace(/'/g, "''")
  const u = (await appel('3. Comptes du domaine (users, requête avancée)', `/users?$filter=endsWith(mail,'@${d}') or endsWith(mail,'.${d}')&$select=id&$count=true&$top=100`, true)) as { value?: unknown[] } | undefined
  if (u?.value !== undefined) console.log(`   -> ${String(u.value.length)} compte(s)`)
}

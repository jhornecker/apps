/**
 * Adaptateur `entra-external-id` : le port `Annuaire` sur Microsoft Graph v1.0 (tenant Entra External ID).
 *
 * IDENTITÉ DU HUB. Application du tenant, authentification par SECRET CLIENT (client credentials) ; tenant, client_id et secret
 * sont lus en variables d'environnement (CADRE_HUB_ENTRA_*) et ne sont JAMAIS journalisés ni renvoyés dans une erreur.
 * Droits d'application (consentement administrateur) : User.ReadWrite.All (lire et créer des comptes), Application.Read.All
 * (retrouver le principal de service du client et ses rôles, appel 1),
 * AppRoleAssignment.ReadWrite.All (attribuer des rôles d'application) et, depuis UX-E15-F10,
 * Application.ReadWrite.OwnedBy (créer l'application d'un client et la modifier ou la supprimer : le hub en devient propriétaire
 * et ne peut toucher QUE celles-là ; il ne peut pas non plus donner le consentement, voir la fiche du client). Ces droits valent pour TOUT l'annuaire : c'est la raison
 * d'être du hub (une stack compromise ne les détient pas) ; le hub borne chaque appel à l'application du client appelant.
 *
 * APPELS GRAPH UTILISÉS (base https://graph.microsoft.com/v1.0)
 *   0. POST https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token   grant_type=client_credentials,
 *        scope=https://graph.microsoft.com/.default  -> access_token (mis en cache jusqu'à 60 s avant l'expiration)
 *   1. GET  /servicePrincipals?$filter=appId eq '{client_id}'&$select=id,appRoles
 *        -> le principal de service de l'application du client (id) et ses rôles d'application (id, value). Les `value` des rôles
 *           d'application portent le NOM des rôles Cadre : architecte, decideur, responsable_production, porteur, lecteur
 *           (`responsable_production` est facultatif : absent, le contrôle n'échoue pas, il le signale ; l'attribuer échoue alors en `mal_configure`).
 *   2. GET  /servicePrincipals/{sp}/appRoleAssignedTo?$top=100   (+ @odata.nextLink)
 *        -> les attributions de rôle de l'application (principalId, appRoleId)
 *   3. GET  /users?$filter=endsWith(mail,'@d') or endsWith(mail,'.d')&$select=...&$count=true&$top=100
 *        avec l'en-tête ConsistencyLevel: eventual (requête avancée)  -> comptes par domaine (suffixe exact ou sous-domaine)
 *   4. POST /directoryObjects/getByIds {ids,types:['user']}   -> comptes ayant un rôle mais absents de (3) (ex. mail non renseigné)
 *   5. GET  /users/{id}?$select=...                            -> un compte
 *   6. GET  /users?$filter=mail eq '{a}' or otherMails/any(x:x eq '{a}')   puis, si rien : userPrincipalName eq '{a}', puis
 *            identities/any(c:c/issuerAssignedId eq '{a}' and c/issuer eq '{émetteur}') SEUL (Graph refuse de le combiner : 400)
 *            -> retrouver un compte (local, membre ou invité)
 *   7. POST /users {accountEnabled, displayName, identities:[{signInType:'emailAddress', issuer, issuerAssignedId}], passwordProfile}
 *        -> créer un compte LOCAL (identité « emailAddress » du tenant externe)
 *   8. POST /servicePrincipals/{sp}/appRoleAssignedTo {principalId, resourceId:{sp}, appRoleId}   -> attribuer un rôle
 *   9. DELETE /servicePrincipals/{sp}/appRoleAssignedTo/{assignmentId}                           -> retirer une attribution
 *
 * CRÉATION DE L'APPLICATION D'UN CLIENT (UX-E15-F10, LLD § 2.4 ter ; port `ApplicationsEntra`)
 *  10. POST /applications {displayName « Cadre <nom> (<code>) », signInAudience AzureADMyOrg, web.redirectUris [<url>/auth/retour],
 *        api{requestedAccessTokenVersion 2, oauth2PermissionScopes [acces, Admin]}, appRoles [5 rôles, User],
 *        optionalClaims.accessToken [email], requiredResourceAccess (Graph délégué openid profile email offline_access),
 *        tags [cadre, cadre-client:<code>]}                                       -> id (objet) et appId
 *  11. PATCH /applications/{id} {identifierUris [api://<appId>], api{oauth2PermissionScopes (renvoyés), preAuthorizedApplications}}
 *  12. POST /applications/{id}/addPassword (24 mois)   -> secretText : rendu une fois à l'appelant, jamais journalisé
 *  13. POST /servicePrincipals {appId, appRoleAssignmentRequired true}
 *  14. premier architecte : appels 6 puis 8, avec 3 essais espacés (réplication d'Entra)
 *  15. GET /applications/{id}?$select=id,tags puis DELETE /applications/{id} : suppression seulement si le tag `cadre-client:<code>`
 *        est présent ; DELETE direct en compensation d'un échec de création (l'application vient d'être créée par ce hub).
 *  À VÉRIFIER SUR UN VRAI TENANT (jamais exécuté contre Graph) : création du principal de service avec `OwnedBy` seul ;
 *  préautorisation de l'application pour son propre scope ; délai de réplication avant l'attribution du premier rôle ;
 *  `requestedAccessTokenVersion` accepté à la création ; corps exact de addPassword.
 *
 * À VÉRIFIER SUR UN VRAI TENANT (écrit d'après la documentation, jamais exécuté contre Graph) :
 *   - (3) `endsWith` sur `mail` avec `or` et le tri/comptage « eventual » : la combinaison de deux endsWith est à confirmer ;
 *     à défaut, une requête par terminaison de domaine, ou un filtrage côté hub après lecture paginée.
 *   - (3) et (4) : pour un compte LOCAL d'un tenant External ID, la propriété `mail` peut être vide ; l'adresse se lit alors dans
 *     `identities` (signInType emailAddress) ou `otherMails`. Cette résolution (voir `adresseDe`) est une hypothèse ; `identities`
 *     n'est pas renvoyée par getByIds (4) : les comptes sans `mail` ni `otherMails` y seraient ignorés.
 *   - (6) le filtre composé (`mail`, `otherMails`, `identities`) en requête avancée : validité et performance à confirmer.
 *   - (7) la valeur de `issuer` d'une identité locale (domaine initial du tenant, CADRE_HUB_ENTRA_EMETTEUR), l'obligation d'un
 *     `passwordProfile` pour un compte « emailAddress », et le parcours de première connexion de la personne invitée
 *     (code à usage unique par courriel, ou réinitialisation de mot de passe) : tout est à valider avec le flux d'inscription du tenant.
 *     Un utilisateur FÉDÉRÉ (IdP du client) n'est pas créé par ce hub : il apparaît après sa première connexion, sans rôle.
 *   - (0) le point de terminaison de jeton d'un tenant External ID pour une application d'administration (login.microsoftonline.com
 *     avec l'identifiant du tenant) et l'étendue `.default`.
 *   - (8) l'attribution d'un rôle déjà attribué renvoie une erreur 400 : on ne la tente donc jamais deux fois (voir changerRole).
 *   - la nécessité de consentir à `User.ReadWrite.All` plutôt qu'à un droit plus étroit (aucun droit Graph ne se limite à une application).
 */
import { randomBytes, randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { ConfigEntra } from '../config.ts'
import { adresseDansDomaines, normaliserAdresse } from './domaines.ts'
import { nomApplication, type ApplicationsEntra } from './applications.ts'
import { assertionClient } from './assertion.ts'
import { ErreurAnnuaire, ROLES, ROLES_OBLIGATOIRES, type Annuaire, type ApplicationClient, type Personne, type Role } from './port.ts'

const GRAPH = 'https://graph.microsoft.com/v1.0'
const CHAMPS_UTILISATEUR = 'id,displayName,mail,otherMails,userPrincipalName,identities'

export type RequeteHttp = {
  readonly methode: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  readonly url: string
  readonly entetes: Readonly<Record<string, string>>
  readonly corps?: string
}
export type ReponseHttp = { readonly statut: number; readonly corps: unknown }
/** Client HTTP injectable : aucun appel réseau dans les tests. */
export type ClientHttp = (r: RequeteHttp) => Promise<ReponseHttp>

/** Client réel (fetch) : délai de 15 s, corps JSON lu s'il y en a un, jamais de journalisation des en-têtes ni du corps. */
export const clientHttpReel: ClientHttp = async (r) => {
  try {
    const rep = await fetch(r.url, { method: r.methode, headers: { ...r.entetes }, ...(r.corps !== undefined ? { body: r.corps } : {}), signal: AbortSignal.timeout(15000), redirect: 'error' })
    const texte = await rep.text()
    let corps: unknown
    try {
      corps = texte === '' ? undefined : (JSON.parse(texte) as unknown)
    } catch {
      corps = undefined
    }
    return { statut: rep.status, corps }
  } catch {
    throw new ErreurAnnuaire('indisponible', 'Graph injoignable')
  }
}

const schemaJeton = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() })
const schemaUtilisateur = z.object({
  id: z.string(),
  displayName: z.string().nullish(),
  mail: z.string().nullish(),
  otherMails: z.array(z.string()).nullish(),
  userPrincipalName: z.string().nullish(),
  identities: z.array(z.object({ signInType: z.string().nullish(), issuerAssignedId: z.string().nullish() })).nullish(),
})
const schemaListeUtilisateurs = z.object({ value: z.array(schemaUtilisateur), '@odata.nextLink': z.string().optional() })
const schemaPrincipal = z.object({
  value: z.array(z.object({ id: z.string(), appRoles: z.array(z.object({ id: z.string(), value: z.string().nullish() })).nullish() })),
})
const schemaAttributions = z.object({
  value: z.array(z.object({ id: z.string(), principalId: z.string(), appRoleId: z.string(), principalType: z.string().nullish() })),
  '@odata.nextLink': z.string().optional(),
})
type Utilisateur = z.output<typeof schemaUtilisateur>
type Attribution = z.output<typeof schemaAttributions>['value'][number]

/** Valeur littérale OData entre apostrophes : apostrophe doublée (les adresses sont de toute façon validées avant). */
const litteral = (v: string): string => `'${v.replace(/'/g, "''")}'`
const MOTIF_IDENTIFIANT = /^[A-Za-z0-9._-]{1,100}$/
const PAGES_MAX = 20

const PRIORITE: Readonly<Record<Role, number>> = { architecte: 5, decideur: 4, responsable_production: 3, porteur: 2, lecteur: 1 }

/** Adresse d'un compte : `mail`, sinon identité « emailAddress », sinon `otherMails`, sinon un UPN qui ressemble à une adresse. */
const adresseDe = (u: Utilisateur): string | undefined => {
  const candidats = [u.mail, u.identities?.find((i) => i.signInType === 'emailAddress')?.issuerAssignedId, ...(u.otherMails ?? []), u.userPrincipalName]
  for (const c of candidats) {
    if (c === null || c === undefined || c.includes('#EXT#')) continue
    const a = normaliserAdresse(c)
    if (a !== undefined) return a
  }
  return undefined
}

/** Vrai si l'une des adresses du compte (mail, identité locale, autres adresses, UPN hors invité) est exactement `adresse`. */
const porteAdresse = (u: Utilisateur, adresse: string): boolean =>
  [u.mail, ...(u.identities ?? []).map((i) => i.issuerAssignedId), ...(u.otherMails ?? []), u.userPrincipalName].some(
    (c) => c !== null && c !== undefined && !c.includes('#EXT#') && normaliserAdresse(c) === adresse,
  )

const attenteReelle = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const GRAPH_APP_ID = '00000003-0000-0000-c000-000000000000'
/** Permissions déléguées de Microsoft Graph (identifiants publics de Microsoft). */
const PERMISSIONS_GRAPH = ['37f7f235-527c-4136-accd-4a02d197296e', '14dad69e-099b-42c9-810b-d002981feec1', '64a6cdd6-aab1-4aaf-94b8-3cc8405e90d0', '7427e0e9-2fba-42fe-b0c0-848c9e6a8182'] as const // openid, profile, email, offline_access
const LIBELLES_ROLES: Readonly<Record<Role, string>> = { architecte: 'Architecte', decideur: 'Décideur', porteur: 'Porteur', lecteur: 'Lecteur', responsable_production: 'Responsable de production' }
const ESSAIS_ATTRIBUTION = 5
/** Réessais d'un appel qui suit la création d'un objet Entra (réplication) : 2+4+…+12 s, soit ~42 s au plus. */
const ESSAIS_REPLICATION = 7
const schemaApplicationCreee = z.object({ id: z.string().regex(MOTIF_IDENTIFIANT), appId: z.string().regex(MOTIF_IDENTIFIANT) })
const schemaSecret = z.object({ secretText: z.string().min(1), endDateTime: z.string().optional() })
const schemaPrincipalCree = z.object({ id: z.string().regex(MOTIF_IDENTIFIANT) })
const schemaApplicationTags = z.object({ tags: z.array(z.string()).nullish() })

/** `attente` et `maintenantMs` sont injectables : aucun délai réel ni appel réseau dans les tests. */
export const annuaireEntra = (cfg: ConfigEntra, http: ClientHttp, maintenantMs: () => number = Date.now, attente: (ms: number) => Promise<void> = attenteReelle): Annuaire & ApplicationsEntra => {
  let jeton: { valeur: string; expire: number } | undefined

  const obtenirJeton = async (): Promise<string> => {
    if (jeton !== undefined && jeton.expire > maintenantMs()) return jeton.valeur
    const pointJeton = `https://login.microsoftonline.com/${encodeURIComponent(cfg.tenant)}/oauth2/v2.0/token`
    // Certificat : assertion signée par la clé privée du hub (rien de réutilisable ne transite) ; sinon le secret client.
    const identification: Record<string, string> = cfg.certificat !== undefined
      ? { client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer', client_assertion: assertionClient(cfg.certificat, cfg.clientId, pointJeton, Math.floor(maintenantMs() / 1000)) }
      : { client_secret: cfg.clientSecret ?? '' }
    const rep = await http({
      methode: 'POST',
      url: pointJeton,
      entetes: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      corps: new URLSearchParams({ client_id: cfg.clientId, ...identification, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }).toString(),
    })
    const r = schemaJeton.safeParse(rep.corps)
    // Message fixe : ni le secret, ni le corps de la réponse (qui peut décrire la demande) ne sortent.
    if (rep.statut !== 200 || !r.success) throw new ErreurAnnuaire('indisponible', 'jeton Graph refusé')
    jeton = { valeur: r.data.access_token, expire: maintenantMs() + (r.data.expires_in - 60) * 1000 }
    return jeton.valeur
  }

  const graph = async (methode: RequeteHttp['methode'], urlOuChemin: string, corps?: unknown, avance = false): Promise<ReponseHttp> => {
    const url = urlOuChemin.startsWith('https://') ? urlOuChemin : `${GRAPH}${urlOuChemin}`
    // Une page suivante (@odata.nextLink) vient de la réponse de Graph : le jeton ne part que vers Graph.
    if (!url.startsWith(`${GRAPH}/`)) throw new ErreurAnnuaire('indisponible', 'lien de pagination inattendu')
    for (let essai = 0; essai < 2; essai++) {
      const rep = await http({
        methode,
        url,
        entetes: { authorization: `Bearer ${await obtenirJeton()}`, accept: 'application/json', ...(corps !== undefined ? { 'content-type': 'application/json' } : {}), ...(avance ? { consistencylevel: 'eventual' } : {}) },
        ...(corps !== undefined ? { corps: JSON.stringify(corps) } : {}),
      })
      if (rep.statut === 401 && essai === 0) {
        jeton = undefined
        continue
      }
      if (rep.statut === 404) throw new ErreurAnnuaire('introuvable', 'objet introuvable dans le CIAM')
      if (rep.statut === 429 || rep.statut >= 500) throw new ErreurAnnuaire('indisponible', `Graph indisponible (HTTP ${String(rep.statut)})`)
      if (rep.statut >= 400) {
        const code = z.object({ error: z.object({ code: z.string() }) }).safeParse(rep.corps)
        throw new ErreurAnnuaire('refuse', `Graph a refusé la demande (HTTP ${String(rep.statut)}${code.success ? `, ${code.data.error.code}` : ''})`)
      }
      return rep
    }
    throw new ErreurAnnuaire('indisponible', 'Graph : authentification refusée')
  }

  const lireListe = async <T>(chemin: string, schema: z.ZodType<{ value: T[]; '@odata.nextLink'?: string | undefined }>, avance = false): Promise<T[]> => {
    const sortie: T[] = []
    let suite: string | undefined = chemin
    for (let page = 0; suite !== undefined && page < PAGES_MAX; page++) {
      const r = schema.safeParse((await graph('GET', suite, undefined, avance)).corps)
      if (!r.success) throw new ErreurAnnuaire('indisponible', 'réponse Graph inattendue')
      sortie.push(...r.data.value)
      suite = r.data['@odata.nextLink']
    }
    return sortie
  }

  type Application = { readonly sp: string; readonly parNom: ReadonlyMap<Role, string>; readonly parId: ReadonlyMap<string, Role> }
  const applications = new Map<string, Application>()

  const application = async (app: ApplicationClient): Promise<Application> => {
    const connue = applications.get(app.appId)
    if (connue !== undefined) return connue
    if (!MOTIF_IDENTIFIANT.test(app.appId)) throw new ErreurAnnuaire('mal_configure', 'identifiant d\'application invalide')
    const rep = await graph('GET', `/servicePrincipals?$filter=${encodeURIComponent(`appId eq ${litteral(app.appId)}`)}&$select=id,appRoles`)
    const r = schemaPrincipal.safeParse(rep.corps)
    const sp = r.success ? r.data.value[0] : undefined
    if (sp === undefined) throw new ErreurAnnuaire('mal_configure', 'application du client absente du CIAM')
    const parNom = new Map<Role, string>()
    const parId = new Map<string, Role>()
    for (const role of ROLES) {
      const trouve = sp.appRoles?.find((x) => x.value === role)
      if (trouve !== undefined) {
        parNom.set(role, trouve.id)
        parId.set(trouve.id, role)
      }
    }
    if (ROLES_OBLIGATOIRES.some((r) => !parNom.has(r))) throw new ErreurAnnuaire('mal_configure', 'rôles d\'application manquants (architecte, decideur, porteur, lecteur)')
    if (!parNom.has('responsable_production')) console.warn(`[hub] annuaire ${app.code} : rôle d'application facultatif « responsable_production » absent du CIAM (à créer pour proposer ce rôle)`)
    const a: Application = { sp: sp.id, parNom, parId }
    applications.set(app.appId, a)
    return a
  }

  const attributions = async (a: Application): Promise<Attribution[]> => lireListe(`/servicePrincipals/${encodeURIComponent(a.sp)}/appRoleAssignedTo?$top=100`, schemaAttributions)

  const roleDe = (a: Application, attrs: readonly Attribution[], id: string): Role | null => {
    let meilleur: Role | null = null
    for (const x of attrs) {
      const r = x.principalId === id ? a.parId.get(x.appRoleId) : undefined
      if (r !== undefined && (meilleur === null || PRIORITE[r] > PRIORITE[meilleur])) meilleur = r
    }
    return meilleur
  }

  const personne = (u: Utilisateur, role: Role | null): Personne | undefined => {
    const adresse = adresseDe(u)
    return adresse === undefined ? undefined : { id: u.id, adresse, nom: (u.displayName ?? '').trim() || adresse, role }
  }

  const utilisateursParDomaine = async (domaines: readonly string[]): Promise<Utilisateur[]> => {
    const sortie = new Map<string, Utilisateur>()
    for (const d of domaines) {
      const filtre = `endsWith(mail,${litteral(`@${d}`)}) or endsWith(mail,${litteral(`.${d}`)})`
      const liste = await lireListe(`/users?$filter=${encodeURIComponent(filtre)}&$select=${CHAMPS_UTILISATEUR}&$count=true&$top=100`, schemaListeUtilisateurs, true)
      for (const u of liste) sortie.set(u.id, u)
    }
    return [...sortie.values()]
  }

  const obtenirUtilisateur = async (id: string): Promise<Utilisateur | undefined> => {
    if (!MOTIF_IDENTIFIANT.test(id)) return undefined
    try {
      const r = schemaUtilisateur.safeParse((await graph('GET', `/users/${encodeURIComponent(id)}?$select=${CHAMPS_UTILISATEUR}`)).corps)
      return r.success ? r.data : undefined
    } catch (e) {
      if (e instanceof ErreurAnnuaire && e.code === 'introuvable') return undefined
      throw e
    }
  }

  /**
   * Retrouve un compte par son adresse. Graph refuse de combiner `identities/any(...)` avec d'autres propriétés dans un même filtre
   * (400 Request_UnsupportedQuery, constaté sur un vrai tenant le 11 décembre 2026) : trois requêtes, dans l'ordre, la première qui trouve gagne.
   *   a. `mail` ou `otherMails` (requête avancée)   b. `userPrincipalName` (membres d'un tenant classique)
   *   c. `identities` du tenant externe (comptes locaux « emailAddress »), seule dans son filtre.
   * Une requête que le tenant refuse (400) est sautée ; les autres erreurs remontent.
   */
  const trouverParAdresse = async (adresse: string): Promise<Utilisateur | undefined> => {
    const a = litteral(adresse)
    const essais: readonly (readonly [string, boolean])[] = [
      [`mail eq ${a} or otherMails/any(x:x eq ${a})`, true],
      [`userPrincipalName eq ${a}`, false],
      [`identities/any(c:c/issuerAssignedId eq ${a} and c/issuer eq ${litteral(cfg.emetteur)})`, false],
    ]
    for (const [filtre, avance] of essais) {
      let liste: Utilisateur[]
      try {
        liste = await lireListe(`/users?$filter=${encodeURIComponent(filtre)}&$select=${CHAMPS_UTILISATEUR}${avance ? '&$count=true' : ''}`, schemaListeUtilisateurs, avance)
      } catch (e) {
        if (e instanceof ErreurAnnuaire && e.code === 'refuse' && /HTTP 400/.test(e.message)) continue
        throw e
      }
      // Correspondance exacte seulement : jamais « le premier de la liste » (risque de viser le compte de quelqu'un d'autre).
      const u = liste.find((x) => porteAdresse(x, adresse))
      if (u !== undefined) return u
    }
    return undefined
  }

  const motDePasseInitial = (): string => `${randomBytes(24).toString('base64url')}Aa1!`

  const attribuer = async (a: Application, id: string, role: Role): Promise<void> => {
    const appRoleId = a.parNom.get(role)
    if (appRoleId === undefined) throw new ErreurAnnuaire('mal_configure', `rôle d'application « ${role} » absent du CIAM de ce client`)
    try {
      await graph('POST', `/servicePrincipals/${encodeURIComponent(a.sp)}/appRoleAssignedTo`, { principalId: id, resourceId: a.sp, appRoleId })
    } catch (e) {
      // Droits réduits (sans AppRoleAssignment.ReadWrite.All) : Graph n'accepte l'attribution que si le hub est propriétaire du principal de service.
      if (e instanceof ErreurAnnuaire && e.code === 'refuse' && /HTTP 403/.test(e.message)) {
        throw new ErreurAnnuaire('refuse', `${e.message} : sans le droit AppRoleAssignment.ReadWrite.All, le hub doit être propriétaire de l'application d'entreprise du client (voir README, droits réduits)`)
      }
      throw e
    }
  }

  const supprimerAttributions = async (a: Application, liste: readonly Attribution[]): Promise<void> => {
    for (const x of liste) await graph('DELETE', `/servicePrincipals/${encodeURIComponent(a.sp)}/appRoleAssignedTo/${encodeURIComponent(x.id)}`)
  }

  /** Attributions de ce compte qui portent un rôle Cadre (les autres rôles de l'application, s'il y en a, ne sont pas touchés). */
  const attributionsCadre = (a: Application, attrs: readonly Attribution[], id: string): Attribution[] => attrs.filter((x) => x.principalId === id && a.parId.has(x.appRoleId))

  const dans24Mois = (): string => {
    const d = new Date(maintenantMs())
    d.setUTCMonth(d.getUTCMonth() + 24)
    return d.toISOString()
  }

  /**
   * Réplication d'Entra : un objet tout juste créé peut rester invisible quelques secondes (404, ou 400 « appId ne
   * désigne pas une application » au principal de service). On réessaie alors, jusqu'à ~30 s au total.
   */
  const apresReplication = async <T>(appel: () => Promise<T>): Promise<T> => {
    for (let essai = 1; ; essai++) {
      try {
        return await appel()
      } catch (e) {
        // 403 aussi : le hub n'est pas encore vu comme PROPRIÉTAIRE de l'application qu'il vient de créer (OwnedBy).
        const replication = e instanceof ErreurAnnuaire && (e.code === 'introuvable' || (e.code === 'refuse' && /HTTP 40[03]|Authorization_RequestDenied/.test(e.message)))
        if (!replication || essai >= ESSAIS_REPLICATION) throw e
        await attente(2000 * essai)
      }
    }
  }

  /** Préfixe le message d'erreur par l'étape (« identifiant api:// », « secret »…) : la console dit OÙ Entra a refusé. */
  const etape = async <T>(nom: string, appel: () => Promise<T>): Promise<T> => {
    try {
      return await appel()
    } catch (e) {
      throw e instanceof ErreurAnnuaire ? new ErreurAnnuaire(e.code, `étape « ${nom} » : ${e.message}`) : e
    }
  }

  /** Compensation : l'application vient d'être créée par ce hub, elle porte le tag ; l'échec de la suppression est signalé sans détail. */
  const supprimerSansVerifier = async (code: string, objectId: string): Promise<void> => {
    try {
      await apresReplication(() => graph('DELETE', `/applications/${encodeURIComponent(objectId)}`))
    } catch {
      console.warn(`[hub] compensation : l'application ${objectId} du client ${code} n'a pas pu être supprimée, à retirer à la main dans Entra`)
    }
  }

  const applicationsApi: ApplicationsEntra = {
    applicationDuCode: async (code) => {
      const filtre = `tags/any(t:t eq ${litteral(`cadre-client:${code}`)})`
      const rep = await graph('GET', `/applications?$filter=${encodeURIComponent(filtre)}&$select=appId`)
      const liste = z.object({ value: z.array(z.object({ appId: z.string() })) }).safeParse(rep.corps)
      return liste.success ? liste.data.value[0]?.appId : undefined
    },

    compteExiste: async (adresse) => {
      const a = normaliserAdresse(adresse)
      return a !== undefined && (await trouverParAdresse(a)) !== undefined
    },

    creerApplication: async ({ code, nom, url }) => {
      const nomApp = nomApplication(nom, code)
      const idScope = randomUUID()
      const roles = ROLES.map((valeur) => ({ id: randomUUID(), valeur }))
      const scope = {
        id: idScope,
        value: 'acces',
        type: 'Admin',
        isEnabled: true,
        adminConsentDisplayName: 'Accéder à Cadre',
        adminConsentDescription: 'Autorise l\'application à accéder à Cadre au nom de la personne connectée.',
        userConsentDisplayName: 'Accéder à Cadre',
        userConsentDescription: 'Autorise l\'application à accéder à Cadre en votre nom.',
      }
      // Appel 1 : si cet appel échoue, rien n'a été créé, donc rien à compenser.
      const rep = await etape('création de l\'application', () => graph('POST', '/applications', {
        displayName: nomApp,
        signInAudience: 'AzureADMyOrg',
        web: { redirectUris: [`${url.replace(/\/+$/, '')}/auth/retour`] },
        api: { requestedAccessTokenVersion: 2, oauth2PermissionScopes: [scope] },
        appRoles: roles.map((r) => ({
          id: r.id,
          value: r.valeur,
          displayName: LIBELLES_ROLES[r.valeur],
          description: `Rôle ${LIBELLES_ROLES[r.valeur]} dans Cadre`,
          allowedMemberTypes: ['User'],
          isEnabled: true,
        })),
        optionalClaims: { accessToken: [{ name: 'email' }] },
        requiredResourceAccess: [{ resourceAppId: GRAPH_APP_ID, resourceAccess: PERMISSIONS_GRAPH.map((id) => ({ id, type: 'Scope' })) }],
        tags: ['cadre', `cadre-client:${code}`],
      }))
      const cree = schemaApplicationCreee.safeParse(rep.corps)
      if (!cree.success) throw new ErreurAnnuaire('indisponible', 'réponse Graph inattendue à la création de l\'application')
      const { id: objectId, appId } = cree.data
      try {
        await etape('identifiant api:// et préautorisation', () => apresReplication(() => graph('PATCH', `/applications/${objectId}`, {
          identifierUris: [`api://${appId}`],
          // Un PATCH d'`api` remplace l'objet : les scopes existants sont renvoyés avec la préautorisation.
          api: { requestedAccessTokenVersion: 2, oauth2PermissionScopes: [scope], preAuthorizedApplications: [{ appId, delegatedPermissionIds: [idScope] }] },
        })))
        const mdp = await etape('secret', () => apresReplication(() => graph('POST', `/applications/${objectId}/addPassword`, {
          passwordCredential: { displayName: 'cadre-hub', endDateTime: dans24Mois() },
        })))
        const secret = schemaSecret.safeParse(mdp.corps)
        if (!secret.success) throw new ErreurAnnuaire('indisponible', 'réponse Graph inattendue au secret de l\'application')
        // Tag : sans lui, le portail masque l'application du filtre par défaut d'« Enterprise applications ».
        const sp = schemaPrincipalCree.safeParse((await etape('principal de service', () => apresReplication(() => graph('POST', '/servicePrincipals', { appId, appRoleAssignmentRequired: true, tags: ['WindowsAzureActiveDirectoryIntegratedApp'] })))).corps)
        if (!sp.success) throw new ErreurAnnuaire('indisponible', 'réponse Graph inattendue au principal de service')
        // Les rôles sont connus : l'attribution du premier architecte n'a pas à les relire (réplication).
        const parNom = new Map<Role, string>(roles.map((r) => [r.valeur, r.id]))
        const parId = new Map<string, Role>(roles.map((r) => [r.id, r.valeur]))
        applications.set(appId, { sp: sp.data.id, parNom, parId })
        const fin = secret.data.endDateTime !== undefined && !Number.isNaN(Date.parse(secret.data.endDateTime)) ? new Date(secret.data.endDateTime).toISOString() : dans24Mois()
        return { appId, objectId, nom: nomApp, secret: secret.data.secretText, secretExpire: fin }
      } catch (e) {
        await supprimerSansVerifier(code, objectId)
        throw e
      }
    },

    attribuerPremierArchitecte: async ({ code, appId, adresse }) => {
      const a = normaliserAdresse(adresse)
      if (a === undefined) throw new ErreurAnnuaire('refuse', 'adresse invalide')
      let derniere: unknown
      for (let essai = 1; essai <= ESSAIS_ATTRIBUTION; essai++) {
        try {
          const u = await trouverParAdresse(a)
          if (u === undefined) throw new ErreurAnnuaire('introuvable', 'compte du premier architecte introuvable dans le tenant')
          await attribuer(await application({ code, appId }), u.id, 'architecte')
          return
        } catch (e) {
          derniere = e
          if (essai < ESSAIS_ATTRIBUTION) await attente(2000 * essai)
        }
      }
      throw derniere instanceof ErreurAnnuaire ? derniere : new ErreurAnnuaire('indisponible', 'attribution du premier architecte impossible')
    },

    supprimerApplication: async ({ code, objectId }) => {
      if (!MOTIF_IDENTIFIANT.test(objectId)) throw new ErreurAnnuaire('mal_configure', 'identifiant d\'application invalide')
      let lue
      try {
        lue = schemaApplicationTags.safeParse((await graph('GET', `/applications/${encodeURIComponent(objectId)}?$select=id,tags`)).corps)
      } catch (e) {
        if (e instanceof ErreurAnnuaire && e.code === 'introuvable') return // déjà supprimée
        throw e
      }
      if (!lue.success || !(lue.data.tags ?? []).includes(`cadre-client:${code}`)) throw new ErreurAnnuaire('refuse', 'application non créée par le hub pour ce client : suppression refusée')
      await graph('DELETE', `/applications/${encodeURIComponent(objectId)}`)
    },
  }

  return {
    ...applicationsApi,
    lister: async (app, domaines) => {
      const a = await application(app)
      const attrs = await attributions(a)
      const utilisateurs = new Map((await utilisateursParDomaine(domaines)).map((u) => [u.id, u]))
      // Comptes qui ont un rôle mais dont `mail` ne portait pas le domaine : lus par identifiant.
      const manquants = [...new Set(attrs.filter((x) => a.parId.has(x.appRoleId) && !utilisateurs.has(x.principalId)).map((x) => x.principalId))].filter((id) => MOTIF_IDENTIFIANT.test(id))
      if (manquants.length > 0) {
        const rep = await graph('POST', '/directoryObjects/getByIds', { ids: manquants.slice(0, 1000), types: ['user'] })
        const r = z.object({ value: z.array(schemaUtilisateur) }).safeParse(rep.corps)
        if (r.success) for (const u of r.data.value) utilisateurs.set(u.id, u)
      }
      const sortie: Personne[] = []
      for (const u of utilisateurs.values()) {
        const p = personne(u, roleDe(a, attrs, u.id))
        if (p !== undefined && adresseDansDomaines(p.adresse, domaines)) sortie.push(p)
      }
      return sortie.sort((x, y) => x.adresse.localeCompare(y.adresse))
    },

    obtenir: async (app, id) => {
      const a = await application(app)
      const u = await obtenirUtilisateur(id)
      return u === undefined ? undefined : personne(u, roleDe(a, await attributions(a), u.id))
    },

    inviter: async (app, p) => {
      const a = await application(app)
      let u = await trouverParAdresse(p.adresse)
      if (u === undefined) {
        const rep = await graph('POST', '/users', {
          accountEnabled: true,
          displayName: p.nom,
          identities: [{ signInType: 'emailAddress', issuer: cfg.emetteur, issuerAssignedId: p.adresse }],
          passwordProfile: { password: motDePasseInitial(), forceChangePasswordNextSignIn: false },
          passwordPolicies: 'DisablePasswordExpiration',
        })
        const r = schemaUtilisateur.safeParse(rep.corps)
        if (!r.success) throw new ErreurAnnuaire('indisponible', 'réponse Graph inattendue à la création du compte')
        u = r.data
      }
      const attrs = await attributions(a)
      const dejaCadre = attributionsCadre(a, attrs, u.id)
      if (!dejaCadre.some((x) => a.parId.get(x.appRoleId) === p.role)) await attribuer(a, u.id, p.role)
      await supprimerAttributions(a, dejaCadre.filter((x) => a.parId.get(x.appRoleId) !== p.role))
      return { id: u.id, adresse: p.adresse, nom: (u.displayName ?? p.nom).trim() || p.nom, role: p.role }
    },

    changerRole: async (app, id, role) => {
      const a = await application(app)
      const u = await obtenirUtilisateur(id)
      if (u === undefined) throw new ErreurAnnuaire('introuvable', 'personne inconnue')
      const attrs = await attributions(a)
      const cadre = attributionsCadre(a, attrs, id)
      // On attribue le nouveau rôle D'ABORD : si la suppression de l'ancien échoue, la personne garde au moins un accès.
      if (!cadre.some((x) => a.parId.get(x.appRoleId) === role)) await attribuer(a, id, role)
      await supprimerAttributions(a, cadre.filter((x) => a.parId.get(x.appRoleId) !== role))
      const p = personne(u, role)
      if (p === undefined) throw new ErreurAnnuaire('indisponible', 'adresse du compte illisible')
      return p
    },

    retirerAcces: async (app, id) => {
      const a = await application(app)
      await supprimerAttributions(a, attributionsCadre(a, await attributions(a), id))
    },
  }
}

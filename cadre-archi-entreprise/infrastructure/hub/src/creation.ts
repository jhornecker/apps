import { join } from 'node:path'
import { adresseDansDomaines, normaliserAdresse } from './annuaire/domaines.ts'
import { domainesAdmis, type Config } from './config.ts'
import {
  chiffrerSecrets,
  dossierClient,
  domainesDejaPris,
  estDomainePublic,
  existe,
  FICHIERS,
  lireAutresDescripteurs,
  normaliserDomaine,
  schemaDescripteur,
  MOTIF_CODE_CLIENT,
  type Descripteur,
  type Executeur,
  type Secrets,
} from './spawner.ts'
import { PALIERS_PROPOSES, valeursParDefaut, type ErreursFormulaire, type ValeursFormulaire } from './vues/formulaire.ts'

/** Lecture et validation du formulaire de création : aucune écriture ici, seulement un verdict. */

type Corps = Readonly<Record<string, unknown>>

const texte = (c: Corps, nom: string): string => {
  const v = c[nom]
  const t = Array.isArray(v) ? v[0] : v
  return typeof t === 'string' ? t.trim() : ''
}
const liste = (c: Corps, nom: string): string[] => {
  const v = c[nom]
  return (Array.isArray(v) ? v : v === undefined ? [] : [v]).filter((x): x is string => typeof x === 'string')
}

export type Saisie = {
  readonly valeurs: ValeursFormulaire
  /** `creer`, `ajouter` ou `retirer:<domaine>` : ce que l'opérateur a demandé avec ce bouton. */
  readonly act: string
  readonly secretOidc: string
  readonly secretAssistant: string
}

/** Lit le corps du formulaire. Les valeurs inconnues sont écartées ; rien n'est encore validé. */
export const lireSaisie = (c: Corps): Saisie => {
  const defaut = valeursParDefaut()
  const domaines: string[] = []
  const ajouter = (brut: string): void => {
    const d = brut.trim().toLowerCase()
    if (d !== '' && !domaines.includes(d)) domaines.push(d)
  }
  for (const d of liste(c, 'domaine')) ajouter(d)
  const nouveau = texte(c, 'domaine_nouveau')
  const act = texte(c, 'act')
  if (act === 'creer' || act === 'ajouter') for (const d of nouveau.split(/[\s,;]+/)) ajouter(d)
  const valeurs: ValeursFormulaire = {
    nom: texte(c, 'nom'),
    code: texte(c, 'code').toLowerCase(),
    url: texte(c, 'url'),
    fuseau: texte(c, 'fuseau') || defaut.fuseau,
    langue: texte(c, 'langue') || defaut.langue,
    domaines,
    domaineNouveau: act === 'creer' || act === 'ajouter' ? '' : nouveau,
    appli: texte(c, 'appli') === 'existante' ? 'existante' : 'auto',
    premierArchitecte: texte(c, 'premierArchitecte'),
    idpClientId: texte(c, 'idpClientId'),
    architecture: texte(c, 'architecture') === '1',
    paliers: liste(c, 'palier').map(Number).filter((n) => (PALIERS_PROPOSES as readonly number[]).includes(n)),
    mcp: texte(c, 'mcp') === '1',
    assistantFournisseur: texte(c, 'assistantFournisseur') || 'aucun',
    assistantModele: texte(c, 'assistantModele'),
    donneesDepart: texte(c, 'donneesDepart') || 'aucun',
    pilote: texte(c, 'pilote') || defaut.pilote,
    topologie: texte(c, 'topologie') || 'separee',
  }
  const brut = c['secretOidc']
  const brutA = c['secretAssistant']
  return { valeurs, act, secretOidc: typeof brut === 'string' ? brut : '', secretAssistant: typeof brutA === 'string' ? brutA : '' }
}

const CHAMP_DU_CHEMIN = (chemin: readonly PropertyKey[]): string => {
  const [a, b] = chemin.map(String)
  switch (a) {
    case 'code':
    case 'nom':
    case 'url':
    case 'fuseau':
    case 'langue':
    case 'pilote':
      return a
    case 'domaines_autorises':
      return 'domaines'
    case 'donnees_depart':
      return 'donneesDepart'
    case 'kubernetes':
      return 'topologie'
    case 'idp':
      return 'idpClientId'
    case 'offre':
      return b === 'extensions' ? 'architecture' : b === 'licence_paliers' ? 'paliers' : b === 'mcp' ? 'mcp' : 'assistant'
    default:
      return 'general'
  }
}

const message = (m: string): string => (/^(Invalid|Too small|Too big)/i.test(m) ? 'valeur invalide' : m)

/** Identifiant provisoire pour valider le descripteur avant la création de l'application (le vrai ID n'existe pas encore). */
const APP_ID_PROVISOIRE = '00000000-0000-0000-0000-000000000000'

export type Verdict =
  | { readonly ok: false; readonly erreurs: ErreursFormulaire }
  | {
      readonly ok: true
      readonly fiche: Record<string, unknown>
      readonly d: Descripteur
      readonly secrets: Secrets
      /** Mode « auto » : ce que le hub doit créer dans Entra ; `finaliser` rend la fiche avec l'ID d'application réel. */
      readonly auto?: { readonly nom: string; readonly url: string; readonly premierArchitecte: string; readonly finaliser: (appId: string) => { readonly fiche: Record<string, unknown>; readonly d: Descripteur } }
    }

const MOTIF_SECRET = /^[^\r\n\0]{1,2000}$/

/** Hôte d'une URL, en minuscules ; `undefined` si elle ne se lit pas. */
const hoteDe = (url: string): string | undefined => {
  try {
    return new URL(url).hostname.toLowerCase()
  } catch {
    return undefined
  }
}

/** Construit l'URL proposée, l'application CIAM et la fiche, puis valide avec LE schéma du spawner. */
export const valider = async (config: Config, s: Saisie): Promise<Verdict> => {
  const v = s.valeurs
  const champs: Record<string, string[]> = {}
  const domainesErr: Record<string, string> = {}
  const general: string[] = []
  const ajouterErreur = (champ: string, m: string): void => {
    if (champ === 'general') general.push(m)
    else champs[champ] = [...(champs[champ] ?? []), m]
  }

  const code = MOTIF_CODE_CLIENT.test(v.code) ? v.code : undefined
  const url = v.url !== '' ? (/^https?:\/\//i.test(v.url) ? v.url : `https://${v.url}`) : code !== undefined ? `https://${code}.${config.domaineBase}` : ''

  // Domaines : règles du spawner (normalisation, grand public refusé, un domaine = un seul client), puce par puce.
  const valides: string[] = []
  for (const brut of v.domaines) {
    const d = normaliserDomaine(brut)
    if (d === undefined) domainesErr[brut] = 'domaine invalide'
    else if (estDomainePublic(d)) domainesErr[brut] = 'messagerie grand public refusée'
    else if (!valides.includes(d)) valides.push(d)
  }
  const autres = code !== undefined ? await lireAutresDescripteurs(config.racine, code, () => undefined) : []
  if (code !== undefined && valides.length > 0) {
    for (const c of domainesDejaPris({ code, domaines_autorises: valides }, autres, config.domainesOperateur)) domainesErr[c.domaine] = `domaine déjà pris par le client ${c.autreClient}`
  }
  // Une URL = un seul client (sinon deux routeurs Traefik sur le même hôte : le trafic de l'un peut partir vers l'autre) ; une application CIAM = un seul client.
  const actifs = autres.filter((a) => a.etat !== 'supprime')
  const hote = hoteDe(url)
  const hotePris = hote === undefined ? undefined : actifs.find((a) => hoteDe(a.url) === hote)
  if (hotePris !== undefined) ajouterErreur('url', `URL déjà utilisée par le client ${hotePris.code}`)
  const appliPrise = v.appli !== 'auto' && v.idpClientId !== '' ? actifs.find((a) => a.idp.client_id.toLowerCase() === v.idpClientId.toLowerCase()) : undefined
  if (appliPrise !== undefined) ajouterErreur('idpClientId', `application déjà utilisée par le client ${appliPrise.code}`)

  if (config.ciamIssuer === undefined) general.push('Réglage manquant : CADRE_HUB_CIAM_ISSUER (émetteur du CIAM).')
  if (config.versionCible === undefined) general.push('Réglage manquant : CADRE_HUB_VERSION_CIBLE (version des images à déployer).')

  const auto = v.appli === 'auto'
  // RG-APP-04 : client_id = audience = ID d'application ; scopes déduits ; l'audience MCP reste distincte (api://<id>/mcp).
  const construire = (appId: string): Record<string, unknown> => ({
    code: v.code,
    nom: v.nom,
    version: config.versionCible ?? '',
    url,
    fuseau: v.fuseau,
    langue: v.langue,
    idp: {
      issuer: config.ciamIssuer ?? '',
      client_id: appId,
      audience: appId,
      claim_groupes: 'roles',
      scopes: `openid profile email offline_access api://${appId}/acces`,
      // Rôles d'application du CIAM, nommés comme les rôles Cadre : lus dans la revendication `roles`.
      groupes: { architecte: ['architecte'], decideur: ['decideur'], porteur: ['porteur'], lecteur: ['lecteur'], responsable_production: ['responsable_production'] },
    },
    offre: {
      extensions: v.architecture ? ['architecture'] : [],
      licence_paliers: v.paliers,
      mcp: v.mcp ? { actif: true, audience: `api://${appId}/mcp` } : { actif: false },
      assistant: { fournisseur: v.assistantFournisseur, ...(v.assistantModele !== '' ? { modele: v.assistantModele } : {}) },
    },
    donnees_depart: v.donneesDepart,
    domaines_autorises: valides,
    pilote: v.pilote,
    kubernetes: { topologie: v.topologie },
    etat: 'actif',
  })
  const fiche = construire(auto ? APP_ID_PROVISOIRE : v.idpClientId)
  if (!auto && v.idpClientId === '') ajouterErreur('idpClientId', 'client_id de l\'application requis')

  // Premier architecte (RG-APP-07) : une adresse valide, dans les domaines du client.
  const adresse = normaliserAdresse(v.premierArchitecte)
  if (auto) {
    if (v.premierArchitecte === '') ajouterErreur('premierArchitecte', 'adresse du premier architecte requise')
    else if (adresse === undefined) ajouterErreur('premierArchitecte', 'adresse de courriel invalide')
    else if (!adresseDansDomaines(adresse, domainesAdmis(config, valides))) ajouterErreur('premierArchitecte', 'l\'adresse doit être dans les domaines de messagerie autorisés ci-dessus ou ceux de l\'opérateur')
  }
  const r = schemaDescripteur.safeParse(fiche)
  if (!r.success) {
    for (const i of r.error.issues) {
      const champ = CHAMP_DU_CHEMIN(i.path)
      const m = message(i.message)
      // Les domaines fautifs ont déjà leur puce : on ne répète pas leur message général.
      if (champ === 'domaines' && Object.keys(domainesErr).length > 0 && /^domaine/.test(m)) continue
      ajouterErreur(champ, m)
    }
  }
  if (code !== undefined && (await existe(join(dossierClient(config.racine, code), FICHIERS.descripteur)))) ajouterErreur('code', 'ce code est déjà utilisé')

  // Secrets : seuls les secrets que le formulaire propose ; la clé de session et le jeton du hub sont générés par le spawner.
  const secrets: Record<string, string> = {}
  // En mode « auto », le secret de l'application est généré par Entra puis chiffré aussitôt : le formulaire n'en porte pas.
  if (!auto) {
    if (s.secretOidc === '') ajouterErreur('secretOidc', 'secret de l\'application requis')
    else if (!MOTIF_SECRET.test(s.secretOidc)) ajouterErreur('secretOidc', 'une seule ligne de 2000 caractères au plus')
    else secrets['CADRE_OIDC_CLIENT_SECRET'] = s.secretOidc
  }
  if (v.assistantFournisseur !== 'aucun') {
    if (s.secretAssistant === '') ajouterErreur('secretAssistant', 'clé du fournisseur requise quand un assistant IA est choisi')
    else if (!MOTIF_SECRET.test(s.secretAssistant)) ajouterErreur('secretAssistant', 'une seule ligne de 2000 caractères au plus')
    else secrets['CADRE_ASSISTANT_CLE'] = s.secretAssistant
  }

  const total = Object.keys(champs).length + Object.keys(domainesErr).length + general.length
  if (total > 0 || !r.success) return { ok: false, erreurs: { champs, domaines: domainesErr, general } }
  if (!auto || adresse === undefined) return { ok: true, fiche, d: r.data, secrets: secrets as Secrets }
  const finaliser = (appId: string): { fiche: Record<string, unknown>; d: Descripteur } => {
    const f = construire(appId)
    return { fiche: f, d: schemaDescripteur.parse(f) }
  }
  return { ok: true, fiche, d: r.data, secrets: secrets as Secrets, auto: { nom: v.nom, url, premierArchitecte: adresse, finaliser } }
}

/** Chiffre les secrets par `sops -e` (le clair passe par l'entrée standard) ; `undefined` : il n'y a rien à chiffrer. */
export const chiffrer = async (racine: string, code: string, secrets: Secrets, executeur: Executeur): Promise<string> =>
  chiffrerSecrets(secrets, join(dossierClient(racine, code), FICHIERS.secrets), executeur, racine)

import { stringify } from 'yaml'
import type { Descripteur } from './descripteur.ts'
import { ErreurRendu, REGISTRE_IMAGES } from './rendu-compose.ts'
import { secretsManquants, type NomSecret, type Secrets } from './secrets.ts'
import {
  estRefSecret,
  PORT_API,
  PORT_RENDU,
  variablesApi,
  variablesFront,
  variablesMcp,
  variablesRendu,
  type Adresses,
  type EnvAbstrait,
} from './variables.ts'

/**
 * Rendu du pilote Kubernetes (LLD § 2.2 et § 2.3) : fonction PURE, sans kubectl, helm ni système de fichiers.
 * Produit les valeurs du chart `infrastructure/k8s/cadre/` et le Secret des secrets du client. Les variables
 * d'environnement viennent de `variables.ts`, comme pour le pilote compose : les deux pilotes ne peuvent pas diverger.
 * Aucun secret dans `values.yaml` : le Secret est un objet à part, que le chart référence par `secretExistant`.
 */

export const NOM_SECRET = 'cadre-secrets'

export type OptionsHelm = {
  /** Registre des images (défaut ghcr.io/jhornecker). */
  readonly registre?: string
  /** Classe d'Ingress du cluster (défaut : celle du cluster). */
  readonly classeIngress?: string
  /** ClusterIssuer cert-manager (défaut du chart : `letsencrypt`). */
  readonly clusterIssuer?: string
  /** TLS terminé en amont (ALB d'AWS) : l'Ingress n'a ni bloc tls ni annotation cert-manager. */
  readonly tlsEnAmont?: boolean
  /** Classe de stockage des PVC (défaut : celle du cluster). */
  readonly storageClass?: string
  /** Noms de Secrets de tirage des images, déjà présents dans le namespace. */
  readonly imagePullSecrets?: readonly string[]
  /** Namespace du contrôleur d'ingress (défaut du chart : ingress-nginx). */
  readonly namespaceIngress?: string
  /** Liste fermée des blocs CIDR joignables en HTTPS (CADRE_K8S_SORTIES_HTTPS) ; absente : Internet hors réseaux privés. */
  readonly sortiesHttps?: readonly string[]
  /** URL du hub appelée par l'API du client (CADRE_HUB_URL) ; absente : variables du hub non rendues. */
  readonly urlHub?: string
  /** Domaines de l'opérateur admis chez tous les clients (CADRE_DOMAINES_OPERATEUR). */
  readonly domainesOperateur?: readonly string[]
  /** Verrou du chargement d'un jeu de données (CADRE_CHARGEMENT) ; absent : inactif. */
  readonly chargement?: 'actif' | 'inactif'
}

export type FichiersHelm = { readonly 'values.yaml': string; readonly 'secret.yaml': string }

export const nomNamespace = (code: string): string => `cadre-${code}`
export const nomRelease = (code: string): string => `cadre-${code}`

/** Nom du Deployment qui héberge l'API : `api` en `separee`, `cadre` (pod unique) en `groupee`. */
export const deploymentApi = (d: Pick<Descripteur, 'kubernetes'>): string => (d.kubernetes.topologie === 'groupee' ? 'cadre' : 'api')

/** Adresses internes : services `api` et `rendu` en `separee`, localhost dans l'unique pod en `groupee`. */
export const adressesK8s = (topologie: Descripteur['kubernetes']['topologie']): Adresses =>
  topologie === 'groupee'
    ? { api: `http://localhost:${String(PORT_API)}`, rendu: `http://localhost:${String(PORT_RENDU)}` }
    : { api: `http://api:${String(PORT_API)}`, rendu: `http://rendu:${String(PORT_RENDU)}` }

/** `1g` (Docker) → `1Gi` (Kubernetes) ; `512m` → `512Mi` ; `64k` → `64Ki`. */
const memoireK8s = (m: string): string => {
  const unite = m.slice(-1).toLowerCase()
  return `${m.slice(0, -1)}${unite === 'g' ? 'Gi' : unite === 'm' ? 'Mi' : 'Ki'}`
}

/** Demande de CPU : un quart de la limite (au moins 50m) ; la mémoire demandée égale la limite (pas de surengagement). */
const ressourcesK8s = (memoire: string, cpu: string): Record<string, unknown> => {
  const m = memoireK8s(memoire)
  const demande = Math.max(50, Math.round(Number(cpu) * 250))
  return { requests: { cpu: `${String(demande)}m`, memory: m }, limits: { cpu, memory: m } }
}

/** Sépare les variables d'une brique : littéraux (ConfigMap) et noms de secrets (injectés depuis le Secret). */
const separer = (env: EnvAbstrait): { readonly config: Record<string, string>; readonly secrets: NomSecret[] } => {
  const config: Record<string, string> = {}
  const secrets: NomSecret[] = []
  for (const [nom, v] of Object.entries(env)) {
    if (estRefSecret(v)) secrets.push(v.secret)
    else config[nom] = v
  }
  return { config, secrets }
}

const portSmtp = (d: Descripteur): number => d.offre.notifications.smtp_port ?? (d.offre.notifications.smtp_tls_implicite === true ? 465 : 587)

/** Valide les secrets (noms seulement dans les messages) et retourne ceux à ranger dans le Secret Kubernetes. */
const secretsARanger = (d: Descripteur, secrets: Secrets): Array<[string, string]> => {
  const manquants = secretsManquants(d, secrets)
  if (manquants.length > 0) throw new ErreurRendu(`Secrets manquants : ${manquants.join(', ')}`)
  const sortie: Array<[string, string]> = []
  for (const [nom, valeur] of Object.entries(secrets)) {
    if (valeur === undefined || valeur === '') continue
    if (/[\r\n\0]/.test(valeur)) throw new ErreurRendu(`Valeur invalide pour ${nom} : une seule ligne est attendue`)
    sortie.push([nom, valeur])
  }
  return sortie
}

const entete = (code: string, quoi: string): string =>
  `# ${quoi} du client ${code} : rendu par cadre-spawn depuis client.yaml. NE PAS MODIFIER À LA MAIN (écrasé par « appliquer »).\n`

/**
 * Rend `values.yaml` (valeurs du chart, sans aucun secret) et `secret.yaml` (le Secret `cadre-secrets` du namespace
 * `cadre-<code>`, SECRETS EN CLAIR : à appliquer sans le conserver sur disque). Lève `ErreurRendu` si un secret requis manque.
 */
export const rendreValeursHelm = (d: Descripteur, secrets: Secrets, options: OptionsHelm = {}): FichiersHelm => {
  const aRanger = secretsARanger(d, secrets)
  const topologie = d.kubernetes.topologie
  const adresses = adressesK8s(topologie)
  const r = d.ressources
  const front = separer(variablesFront(d, adresses))
  const api = separer(variablesApi(d, secrets, adresses, options.urlHub !== undefined ? { url: options.urlHub } : undefined, options.domainesOperateur, options.chargement))
  const rendu = separer(variablesRendu(d))
  const mcp = separer(variablesMcp(d))
  const n = d.offre.notifications

  const values: Record<string, unknown> = {
    version: d.version,
    registre: options.registre ?? REGISTRE_IMAGES,
    ...(options.imagePullSecrets !== undefined && options.imagePullSecrets.length > 0 ? { imagePullSecrets: options.imagePullSecrets.map((name) => ({ name })) } : {}),
    client: { code: d.code },
    topologie,
    arrete: d.etat === 'arrete',
    front: { resources: ressourcesK8s(r.memoire_front, r.cpu_front) },
    api: { resources: ressourcesK8s(r.memoire_api, r.cpu_api) },
    rendu: { resources: ressourcesK8s(r.memoire_rendu, r.cpu_rendu) },
    mcp: { actif: d.offre.mcp.actif, resources: ressourcesK8s(r.memoire_mcp, r.cpu_mcp) },
    gabarits: d.offre.gabarits_rendu ? { actif: true, claimExistant: 'gabarits' } : { actif: false },
    config: {
      front: front.config,
      api: api.config,
      rendu: rendu.config,
      ...(d.offre.mcp.actif ? { mcp: mcp.config } : {}),
    },
    // Le Secret est créé hors Helm par le spawner : jamais de valeur de secret ici, seulement des noms de clés.
    secretExistant: NOM_SECRET,
    secretsEnv: { front: front.secrets, api: api.secrets, mcp: d.offre.mcp.actif ? mcp.secrets : [] },
    // Production (`aucun`) : pas d'initContainer, donc rien de fictif ne touche le référentiel (équivaut à CADRE_SEEDS=0).
    seeds: d.donnees_depart === 'aucun' ? { actif: false } : { actif: true, claimExistant: `jeu-${d.donnees_depart}` },
    persistance: options.storageClass !== undefined ? { storageClass: options.storageClass } : {},
    ingress: {
      actif: true,
      hote: new URL(d.url).hostname,
      ...(options.classeIngress !== undefined ? { className: options.classeIngress } : {}),
      ...(options.tlsEnAmont === true ? { tls: { actif: false, annotations: {} } } : options.clusterIssuer !== undefined ? { tls: { actif: true, annotations: { 'cert-manager.io/cluster-issuer': options.clusterIssuer } } } : {}),
    },
    reseau: {
      ...(options.namespaceIngress !== undefined
        ? { controleurIngress: { namespaceSelector: { matchLabels: { 'kubernetes.io/metadata.name': options.namespaceIngress } }, podSelector: {} } }
        : {}),
      smtp: n.mode === 'smtp' ? { actif: true, port: portSmtp(d) } : { actif: false },
      ...(options.sortiesHttps !== undefined && options.sortiesHttps.length > 0 ? { https: { destinations: [...options.sortiesHttps] } } : {}),
    },
  }

  const secret = {
    apiVersion: 'v1',
    kind: 'Secret',
    metadata: { name: NOM_SECRET, namespace: nomNamespace(d.code), labels: { 'app.kubernetes.io/name': 'cadre', 'cadre.fr/client': d.code } },
    type: 'Opaque',
    stringData: Object.fromEntries(aRanger),
  }
  return {
    'values.yaml': entete(d.code, 'Valeurs Helm') + '# Aucun secret ici : le Secret « ' + NOM_SECRET + ' » est appliqué à part.\n' + stringify(values, { lineWidth: 0 }),
    'secret.yaml': entete(d.code, 'Secret Kubernetes') + stringify(secret, { lineWidth: 0 }),
  }
}

/** Namespace du client, avec le profil de sécurité « restricted » (le chart le respecte). */
export const rendreNamespace = (code: string): string =>
  stringify(
    {
      apiVersion: 'v1',
      kind: 'Namespace',
      metadata: {
        name: nomNamespace(code),
        labels: {
          'app.kubernetes.io/name': 'cadre',
          'cadre.fr/client': code,
          'pod-security.kubernetes.io/enforce': 'restricted',
          'pod-security.kubernetes.io/audit': 'restricted',
          'pod-security.kubernetes.io/warn': 'restricted',
        },
      },
    },
    { lineWidth: 0 },
  )

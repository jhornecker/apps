import type { RegisterTaskDefinitionCommandInput } from '@aws-sdk/client-ecs'
import type { Descripteur } from './descripteur.ts'
import { ENTETE_ORIGINE, ErreurRendu, MOTIF_SECRET_ORIGINE, VOLUMES } from './rendu-compose.ts'
import { secretsManquants, type NomSecret, type Secrets } from './secrets.ts'
import {
  estRefSecret,
  PORT_API,
  PORT_FRONT,
  PORT_MCP,
  PORT_RENDU,
  variablesApi,
  variablesFront,
  variablesMcp,
  variablesRendu,
  type Adresses,
  type EnvAbstrait,
} from './variables.ts'

/**
 * Rendu du pilote ECS Fargate : fonction PURE (aucun appel AWS). Produit le PLAN d'un client, que `commandes-ecs.ts`
 * applique par le port AWS. Mêmes variables que les pilotes compose et kubernetes (`variables.ts`).
 *
 * Un client = 4 briques (front, api, rendu, mcp si actif), une tâche et un service ECS par brique, un groupe de sécurité
 * par brique (traduction des NetworkPolicies du chart), un espace de noms Service Connect `cadre-<code>` (les briques se
 * joignent par `api:4000` et `rendu:8000`, comme dans Kubernetes), un secret Secrets Manager `cadre/clients/<code>`
 * (lu par ECS au démarrage, jamais écrit dans une définition de tâche), et des points d'accès EFS (uid 1000) sur
 * `/registre/clients/<code>/<volume>` (le registre du spawner : un point d'accès EFS accepte 4 niveaux au plus).
 */

export type NomBriqueEcs = 'front' | 'api' | 'rendu' | 'mcp'

export type OptionsEcs = {
  /** Préfixe des images (ECR), ex. `123456789012.dkr.ecr.eu-west-3.amazonaws.com`. Les dépôts s'appellent `cadre-<brique>`. */
  readonly registre: string
  readonly region: string
  /** Groupe de journaux CloudWatch commun (créé par Terraform). */
  readonly groupeJournaux: string
  readonly urlHub?: string
  readonly domainesOperateur?: readonly string[]
  /** Verrou du chargement d'un jeu de données (CADRE_CHARGEMENT) ; absent : inactif. */
  readonly chargement?: 'actif' | 'inactif'
  /** Secret de l'en-tête posé par CloudFront : exigé aussi par les règles de l'ALB (défense en profondeur). */
  readonly enteteOrigine?: string
}

export type VolumeEcs = {
  /** Nom du volume dans la définition de tâche et suffixe du point d'accès. */
  readonly nom: string
  /** Répertoire racine du point d'accès sur l'EFS. */
  readonly chemin: string
  /** Partagé entre clients (jeux de démonstration) : jamais supprimé avec un client. */
  readonly partage?: boolean
}

export type MontageEcs = { readonly volume: string; readonly dans: string; readonly lectureSeule: boolean }

export type ConteneurEcs = {
  readonly nom: string
  readonly image: string
  readonly essentiel: boolean
  readonly port?: number
  readonly environnement: Readonly<Record<string, string>>
  /** Variable → clé du secret JSON du client. */
  readonly secrets: Readonly<Record<string, NomSecret>>
  readonly montages: readonly MontageEcs[]
  readonly sante?: readonly string[]
  readonly commande?: readonly string[]
  /** Conteneur à attendre (seeds) avant de démarrer. */
  readonly attend?: string
  /** Conteneur d'initialisation supplémentaire à attendre (droits de /tmp). */
  readonly attendInit?: string
  /** Utilisateur du conteneur (uid) ; absent = celui de l'image. */
  readonly utilisateur?: string
}

/** Règle d'entrée ou de sortie d'un groupe de sécurité : toujours par groupe source/cible, jamais par plage d'adresses interne. */
export type RegleSg =
  | { readonly port: number; readonly pair: NomBriqueEcs | 'alb' | 'efs' | 'points' }
  | { readonly port: number; readonly internet: true }
  | { readonly port: number; readonly prefixe: 's3' }

/**
 * Sorties de la plateforme Fargate elle-même (tirer l'image, lire le secret, écrire les journaux) : elles passent par
 * l'interface réseau de la tâche, donc par son groupe de sécurité. Le rendu, qui n'a aucune autre sortie, ne joint que
 * les points de terminaison VPC (groupe `points`) et S3 (couches des images ECR, liste de préfixes).
 */
const PLATEFORME: readonly RegleSg[] = [{ port: 443, pair: 'points' }, { port: 443, prefixe: 's3' }]

export type RouteAlb = { readonly hote: string; readonly chemins?: readonly string[]; readonly ordre: number }

export type BriqueEcs = {
  readonly nom: NomBriqueEcs
  readonly cpu: number
  readonly memoire: number
  readonly conteneurs: readonly ConteneurEcs[]
  readonly volumes: readonly string[]
  /** Publié dans Service Connect sous ce nom (api, rendu) ; sinon client seulement. */
  readonly publie?: { readonly alias: string; readonly port: number }
  /** Joint par l'ALB (front, mcp). */
  readonly cible?: { readonly port: number; readonly sante: string; readonly routes: readonly RouteAlb[] }
  readonly entrees: readonly RegleSg[]
  readonly sorties: readonly RegleSg[]
}

export type PlanEcs = {
  readonly code: string
  readonly prefixe: string
  readonly espaceNoms: string
  readonly nomSecret: string
  readonly valeursSecret: Readonly<Record<string, string>>
  readonly volumes: readonly VolumeEcs[]
  readonly briques: readonly BriqueEcs[]
  readonly arrete: boolean
  readonly entete?: { readonly nom: string; readonly valeur: string }
}

export const prefixeEcs = (code: string): string => `cadre-${code}`
/**
 * Racine, sur l'EFS, du dossier que le spawner monte en `/mnt/cadre` (point d'accès « registre » de Terraform). Les points d'accès des
 * clients doivent être SOUS cette racine : sinon le spawner ne voit ni les données (sauvegarde) ni les jeux de démonstration qu'il copie.
 */
export const RACINE_EFS = '/registre'

/** Dossier d'un volume de données d'un client, vu du spawner (`<racine>/clients/<code>/<volume>`, voir `RACINE_EFS`). */
export const dossierVolumeEcs = (racine: string, code: string, volume: (typeof VOLUMES)[number]): string => `${racine}/clients/${code}/${volume}`

export const nomSecretEcs = (code: string): string => `cadre/clients/${code}`
export const UID_DONNEES = 1000

/** Adresses Service Connect : mêmes noms courts que les services Kubernetes. */
export const ADRESSES_ECS: Adresses = { api: `http://api:${String(PORT_API)}`, rendu: `http://rendu:${String(PORT_RENDU)}` }

const CPU_FARGATE = [256, 512, 1024, 2048, 4096] as const

/** Mémoires permises par Fargate pour un nombre d'unités CPU (Mio). */
const memoiresPermises = (cpu: number): readonly number[] => {
  if (cpu === 256) return [512, 1024, 2048]
  const [min, max] = cpu === 512 ? [1024, 4096] : cpu === 1024 ? [2048, 8192] : cpu === 2048 ? [4096, 16384] : [8192, 30720]
  const sortie: number[] = []
  for (let m = min; m <= max; m += 1024) sortie.push(m)
  return sortie
}

/** `512m` → 512 ; `1g` → 1024 ; `64k` → 1 (Mio, arrondi au-dessus). */
export const enMio = (m: string): number => {
  const n = Number(m.slice(0, -1))
  const u = m.slice(-1).toLowerCase()
  return Math.ceil(u === 'g' ? n * 1024 : u === 'm' ? n : n / 1024)
}

/**
 * Taille Fargate la plus petite qui couvre la demande : CPU arrondi à une valeur permise, puis mémoire arrondie à une
 * combinaison permise pour ce CPU (le CPU monte d'un cran si la mémoire demandée dépasse son plafond).
 */
export const tailleFargate = (cpu: string, memoire: string): { readonly cpu: number; readonly memoire: number } => {
  const unites = Math.ceil(Number(cpu) * 1024)
  const mio = enMio(memoire)
  for (const c of CPU_FARGATE) {
    if (c < unites) continue
    const m = memoiresPermises(c).find((x) => x >= mio)
    if (m !== undefined) return { cpu: c, memoire: m }
  }
  throw new ErreurRendu(`Ressources hors des tailles Fargate : ${cpu} CPU, ${memoire}`)
}

const separer = (env: EnvAbstrait): { readonly environnement: Record<string, string>; readonly secrets: Record<string, NomSecret> } => {
  const environnement: Record<string, string> = {}
  const secrets: Record<string, NomSecret> = {}
  for (const [nom, v] of Object.entries(env)) {
    if (estRefSecret(v)) secrets[nom] = v.secret
    else environnement[nom] = v
  }
  return { environnement, secrets }
}

const image = (o: OptionsEcs, brique: 'api' | 'front' | 'mcp' | 'rendu', d: Descripteur): string => `${o.registre}/cadre-${brique}:${d.version}`

const santeNode = (port: number, chemin: string): string[] => [
  'CMD',
  'node',
  '-e',
  `fetch('http://127.0.0.1:${String(port)}${chemin}').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))`,
]

/** /tmp inscriptible (le système de fichiers racine est en lecture seule ; Fargate n'a pas de tmpfs). */
const TMP: MontageEcs = { volume: 'tmp', dans: '/tmp', lectureSeule: false }

/**
 * Sur Fargate, le volume éphémère monté sur /tmp appartient à root : l'utilisateur `node` de l'API n'y crée pas son index
 * SQLite (SQLITE_CANTOPEN). Ce conteneur, lancé en root avant l'API, rend /tmp inscriptible pour tous (mode 1777).
 */
const initTmp = (o: OptionsEcs, d: Descripteur): ConteneurEcs => ({
  nom: 'init-tmp',
  image: image(o, 'api', d),
  essentiel: false,
  environnement: {},
  secrets: {},
  montages: [TMP],
  utilisateur: '0',
  commande: ['sh', '-c', 'chmod 1777 /tmp'],
})

const portSmtp = (d: Descripteur): number => d.offre.notifications.smtp_port ?? (d.offre.notifications.smtp_tls_implicite === true ? 465 : 587)

const valeursSecret = (d: Descripteur, secrets: Secrets): Record<string, string> => {
  const manquants = secretsManquants(d, secrets)
  if (manquants.length > 0) throw new ErreurRendu(`Secrets manquants : ${manquants.join(', ')}`)
  const sortie: Record<string, string> = {}
  for (const [nom, valeur] of Object.entries(secrets)) {
    if (valeur === undefined || valeur === '') continue
    if (/[\r\n\0]/.test(valeur)) throw new ErreurRendu(`Valeur invalide pour ${nom} : une seule ligne est attendue`)
    sortie[nom] = valeur
  }
  return sortie
}

export const rendreEcs = (d: Descripteur, secrets: Secrets, o: OptionsEcs): PlanEcs => {
  if (o.enteteOrigine !== undefined && !MOTIF_SECRET_ORIGINE.test(o.enteteOrigine))
    throw new ErreurRendu('CADRE_PROXY_ENTETE_SECRET : 32 à 256 caractères parmi lettres, chiffres, « - » et « _ »')
  const valeurs = valeursSecret(d, secrets)
  const hote = new URL(d.url).hostname
  const r = d.ressources
  const mcpActif = d.offre.mcp.actif
  const donnees = (v: (typeof VOLUMES)[number]): VolumeEcs => ({ nom: v, chemin: `${RACINE_EFS}/clients/${d.code}/${v}` })
  const volumes: VolumeEcs[] = VOLUMES.map(donnees)
  if (d.donnees_depart !== 'aucun') volumes.push({ nom: `jeu-${d.donnees_depart}`, chemin: `${RACINE_EFS}/jeux/${d.donnees_depart}`, partage: true })
  if (d.offre.gabarits_rendu) volumes.push({ nom: 'gabarits', chemin: `${RACINE_EFS}/clients/${d.code}/gabarits` })

  const api = separer(variablesApi(d, secrets, ADRESSES_ECS, o.urlHub !== undefined ? { url: o.urlHub } : undefined, o.domainesOperateur, o.chargement))
  const front = separer(variablesFront(d, ADRESSES_ECS))
  const mcp = separer(variablesMcp(d))
  const rendu = separer(variablesRendu(d))

  // Sorties communes des briques qui parlent à l'IdP (HTTPS). Le DNS passe par le résolveur du VPC, toujours permis.
  const https: RegleSg = { port: 443, internet: true }
  const smtp: RegleSg[] = d.offre.notifications.mode === 'smtp' ? [{ port: portSmtp(d), internet: true }] : []

  const seeds: ConteneurEcs | undefined =
    d.donnees_depart === 'aucun'
      ? undefined
      : {
          nom: 'seeds',
          image: image(o, 'api', d),
          essentiel: false,
          environnement: {},
          secrets: {},
          montages: [{ volume: `jeu-${d.donnees_depart}`, dans: '/seeds', lectureSeule: true }, { volume: 'referentiel', dans: '/data/referentiel', lectureSeule: false }, TMP],
          // Copie seulement au premier démarrage : appliquer.sh ne remplace jamais un référentiel existant.
          // Le jeu doit avoir été copié sur l'EFS du registre (/jeux/<nom>, comme /srv/cadre/jeux sur la VM). Absent : on démarre
          // sans données plutôt que de bloquer l'API (le conteneur seeds est un prérequis de son démarrage).
          commande: [
            'sh',
            '-c',
            `if [ -f /seeds/appliquer.sh ]; then sh /seeds/appliquer.sh /seeds/referentiel /data/referentiel; else echo "seeds : jeu ${d.donnees_depart} absent de l'EFS (${RACINE_EFS}/jeux/${d.donnees_depart}), démarrage sans données" >&2; mkdir -p /data/referentiel; fi`,
          ],
        }

  const briques: BriqueEcs[] = [
    {
      nom: 'front',
      ...tailleFargate(r.cpu_front, r.memoire_front),
      conteneurs: [
        { nom: 'front', image: image(o, 'front', d), essentiel: true, port: PORT_FRONT, ...front, montages: [TMP], sante: santeNode(PORT_FRONT, '/') },
      ],
      volumes: [],
      cible: { port: PORT_FRONT, sante: '/', routes: [{ hote, ordre: 2 }] },
      entrees: [{ port: PORT_FRONT, pair: 'alb' }],
      sorties: [{ port: PORT_API, pair: 'api' }, https],
    },
    {
      nom: 'api',
      ...tailleFargate(r.cpu_api, r.memoire_api),
      conteneurs: [
        ...(seeds !== undefined ? [seeds] : []),
        initTmp(o, d),
        {
          nom: 'api',
          image: image(o, 'api', d),
          essentiel: true,
          port: PORT_API,
          ...api,
          montages: [
            { volume: 'referentiel', dans: '/data/referentiel', lectureSeule: false },
            { volume: 'preparation', dans: '/data/preparation', lectureSeule: false },
            { volume: 'traces', dans: '/data/traces', lectureSeule: false },
            { volume: 'conversations', dans: '/data/conversations', lectureSeule: false },
            TMP,
          ],
          sante: santeNode(PORT_API, '/sante'),
          attendInit: 'init-tmp',
          ...(seeds !== undefined ? { attend: 'seeds' } : {}),
        },
      ],
      volumes: ['referentiel', 'preparation', 'traces', 'conversations', ...(seeds !== undefined ? [`jeu-${d.donnees_depart}`] : [])],
      publie: { alias: 'api', port: PORT_API },
      entrees: [{ port: PORT_API, pair: 'front' }, ...(mcpActif ? [{ port: PORT_API, pair: 'mcp' as const }] : [])],
      sorties: [{ port: PORT_RENDU, pair: 'rendu' }, { port: 2049, pair: 'efs' }, https, ...smtp],
    },
    {
      nom: 'rendu',
      ...tailleFargate(r.cpu_rendu, r.memoire_rendu),
      conteneurs: [
        {
          nom: 'rendu',
          image: image(o, 'rendu', d),
          essentiel: true,
          port: PORT_RENDU,
          ...rendu,
          montages: [TMP, ...(d.offre.gabarits_rendu ? [{ volume: 'gabarits', dans: '/gabarits', lectureSeule: true }] : [])],
          sante: ['CMD', 'python', '-c', `import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:${String(PORT_RENDU)}/sante', timeout=2).status == 200 else 1)`],
        },
      ],
      volumes: d.offre.gabarits_rendu ? ['gabarits'] : [],
      publie: { alias: 'rendu', port: PORT_RENDU },
      entrees: [{ port: PORT_RENDU, pair: 'api' }],
      // Aucune sortie vers Internet : seulement la plateforme AWS (image, journaux) et l'EFS des gabarits si le client en a.
      sorties: [...PLATEFORME, ...(d.offre.gabarits_rendu ? [{ port: 2049, pair: 'efs' as const }] : [])],
    },
  ]
  if (mcpActif) {
    briques.push({
      nom: 'mcp',
      ...tailleFargate(r.cpu_mcp, r.memoire_mcp),
      conteneurs: [
        {
          nom: 'mcp',
          image: image(o, 'mcp', d),
          essentiel: true,
          port: PORT_MCP,
          ...mcp,
          montages: [{ volume: 'referentiel', dans: '/data/referentiel', lectureSeule: true }, TMP],
          sante: santeNode(PORT_MCP, '/sante'),
        },
      ],
      volumes: ['referentiel'],
      // Métadonnées OAuth (RFC 9728) servies par le MCP, comme sur la VM et sous Kubernetes. Lecture seule en public.
      cible: { port: PORT_MCP, sante: '/sante', routes: [{ hote, chemins: ['/mcp', '/mcp/*', '/.well-known/oauth-protected-resource*'], ordre: 1 }] },
      entrees: [{ port: PORT_MCP, pair: 'alb' }],
      sorties: [{ port: 2049, pair: 'efs' }, https],
    })
  }
  return {
    code: d.code,
    prefixe: prefixeEcs(d.code),
    espaceNoms: prefixeEcs(d.code),
    nomSecret: nomSecretEcs(d.code),
    valeursSecret: valeurs,
    volumes,
    briques,
    arrete: d.etat === 'arrete',
    ...(o.enteteOrigine !== undefined ? { entete: { nom: ENTETE_ORIGINE, valeur: o.enteteOrigine } } : {}),
  }
}

export type CablageTache = {
  readonly region: string
  readonly groupeJournaux: string
  readonly roleExecution: string
  readonly roleTache: string
  readonly efs: string
  readonly architecture: 'ARM64' | 'X86_64'
  readonly arnSecret: string
  /** Nom du volume → ID du point d'accès EFS. */
  readonly pointsAcces: ReadonlyMap<string, string>
}

/**
 * Définition de tâche ECS d'une brique (fonction pure) : réseau `awsvpc`, Fargate, système de fichiers racine en lecture
 * seule, toutes les capacités Linux retirées, volumes EFS chiffrés en transit et montés par point d'accès avec
 * l'autorisation IAM (le rôle de tâche du client ne peut monter que SES points d'accès), secrets lus par ECS dans
 * Secrets Manager (`<arn>:<CLE>::`), jamais écrits dans la définition.
 */
export const definitionTache = (plan: PlanEcs, b: BriqueEcs, c: CablageTache): RegisterTaskDefinitionCommandInput => {
  const volumes = b.volumes.map((nom) => {
    const ap = c.pointsAcces.get(nom)
    if (ap === undefined) throw new ErreurRendu(`Point d'accès EFS manquant pour le volume ${nom}`)
    return {
      name: nom,
      efsVolumeConfiguration: { fileSystemId: c.efs, transitEncryption: 'ENABLED' as const, authorizationConfig: { accessPointId: ap, iam: 'ENABLED' as const } },
    }
  })
  return {
    family: `${plan.prefixe}-${b.nom}`,
    networkMode: 'awsvpc',
    requiresCompatibilities: ['FARGATE'],
    cpu: String(b.cpu),
    memory: String(b.memoire),
    runtimePlatform: { operatingSystemFamily: 'LINUX', cpuArchitecture: c.architecture },
    executionRoleArn: c.roleExecution,
    taskRoleArn: c.roleTache,
    volumes: [{ name: 'tmp' }, ...volumes],
    tags: [{ key: 'cadre-client', value: plan.code }],
    containerDefinitions: b.conteneurs.map((x) => ({
      name: x.nom,
      image: x.image,
      essential: x.essentiel,
      readonlyRootFilesystem: true,
      linuxParameters: { capabilities: { drop: ['ALL'] }, initProcessEnabled: true },
      ...(x.commande !== undefined ? { entryPoint: [...x.commande] } : {}),
      ...(x.port !== undefined ? { portMappings: [{ containerPort: x.port, name: x.nom, protocol: 'tcp' as const, appProtocol: 'http' as const }] } : {}),
      environment: Object.entries(x.environnement)
        .sort(([a], [z]) => a.localeCompare(z))
        .map(([name, value]) => ({ name, value })),
      secrets: Object.entries(x.secrets)
        .sort(([a], [z]) => a.localeCompare(z))
        .map(([name, cle]) => ({ name, valueFrom: `${c.arnSecret}:${cle}::` })),
      mountPoints: x.montages.map((m) => ({ sourceVolume: m.volume, containerPath: m.dans, readOnly: m.lectureSeule })),
      ...(x.sante !== undefined ? { healthCheck: { command: [...x.sante], interval: 30, timeout: 10, retries: 5, startPeriod: 120 } } : {}),
      ...(x.utilisateur !== undefined ? { user: x.utilisateur } : {}),
      ...(x.attend !== undefined || x.attendInit !== undefined
        ? { dependsOn: [x.attend, x.attendInit].filter((n): n is string => n !== undefined).map((containerName) => ({ containerName, condition: 'SUCCESS' as const })) }
        : {}),
      logConfiguration: {
        logDriver: 'awslogs' as const,
        options: { 'awslogs-group': c.groupeJournaux, 'awslogs-region': c.region, 'awslogs-stream-prefix': `${plan.code}/${b.nom}` },
      },
    })),
  }
}

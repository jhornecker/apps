#!/usr/bin/env node
import { realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { chargementJeu, domainesOperateur, ErreurDescripteur } from './descripteur.ts'
import { proxy, type Contexte } from './commandes.ts'
import { awsSdk } from './aws/sdk.ts'
import { tracerPort } from './aws/trace.ts'
import { chargerSecretsAws, ErreurSecretsAws } from './aws/lambda.ts'
import type { ConfigEcs, PortAws } from './aws/port.ts'
import { executeurReel } from './executeur.ts'
import { rafraichirEtat } from './etat.ts'
import { lireDescripteurClient, listerCodes, racineAbsolue, ErreurSpawner, verifierCode } from './registre.ts'
import { pilotageDe, veiller, type OptionsVerification } from './veiller.ts'
import { RACINE_PAR_DEFAUT } from './rendu-compose.ts'
import { ErreurSecrets } from './secrets.ts'
import { ErreurRendu } from './rendu-compose.ts'
import { ErreurProxy } from './proxy.ts'

export const AIDE = `cadre-spawn : crée et pilote une stack Cadre dédiée par client (pilote Docker Compose, Kubernetes ou AWS ECS Fargate)

Usage : cadre-spawn [--pilote compose|kubernetes|ecs] <commande> ...

Commandes :
  cadre-spawn creer <client.yaml> [--secrets <secrets.enc.yaml>]   valide, génère les secrets manquants, rend, démarre
  cadre-spawn appliquer <code>                  re-rend depuis client.yaml et applique (idempotent)
  cadre-spawn arreter <code>                    arrête la stack (volumes conservés)
  cadre-spawn demarrer <code>                   la redémarre
  cadre-spawn etat [<code>] [--ecrire]          état voulu et santé des briques ; --ecrire réécrit clients/<code>/etat.json (lu par le hub)
  cadre-spawn mettre-a-jour <code> <version>    change le tag des images, tire et recrée
  cadre-spawn sauvegarder <code>                archive tar.gz du référentiel dans <racine>/sauvegardes/<code>/
  cadre-spawn supprimer <code> [--oui-je-confirme <code>]
                                                sauvegarde forcée, confirmation, puis suppression IRRÉVERSIBLE
  cadre-spawn veiller [--intervalle <s>] [--une-fois]
                                                boucle du hub : traite <racine>/demandes/*.json une par une (commandes ci-dessus),
                                                les range dans demandes/traitees/ et remonte l'état de chaque client (etat.json)
  cadre-spawn ecouter-lambda [--port <n>]       spawner en AWS Lambda (Lambda Web Adapter) : POST /events = une passe de « veiller »
                                                (appel asynchrone du hub ou planificateur EventBridge), GET /sante ; port défaut 8080
  cadre-spawn proxy [--email <adresse>]         rend et démarre le proxy partagé Traefik (pilote compose seulement)

Pilote (option globale --pilote, ou CADRE_SPAWNER_PILOTE ; défaut compose) :
  compose      une stack Docker Compose par client, sur la VM
  kubernetes   un namespace cadre-<code> et une release Helm cadre-<code> (kubectl et helm requis) ; arreter = réplicas à 0,
               sauvegarder = tar du référentiel par kubectl exec, supprimer = helm uninstall + suppression du namespace
  ecs          AWS ECS Fargate : un service par brique, groupes de sécurité et rôle de tâche par client, données sur EFS
               (points d'accès par client), secrets dans Secrets Manager (cadre/clients/<code>), règles sur l'ALB interne ;
               arreter = services à 0, sauvegarder = tar du référentiel sur l'EFS monté (spawner en Lambda : /mnt/cadre)

Environnement :
  CADRE_SPAWNER_RACINE   racine du registre (défaut ${RACINE_PAR_DEFAUT})
  CADRE_SPAWNER_PILOTE   pilote par défaut : compose | kubernetes | ecs
  CADRE_VERIF_DELAI_S    contrôle automatique de la stack après création/mise à jour (ecs, kubernetes), en secondes (défaut 420 ; 0 : désactivé)
  CADRE_K8S_CHART        chart Helm (défaut : infrastructure/k8s/cadre du dépôt)
  CADRE_K8S_CLASSE_INGRESS, CADRE_K8S_CLUSTER_ISSUER, CADRE_K8S_STORAGE_CLASS, CADRE_K8S_NAMESPACE_INGRESS,
  CADRE_K8S_REGISTRE, CADRE_K8S_PULL_SECRETS (noms séparés par des virgules)   réglages du cluster, pilote kubernetes
  CADRE_K8S_TLS          amont : TLS terminé avant le cluster (ALB d'AWS, mode Terraform kubernetes) ; l'Ingress reste en HTTP
  CADRE_K8S_SORTIES_HTTPS  blocs CIDR seuls joignables en 443 (liste fermée, ex. IdP et IA) ; vide : Internet hors réseaux privés
  CADRE_SPAWNER_INTERVALLE_S   intervalle de « veiller » en secondes (défaut 10)
  CADRE_HUB_URL          URL du hub, rendue dans CADRE_HUB_URL de l'API de chaque client (annuaire des personnes)
  CADRE_ACME_EMAIL       contact Let's Encrypt pour « proxy »
  CADRE_ACME_DEFI        http (défaut, port 80) | route53 (DNS-01, VM derrière CloudFront ; rôle IAM de l'instance)
  CADRE_ACME_ROUTE53_ZONE  zone hébergée Route 53 (Z…), facultative
  CADRE_VOLUMES          docker (défaut : volumes nommés) | registre (données dans <racine>/clients/<code>/donnees, disque séparé)
  CADRE_HUB_HOTE_PUBLIC  nom public du hub routé par le proxy (ex. hub.cadre.exemple.fr) ; CADRE_HUB_PORT_LOCAL : son port (3100)
  CADRE_PROXY_ENTETE_SECRET  secret de l'en-tête X-Cadre-Origine posé par le CDN ; Traefik refuse (404) toute requête sans lui
  SOPS_AGE_KEY_FILE      clé age de la VM, lue par sops
  CADRE_ECS_CLUSTER, CADRE_ECS_REGISTRE, CADRE_ECS_JOURNAUX, CADRE_ECS_ROLE_EXECUTION, CADRE_ECS_LIMITE_ROLES, CADRE_ECS_EFS,
  CADRE_ECS_VPC, CADRE_ECS_SOUS_RESEAUX (virgules), CADRE_ECS_SG_ALB, CADRE_ECS_SG_EFS, CADRE_ECS_SG_POINTS, CADRE_ECS_PREFIXE_S3,
  CADRE_ECS_ECOUTEUR, CADRE_ECS_ARCHITECTURE (ARM64 | X86_64), AWS_REGION   pilote ecs : posées par Terraform (mode lambda-ecs)
  CADRE_SECRETS_ARN      secret JSON (Secrets Manager) lu au démarrage ; ses clés complètent l'environnement (ex. SOPS_AGE_KEY)
`


/** Valeur d'environnement renseignée (espaces retirés), sinon `undefined`. */
const texteNonVide = (v: string | undefined): string | undefined => (v === undefined || v.trim() === '' ? undefined : v.trim())

export type DependancesCli = {
  readonly executeur: Contexte['executeur']
  readonly env: Readonly<Record<string, string | undefined>>
  readonly ecrire: (ligne: string) => void
  readonly ecrireErreur: (ligne: string) => void
  readonly demander?: (question: string) => Promise<string>
  readonly maintenant?: () => Date
  /** Remplace l'adaptateur AWS réel (essais). */
  readonly aws?: (config: ConfigEcs) => PortAws
}

/** Valeur d'une option `--nom valeur`, retirée de la liste. */
const extraireOption = (args: string[], nom: string): string | undefined => {
  const i = args.indexOf(nom)
  if (i === -1) return undefined
  const valeur = args[i + 1]
  if (valeur === undefined || valeur.startsWith('--')) throw new ErreurSpawner(`L'option ${nom} attend une valeur`)
  args.splice(i, 2)
  return valeur
}

const exigerArguments = (args: readonly string[], n: number, usage: string): void => {
  if (args.length !== n) throw new ErreurSpawner(`Usage : cadre-spawn ${usage}`)
}

export const PILOTES = ['compose', 'kubernetes', 'ecs'] as const
export type Pilote = (typeof PILOTES)[number]

const lirePilote = (valeur: string | undefined): Pilote => {
  if (valeur === undefined || valeur === '') return 'compose'
  if ((PILOTES as readonly string[]).includes(valeur)) return valeur as Pilote
  throw new ErreurSpawner(`Pilote inconnu : ${valeur} (compose, kubernetes ou ecs)`)
}

/** Chart du dépôt : `infrastructure/k8s/cadre`, à deux dossiers de `src/` comme de `dist/`. */
const CHART_PAR_DEFAUT = fileURLToPath(new URL('../../k8s/cadre', import.meta.url))

const configK8s = (env: DependancesCli['env']): NonNullable<Contexte['k8s']> => {
  const texte = (nom: string): string | undefined => (env[nom] !== undefined && env[nom] !== '' ? env[nom] : undefined)
  const classe = texte('CADRE_K8S_CLASSE_INGRESS')
  const issuer = texte('CADRE_K8S_CLUSTER_ISSUER')
  const stockage = texte('CADRE_K8S_STORAGE_CLASS')
  const nsIngress = texte('CADRE_K8S_NAMESPACE_INGRESS')
  const registre = texte('CADRE_K8S_REGISTRE')
  const pull = texte('CADRE_K8S_PULL_SECRETS')?.split(',').map((n) => n.trim()).filter((n) => n !== '')
  const sorties = texte('CADRE_K8S_SORTIES_HTTPS')?.split(',').map((n) => n.trim()).filter((n) => n !== '')
  return {
    chart: texte('CADRE_K8S_CHART') ?? CHART_PAR_DEFAUT,
    ...(classe !== undefined ? { classeIngress: classe } : {}),
    ...(issuer !== undefined ? { clusterIssuer: issuer } : {}),
    ...(texte('CADRE_K8S_TLS') === 'amont' ? { tlsEnAmont: true } : {}),
    ...(stockage !== undefined ? { storageClass: stockage } : {}),
    ...(nsIngress !== undefined ? { namespaceIngress: nsIngress } : {}),
    ...(registre !== undefined ? { registre } : {}),
    ...(pull !== undefined && pull.length > 0 ? { imagePullSecrets: pull } : {}),
    ...(sorties !== undefined && sorties.length > 0 ? { sortiesHttps: sorties } : {}),
  }
}

const VARIABLES_ECS = [
  'CADRE_ECS_CLUSTER', 'CADRE_ECS_REGISTRE', 'CADRE_ECS_JOURNAUX', 'CADRE_ECS_ROLE_EXECUTION', 'CADRE_ECS_LIMITE_ROLES',
  'CADRE_ECS_EFS', 'CADRE_ECS_VPC', 'CADRE_ECS_SOUS_RESEAUX', 'CADRE_ECS_SG_ALB', 'CADRE_ECS_SG_EFS', 'CADRE_ECS_SG_POINTS',
  'CADRE_ECS_PREFIXE_S3', 'CADRE_ECS_ECOUTEUR', 'AWS_REGION',
] as const

/** Réglages du pilote ecs, tous posés par Terraform ; lève la liste des manquants. */
export const configEcs = (env: DependancesCli['env']): ConfigEcs => {
  const manquantes = VARIABLES_ECS.filter((n) => texteNonVide(env[n]) === undefined)
  if (manquantes.length > 0) throw new ErreurSpawner(`Pilote ecs : variables manquantes : ${manquantes.join(', ')}`)
  const v = (n: (typeof VARIABLES_ECS)[number]): string => texteNonVide(env[n]) ?? ''
  const architecture = texteNonVide(env['CADRE_ECS_ARCHITECTURE']) ?? 'ARM64'
  if (architecture !== 'ARM64' && architecture !== 'X86_64') throw new ErreurSpawner('CADRE_ECS_ARCHITECTURE : « ARM64 » ou « X86_64 » attendu')
  return {
    region: v('AWS_REGION'),
    cluster: v('CADRE_ECS_CLUSTER'),
    registre: v('CADRE_ECS_REGISTRE'),
    groupeJournaux: v('CADRE_ECS_JOURNAUX'),
    roleExecution: v('CADRE_ECS_ROLE_EXECUTION'),
    limiteRoles: v('CADRE_ECS_LIMITE_ROLES'),
    efs: v('CADRE_ECS_EFS'),
    vpc: v('CADRE_ECS_VPC'),
    sousReseaux: v('CADRE_ECS_SOUS_RESEAUX').split(',').map((x) => x.trim()).filter((x) => x !== ''),
    sgAlb: v('CADRE_ECS_SG_ALB'),
    sgEfs: v('CADRE_ECS_SG_EFS'),
    sgPoints: v('CADRE_ECS_SG_POINTS'),
    prefixeS3: v('CADRE_ECS_PREFIXE_S3'),
    ecouteur: v('CADRE_ECS_ECOUTEUR'),
    architecture,
  }
}

/** Exécute une commande ; retourne le code de sortie (0 : succès). Ne lève jamais : les erreurs sont écrites sur `ecrireErreur`. */
export const executerCli = async (argv: readonly string[], deps: DependancesCli): Promise<number> => {
  const brut = [...argv]
  let pilote: Pilote
  try {
    pilote = lirePilote(extraireOption(brut, '--pilote') ?? deps.env['CADRE_SPAWNER_PILOTE'])
  } catch (e) {
    deps.ecrireErreur(e instanceof ErreurSpawner ? e.message : 'Option --pilote invalide')
    return 1
  }
  const [commande, ...reste] = brut
  if (commande === undefined || commande === '--aide' || commande === '-h' || commande === 'aide') {
    deps.ecrire(AIDE)
    return commande === undefined ? 1 : 0
  }
  let operateur: string[]
  try {
    operateur = domainesOperateur(deps.env['CADRE_DOMAINES_OPERATEUR'])
  } catch (e) {
    deps.ecrireErreur(e instanceof Error ? e.message : 'CADRE_DOMAINES_OPERATEUR invalide')
    return 1
  }
  let chargement: 'actif' | 'inactif'
  try {
    chargement = chargementJeu(deps.env['CADRE_CHARGEMENT'])
  } catch (e) {
    deps.ecrireErreur(e instanceof Error ? e.message : 'CADRE_CHARGEMENT invalide')
    return 1
  }
  const defiBrut = texteNonVide(deps.env['CADRE_ACME_DEFI'])
  if (defiBrut !== undefined && defiBrut !== 'http' && defiBrut !== 'route53') {
    deps.ecrireErreur('CADRE_ACME_DEFI : « http » ou « route53 » attendu')
    return 1
  }
  const defi: 'http' | 'route53' | undefined = defiBrut
  const zone = texteNonVide(deps.env['CADRE_ACME_ROUTE53_ZONE'])
  const entete = texteNonVide(deps.env['CADRE_PROXY_ENTETE_SECRET'])
  const volumes = texteNonVide(deps.env['CADRE_VOLUMES'])
  if (volumes !== undefined && volumes !== 'docker' && volumes !== 'registre') {
    deps.ecrireErreur('CADRE_VOLUMES : « docker » ou « registre » attendu')
    return 1
  }
  const hotePublicHub = texteNonVide(deps.env['CADRE_HUB_HOTE_PUBLIC'])
  const portHub = Number(texteNonVide(deps.env['CADRE_HUB_PORT_LOCAL']) ?? '3100')
  const ctx: Contexte = {
    racine: racineAbsolue(deps.env['CADRE_SPAWNER_RACINE'] ?? RACINE_PAR_DEFAUT),
    executeur: deps.executeur,
    ecrire: deps.ecrire,
    ecrireErreur: deps.ecrireErreur,
    ...(deps.demander !== undefined ? { demander: deps.demander } : {}),
    maintenant: deps.maintenant ?? (() => new Date()),
    ...(deps.env['CADRE_ACME_EMAIL'] !== undefined ? { emailAcme: deps.env['CADRE_ACME_EMAIL'] } : {}),
    ...(defi !== undefined ? { defiAcme: defi } : {}),
    ...(zone !== undefined ? { zoneRoute53: zone } : {}),
    ...(entete !== undefined ? { enteteOrigine: entete } : {}),
    ...(volumes === 'registre' ? { volumesSurRegistre: true } : {}),
    ...(hotePublicHub !== undefined ? { hubPublic: { hote: hotePublicHub, port: portHub } } : {}),
    ...(deps.env['CADRE_HUB_URL'] !== undefined && deps.env['CADRE_HUB_URL'] !== '' ? { urlHub: deps.env['CADRE_HUB_URL'] } : {}),
    ...(operateur.length > 0 ? { domainesOperateur: operateur } : {}),
    chargement,
    ...(pilote === 'kubernetes' || commande === 'veiller' ? { k8s: configK8s(deps.env) } : {}),
  }
  // ecs : exigé si c'est le pilote choisi ; pour « veiller », chargé seulement si Terraform a posé le cluster.
  let ctxPilote: Contexte = ctx
  if (pilote === 'ecs' || (commande === 'veiller' && texteNonVide(deps.env['CADRE_ECS_CLUSTER']) !== undefined)) {
    try {
      const config = configEcs(deps.env)
      ctxPilote = { ...ctx, ecs: { aws: deps.aws?.(config) ?? tracerPort(awsSdk(config), deps.ecrire, deps.ecrireErreur), config } }
    } catch (e) {
      deps.ecrireErreur(e instanceof ErreurSpawner ? e.message : 'Configuration ecs invalide')
      return 2
    }
  }
  return lancer(ctxPilote, deps, commande, reste, pilote)
}

const lancer = async (ctx: Contexte, deps: DependancesCli, commande: string, reste: readonly string[], pilote: Pilote): Promise<number> => {
  const { cmd } = pilotageDe(pilote)
  const args = [...reste]
  try {
    switch (commande) {
      case 'creer': {
        const secrets = extraireOption(args, '--secrets')
        exigerArguments(args, 1, 'creer <client.yaml> [--secrets <fichier chiffré>]')
        await cmd.creer(ctx, args[0] ?? '', secrets)
        break
      }
      case 'appliquer':
        exigerArguments(args, 1, 'appliquer <code>')
        await cmd.appliquer(ctx, args[0] ?? '')
        break
      case 'arreter':
        exigerArguments(args, 1, 'arreter <code>')
        await cmd.arreter(ctx, args[0] ?? '')
        break
      case 'demarrer':
        exigerArguments(args, 1, 'demarrer <code>')
        await cmd.demarrer(ctx, args[0] ?? '')
        break
      case 'etat': {
        const ecrire = args.includes('--ecrire')
        if (ecrire) args.splice(args.indexOf('--ecrire'), 1)
        if (args.length > 1) throw new ErreurSpawner('Usage : cadre-spawn etat [<code>] [--ecrire]')
        await cmd.etat(ctx, args[0])
        if (ecrire) {
          const codes = args[0] !== undefined ? [verifierCode(args[0])] : await listerCodes(ctx.racine)
          for (const c of codes) {
            const d = await lireDescripteurClient(ctx.racine, c)
            const p: Pilote = d.pilote ?? pilote
            await rafraichirEtat(ctx, c, pilotageDe(p).pilotage, p)
          }
          ctx.ecrire(`etat.json écrit pour ${String(codes.length)} client(s)`)
        }
        break
      }
      case 'veiller': {
        const brut = extraireOption(args, '--intervalle') ?? deps.env['CADRE_SPAWNER_INTERVALLE_S'] ?? '10'
        const uneFois = args.includes('--une-fois')
        if (uneFois) args.splice(args.indexOf('--une-fois'), 1)
        exigerArguments(args, 0, 'veiller [--intervalle <secondes>] [--une-fois]')
        const secondes = Number(brut)
        if (!Number.isFinite(secondes) || secondes < 1 || secondes > 3600) throw new ErreurSpawner('Intervalle invalide : 1 à 3600 secondes')
        let arret = uneFois
        const stop = (): void => {
          arret = true
        }
        if (!uneFois) {
          process.once('SIGINT', stop)
          process.once('SIGTERM', stop)
        }
        await veiller(ctx, { piloteParDefaut: pilote, intervalleMs: secondes * 1000, continuer: () => !arret, ...verifDe(deps.env) })
        break
      }
      case 'ecouter-lambda': {
        const port = Number(extraireOption(args, '--port') ?? deps.env['AWS_LWA_PORT'] ?? '8080')
        exigerArguments(args, 0, 'ecouter-lambda [--port <n>]')
        if (!Number.isInteger(port) || port < 1 || port > 65535) throw new ErreurSpawner('Port invalide')
        await ecouterLambda(ctx, pilote, port, verifDe(deps.env))
        break
      }
      case 'mettre-a-jour':
        exigerArguments(args, 2, 'mettre-a-jour <code> <version>')
        await cmd.mettreAJour(ctx, args[0] ?? '', args[1] ?? '')
        break
      case 'sauvegarder':
        exigerArguments(args, 1, 'sauvegarder <code>')
        await cmd.sauvegarder(ctx, args[0] ?? '')
        break
      case 'supprimer': {
        const confirmation = extraireOption(args, '--oui-je-confirme')
        exigerArguments(args, 1, 'supprimer <code> [--oui-je-confirme <code>]')
        await cmd.supprimer(ctx, args[0] ?? '', confirmation !== undefined ? { confirmation } : {})
        break
      }
      case 'proxy': {
        const email = extraireOption(args, '--email')
        exigerArguments(args, 0, 'proxy [--email <adresse>]')
        if (pilote !== 'compose') throw new ErreurSpawner('La commande « proxy » ne concerne que le pilote compose : en Kubernetes, l\'entrée est un Ingress fourni par le cluster ; en ECS, l\'ALB posé par Terraform')
        await proxy(ctx, email)
        break
      }
      default:
        deps.ecrireErreur(`Commande inconnue : ${commande}\n\n${AIDE}`)
        return 2
    }
    return 0
  } catch (e) {
    // Seuls des messages maîtrisés (jamais une valeur de secret) sont affichés ; une erreur inattendue reste générique.
    const connue = e instanceof ErreurSpawner || e instanceof ErreurDescripteur || e instanceof ErreurSecrets || e instanceof ErreurRendu || e instanceof ErreurProxy
    deps.ecrireErreur(connue ? e.message : "Erreur inattendue (voir le code d'erreur de la commande appelée)")
    return 1
  }
}

/**
 * Spawner en Lambda : le Lambda Web Adapter relaie chaque invocation (hors HTTP) en POST /events. Une seule passe à la fois
 * (la fonction a aussi une concurrence réservée de 1) ; une invocation arrivée pendant une passe en attend la fin puis
 * en refait une, pour ne jamais laisser une demande déposée entre-temps.
 */
/** Contrôle automatique après création (ecs, kubernetes) : CADRE_VERIF_DELAI_S secondes au plus (défaut 420, 0 : désactivé). */
const verifDe = (env: Readonly<Record<string, string | undefined>>): { readonly verification?: OptionsVerification } => {
  const brut = env['CADRE_VERIF_DELAI_S']
  const s = brut === undefined || brut.trim() === '' ? 420 : Number(brut)
  return Number.isFinite(s) && s > 0 ? { verification: { delaiMs: s * 1000, intervalleMs: 10_000 } } : {}
}

const ecouterLambda = (ctx: Contexte, pilote: Pilote, port: number, verif: { readonly verification?: OptionsVerification }): Promise<void> =>
  new Promise((resoudre) => {
    let enCours: Promise<void> = Promise.resolve()
    const serveur = createServer((req, rep) => {
      if (req.method === 'GET' && req.url === '/sante') {
        rep.writeHead(200, { 'content-type': 'text/plain' }).end('ok')
        return
      }
      if (req.method !== 'POST' || req.url !== '/events') {
        rep.writeHead(404).end()
        return
      }
      req.resume() // le contenu de l'événement ne sert pas : la vérité est dans le registre
      enCours = enCours.then(() => veiller(ctx, { piloteParDefaut: pilote, intervalleMs: 1000, continuer: () => false, ...verif }))
      void enCours.then(() => rep.writeHead(200, { 'content-type': 'application/json' }).end('{"passe":"faite"}'))
    })
    serveur.listen(port, '127.0.0.1', () => ctx.ecrire(`Spawner Lambda : écoute sur 127.0.0.1:${String(port)} (POST /events, GET /sante)`))
    const fin = (): void => {
      serveur.close(() => resoudre())
    }
    process.once('SIGTERM', fin)
    process.once('SIGINT', fin)
  })

const principal = async (): Promise<void> => {
  try {
    await chargerSecretsAws(process.env)
  } catch (e) {
    console.error(e instanceof ErreurSecretsAws ? e.message : 'Secret de démarrage illisible')
    process.exitCode = 1
    return
  }
  const interactif = process.stdin.isTTY
  const code = await executerCli(process.argv.slice(2), {
    executeur: executeurReel,
    env: process.env,
    ecrire: (l) => console.log(l),
    ecrireErreur: (l) => console.error(l),
    ...(interactif
      ? {
          demander: async (question: string) => {
            const rl = createInterface({ input: process.stdin, output: process.stdout })
            try {
              return await rl.question(question)
            } finally {
              rl.close()
            }
          },
        }
      : {}),
  })
  process.exitCode = code
}

const estPointDEntree = (): boolean => {
  const lance = process.argv[1]
  if (lance === undefined) return false
  try {
    return realpathSync(lance) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}

if (estPointDEntree()) void principal()

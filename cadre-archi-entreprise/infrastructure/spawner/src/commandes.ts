import { chown, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseDocument } from 'yaml'
import { lireDescripteur, verifierDomainesLibres, verifierUrlEtAppliLibres, type Descripteur } from './descripteur.ts'
import type { NomBrique, EtatBriqueValeur } from './echanges.ts'
import type { Pilotage } from './etat.ts'
import type { Executeur, ResultatCommande } from './executeur.ts'
import type { OptionsHelm } from './rendu-helm.ts'
import type { ConfigEcs, PortAws } from './aws/port.ts'
import { DOSSIER_ROUTES, FICHIER_ROUTE_HUB, rendreProxy, rendreRouteHub } from './proxy.ts'
import { dossierVolume, MOTIF_SECRET_ORIGINE, nomProjet, rendreCompose, RESEAU_PROXY, VOLUMES } from './rendu-compose.ts'
import {
  creerDossier,
  dossierClient,
  dossierProxy,
  dossierSauvegardes,
  ecrireFichier,
  ErreurSpawner,
  existe,
  FICHIERS,
  lireAutresDescripteurs,
  lireDescripteurClient,
  listerCodes,
  supprimerDossier,
  supprimerFichier,
  verifierCode,
} from './registre.ts'
import {
  chiffrerSecrets,
  completerSecretsGeneres,
  empreinteJeton,
  lireSecretsChiffres,
  secretsManquants,
  type Aleatoire,
  type Secrets,
} from './secrets.ts'

/** Image éphémère des sauvegardes (tar, sans réseau). */
export const IMAGE_SAUVEGARDE = 'alpine:3.20'

/** Chart Helm à installer et réglages propres au cluster (voir rendu-helm.ts). */
export type ConfigK8s = OptionsHelm & { readonly chart: string }

export type Contexte = {
  readonly racine: string
  readonly executeur: Executeur
  readonly ecrire: (ligne: string) => void
  readonly ecrireErreur: (ligne: string) => void
  /** Pose une question et lit la réponse ; absent si l'entrée n'est pas interactive. */
  readonly demander?: (question: string) => Promise<string>
  readonly maintenant: () => Date
  readonly aleatoire?: Aleatoire
  readonly emailAcme?: string
  readonly resolveurTls?: string
  /** Défi ACME du proxy (CADRE_ACME_DEFI) et zone Route 53 (CADRE_ACME_ROUTE53_ZONE). */
  readonly defiAcme?: 'http' | 'route53'
  readonly zoneRoute53?: string
  /** Secret de l'en-tête que le CDN pose vers l'origine (CADRE_PROXY_ENTETE_SECRET) ; absent : pas de CDN. */
  readonly enteteOrigine?: string
  /** Hub publié par le proxy (CADRE_HUB_HOTE_PUBLIC, CADRE_HUB_PORT_LOCAL) ; absent : le hub n'est pas routé. */
  readonly hubPublic?: { readonly hote: string; readonly port: number }
  /** Données des clients sur le disque du registre (CADRE_VOLUMES=registre) plutôt qu'en volumes Docker. */
  readonly volumesSurRegistre?: boolean
  /** URL du hub que l'API du client appelle (CADRE_HUB_URL de la stack) ; absente : l'annuaire du hub n'est pas câblé. */
  readonly urlHub?: string
  /** Domaines de l'opérateur admis chez tous les clients (CADRE_DOMAINES_OPERATEUR). */
  readonly domainesOperateur?: readonly string[]
  /** Verrou du chargement d'un jeu de données (CADRE_CHARGEMENT), rendu vers l'API de chaque client. */
  readonly chargement?: 'actif' | 'inactif'
  /** Réglages du pilote kubernetes (absent en pilote compose). */
  readonly k8s?: ConfigK8s
  /** Pilote ECS : port AWS et réglages posés par Terraform (absent hors AWS). */
  readonly ecs?: { readonly aws: PortAws; readonly config: ConfigEcs }
}

export const MOTIF_VERSION = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/

export const chemins = (ctx: Contexte, code: string) => {
  const dossier = dossierClient(ctx.racine, code)
  return {
    dossier,
    descripteur: join(dossier, FICHIERS.descripteur),
    secrets: join(dossier, FICHIERS.secrets),
    compose: join(dossier, FICHIERS.compose),
    env: join(dossier, FICHIERS.env),
    values: join(dossier, FICHIERS.values),
  }
}

/** Dernières lignes de la sortie d'erreur d'une commande, pour un message lisible. */
export const queue = (texte: string): string => texte.trim().split('\n').slice(-8).join('\n')

export const exiger = (r: ResultatCommande, action: string): ResultatCommande => {
  if (r.code !== 0) throw new ErreurSpawner(`${action} a échoué (code ${String(r.code)})${r.erreur.trim() !== '' ? `\n${queue(r.erreur)}` : ''}`)
  return r
}

/** `docker compose -p cadre-<code> -f compose.yml --env-file .env <args>` depuis le dossier du client. */
const composeClient = (ctx: Contexte, code: string, args: readonly string[]): Promise<ResultatCommande> => {
  const c = chemins(ctx, code)
  return ctx.executeur('docker', ['compose', '-p', nomProjet(code), '-f', c.compose, '--env-file', c.env, ...args], { cwd: c.dossier })
}

const options = (ctx: Contexte) => ({
  racine: ctx.racine,
  ...(ctx.resolveurTls !== undefined ? { resolveurTls: ctx.resolveurTls } : {}),
  ...(ctx.urlHub !== undefined ? { urlHub: ctx.urlHub } : {}),
  ...(ctx.domainesOperateur !== undefined ? { domainesOperateur: ctx.domainesOperateur } : {}),
  ...(ctx.chargement !== undefined ? { chargement: ctx.chargement } : {}),
  ...(ctx.enteteOrigine !== undefined ? { enteteOrigine: ctx.enteteOrigine } : {}),
  ...(ctx.volumesSurRegistre === true ? { volumesSurRegistre: true } : {}),
})

/** UID des conteneurs node (api, mcp, seeds) : propriétaire des dossiers de données montés. */
export const UID_CONTENEURS = 1000

/**
 * Données sur le registre : crée `clients/<code>/donnees/<volume>` (0700) avant le démarrage (un montage exige un dossier
 * existant) et le donne à l'UID des conteneurs. Sans droit de changer le propriétaire (spawner non root), il faut que le
 * spawner tourne sous l'UID 1000, sinon on le dit.
 */
const preparerDonnees = async (ctx: Contexte, code: string): Promise<void> => {
  if (ctx.volumesSurRegistre !== true) return
  for (const v of VOLUMES) {
    const dossier = dossierVolume(ctx.racine, code, v)
    await creerDossier(dossier, 0o700)
    try {
      await chown(dossier, UID_CONTENEURS, UID_CONTENEURS)
    } catch {
      if (process.getuid?.() !== UID_CONTENEURS) ctx.ecrireErreur(`Attention : ${dossier} n'appartient pas à l'UID ${String(UID_CONTENEURS)} (sudo chown -R ${String(UID_CONTENEURS)}:${String(UID_CONTENEURS)} ${dossier})`)
    }
  }
}

export type SecretsRassembles = { readonly secrets: Secrets; readonly generes: boolean; readonly source: string | undefined }

/** Secrets du client : lit `secrets.enc.yaml` (ou la source fournie) et génère en mémoire ceux qui manquent. N'écrit rien. */
export const rassemblerSecrets = async (ctx: Contexte, code: string, source: string | undefined): Promise<SecretsRassembles> => {
  const c = chemins(ctx, code)
  const cheminSource = source ?? ((await existe(c.secrets)) ? c.secrets : undefined)
  const lus = cheminSource !== undefined ? await lireSecretsChiffres(cheminSource, ctx.executeur) : {}
  const { secrets, generes } = completerSecretsGeneres(lus, ctx.aleatoire)
  return { secrets, generes: generes.length > 0, source }
}

/** Écrit `secrets.enc.yaml` si nécessaire : rechiffré s'il y a du nouveau, sinon recopie du fichier fourni (déjà chiffré). */
export const ecrireSecrets = async (ctx: Contexte, code: string, r: SecretsRassembles): Promise<void> => {
  const cible = chemins(ctx, code).secrets
  if (r.generes) await ecrireFichier(cible, await chiffrerSecrets(r.secrets, cible, ctx.executeur, ctx.racine), 0o600)
  else if (r.source !== undefined) await ecrireFichier(cible, await readFile(r.source, 'utf8'), 0o600)
  // Le hub ne garde que l'empreinte du jeton propre au client (comparaison en temps constant côté hub).
  const jeton = r.secrets.CADRE_HUB_JETON
  if (jeton !== undefined) await ecrireFichier(join(chemins(ctx, code).dossier, FICHIERS.jetonHub), `${empreinteJeton(jeton)}\n`, 0o644)
}

export const controlerDomaines = async (ctx: Contexte, d: Descripteur): Promise<void> => {
  const autres = await lireAutresDescripteurs(ctx.racine, d.code, ctx.ecrireErreur)
  verifierDomainesLibres(d, autres, ctx.domainesOperateur)
  verifierUrlEtAppliLibres(d, autres)
}

export const verifierSecretsPresents = (d: Descripteur, secrets: Secrets): void => {
  const manquants = secretsManquants(d, secrets)
  if (manquants.length > 0) {
    throw new ErreurSpawner(
      `Secrets à fournir (fichier chiffré SOPS, voir exemples/secrets.exemple.yaml) : ${manquants.join(', ')}`,
    )
  }
}

/** Écrit compose.yml et .env (0600) du client. */
const ecrireRendu = async (ctx: Contexte, d: Descripteur, secrets: Secrets): Promise<void> => {
  const c = chemins(ctx, d.code)
  const fichiers = rendreCompose(d, secrets, options(ctx))
  await ecrireFichier(c.compose, fichiers['compose.yml'], 0o644)
  await ecrireFichier(c.env, fichiers['.env'], 0o600)
  await preparerDonnees(ctx, d.code)
}

const demarrerStack = async (ctx: Contexte, d: Descripteur): Promise<void> => {
  if (d.etat === 'arrete') {
    ctx.ecrire(`Client ${d.code} : état voulu « arrete », la stack est arrêtée.`)
    exiger(await composeClient(ctx, d.code, ['stop']), 'docker compose stop')
    return
  }
  ctx.ecrire(`Client ${d.code} : docker compose -p ${nomProjet(d.code)} up -d --wait`)
  const r = await composeClient(ctx, d.code, ['up', '-d', '--wait', '--remove-orphans'])
  if (r.code !== 0 && r.erreur.includes(RESEAU_PROXY)) {
    throw new ErreurSpawner(`Le réseau « ${RESEAU_PROXY} » est introuvable : lancer d'abord « cadre-spawn proxy »\n${queue(r.erreur)}`)
  }
  exiger(r, 'docker compose up')
}

/** creer <client.yaml> [--secrets <fichier chiffré>] : valide, génère les secrets manquants, rend, démarre. */
export type OptionsCreation = {
  /** La fiche (et ses secrets fournis) a déjà été déposée dans le registre par le hub : on la lit sur place. */
  readonly depose?: boolean
}

export const creer = async (ctx: Contexte, fichierDescripteur: string, fichierSecrets?: string, opts: OptionsCreation = {}): Promise<void> => {
  let texte: string
  try {
    texte = await readFile(fichierDescripteur, 'utf8')
  } catch {
    throw new ErreurSpawner('Descripteur illisible')
  }
  const d = lireDescripteur(texte)
  if (d.etat === 'supprime') throw new ErreurSpawner('Un client à l\'état « supprime » ne se crée pas')
  const c = chemins(ctx, d.code)
  if (await existe(opts.depose === true ? c.compose : c.descripteur)) throw new ErreurSpawner(`Le client ${d.code} existe déjà : modifier son client.yaml puis « appliquer »`)
  await controlerDomaines(ctx, d)
  const rassembles = await rassemblerSecrets(ctx, d.code, fichierSecrets)
  const { secrets } = rassembles
  verifierSecretsPresents(d, secrets)
  // Tout est validé et rendu en mémoire AVANT d'écrire dans le registre.
  rendreCompose(d, secrets, options(ctx))
  await creerDossier(c.dossier)
  await ecrireFichier(c.descripteur, texte, 0o640)
  await ecrireSecrets(ctx, d.code, rassembles)
  await ecrireRendu(ctx, d, secrets)
  ctx.ecrire(`Client ${d.code} créé dans ${c.dossier}`)
  await demarrerStack(ctx, d)
}

/** appliquer <code> : re-rend depuis client.yaml et applique (idempotent). */
export const appliquer = async (ctx: Contexte, code: string): Promise<void> => {
  const d = await lireDescripteurClient(ctx.racine, code)
  if (d.etat === 'supprime') throw new ErreurSpawner(`Le client ${code} est à l'état « supprime »`)
  await controlerDomaines(ctx, d)
  const rassembles = await rassemblerSecrets(ctx, code, undefined)
  const { secrets } = rassembles
  verifierSecretsPresents(d, secrets)
  await ecrireSecrets(ctx, code, rassembles)
  await ecrireRendu(ctx, d, secrets)
  await demarrerStack(ctx, d)
}

/** Modifie une clé de premier niveau de client.yaml en conservant les commentaires ; retourne le texte précédent. */
export const modifierDescripteur = async (ctx: Contexte, code: string, cle: 'etat' | 'version', valeur: string): Promise<string> => {
  const chemin = chemins(ctx, code).descripteur
  const avant = await readFile(chemin, 'utf8')
  const doc = parseDocument(avant)
  doc.set(cle, valeur)
  const apres = String(doc)
  lireDescripteur(apres) // le résultat doit rester valide
  await ecrireFichier(chemin, apres, 0o640)
  return avant
}

const exigerRendu = async (ctx: Contexte, code: string): Promise<void> => {
  await lireDescripteurClient(ctx.racine, code)
  if (!(await existe(chemins(ctx, code).compose))) throw new ErreurSpawner(`Le client ${code} n'a pas encore été appliqué (compose.yml absent) : lancer « appliquer ${code} »`)
}

export const arreter = async (ctx: Contexte, code: string): Promise<void> => {
  await exigerRendu(ctx, code)
  await modifierDescripteur(ctx, code, 'etat', 'arrete')
  exiger(await composeClient(ctx, code, ['stop']), 'docker compose stop')
  ctx.ecrire(`Client ${code} arrêté (les volumes sont conservés).`)
}

export const demarrer = async (ctx: Contexte, code: string): Promise<void> => {
  await lireDescripteurClient(ctx.racine, code)
  await modifierDescripteur(ctx, code, 'etat', 'actif')
  await appliquer(ctx, code)
}

export const mettreAJour = async (ctx: Contexte, code: string, version: string): Promise<void> => {
  if (!MOTIF_VERSION.test(version)) throw new ErreurSpawner('Version invalide : tag d\'image attendu')
  const avant = await lireDescripteurClient(ctx.racine, code)
  if (avant.version === version) {
    ctx.ecrire(`Client ${code} : déjà en version ${version}`)
    return
  }
  // Maquette validée : la mise à jour est précédée d'une sauvegarde. Si elle échoue, rien n'est changé.
  await sauvegarder(ctx, code)
  const c = chemins(ctx, code)
  const composeAvant = await readFile(c.compose, 'utf8').catch(() => undefined)
  const texteAvant = await modifierDescripteur(ctx, code, 'version', version)
  try {
    const apres = await lireDescripteurClient(ctx.racine, code)
    const rassembles = await rassemblerSecrets(ctx, code, undefined)
    const { secrets } = rassembles
    verifierSecretsPresents(apres, secrets)
    await ecrireSecrets(ctx, code, rassembles)
    await ecrireRendu(ctx, apres, secrets)
    ctx.ecrire(`Client ${code} : ${avant.version} → ${version}`)
    exiger(await composeClient(ctx, code, ['pull']), 'docker compose pull')
    await demarrerStack(ctx, apres)
  } catch (e) {
    // Retour à l'état précédent du registre ; la stack n'a pas été recréée si le téléchargement a échoué.
    await ecrireFichier(c.descripteur, texteAvant, 0o640)
    if (composeAvant !== undefined) await ecrireFichier(c.compose, composeAvant, 0o644)
    ctx.ecrireErreur(`Mise à jour annulée : registre remis en version ${avant.version}. Relancer « appliquer ${code} » si la stack a déjà été recréée.`)
    throw e
  }
}

export const horodatage = (d: Date): string => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')

/** sauvegarder <code> : archive tar.gz du volume `referentiel` du projet, par un conteneur alpine éphémère, sans réseau. */
export const sauvegarder = async (ctx: Contexte, code: string): Promise<string> => {
  await lireDescripteurClient(ctx.racine, code)
  const volume = `${nomProjet(code)}_${VOLUMES[0]}`
  // `docker run -v` créerait un volume vide s'il n'existe pas : on vérifie d'abord, pour ne jamais « sauvegarder » du vide.
  const verif = await ctx.executeur('docker', ['volume', 'inspect', volume])
  if (verif.code !== 0) throw new ErreurSpawner(`Volume ${volume} introuvable : rien à sauvegarder`)
  const dossier = dossierSauvegardes(ctx.racine, code)
  await creerDossier(dossier)
  const fichier = `referentiel-${code}-${horodatage(ctx.maintenant())}.tar.gz`
  // DAC_OVERRIDE : root du conteneur doit lire les fichiers du volume et écrire dans le dossier 0700 de l'hôte ; tout le reste est retiré.
  const r = await ctx.executeur('docker', [
    'run', '--rm', '--network', 'none', '--read-only', '--cap-drop', 'ALL', '--cap-add', 'DAC_OVERRIDE', '--security-opt', 'no-new-privileges:true',
    '-v', `${volume}:/source:ro`,
    '-v', `${dossier}:/sauvegarde`,
    IMAGE_SAUVEGARDE,
    'sh', '-c', 'tar czf "/sauvegarde/$1" -C /source . && tar tzf "/sauvegarde/$1" > /dev/null && chmod 600 "/sauvegarde/$1"', 'sauvegarde', fichier,
  ])
  exiger(r, 'La sauvegarde')
  const chemin = join(dossier, fichier)
  ctx.ecrire(`Sauvegarde du client ${code} : ${chemin}`)
  return chemin
}

export type OptionsSuppression = { readonly confirmation?: string }

/** supprimer <code> : sauvegarde forcée, confirmation en retapant le code, puis arrêt et suppression des volumes. Irréversible. */
export const supprimer = async (ctx: Contexte, code: string, opts: OptionsSuppression = {}): Promise<void> => {
  await exigerRendu(ctx, code)
  await sauvegarder(ctx, code) // si elle échoue, rien n'est supprimé
  const saisie = opts.confirmation ?? (ctx.demander !== undefined ? await ctx.demander(`Suppression IRRÉVERSIBLE du client ${code} et de ses volumes. Retapez le code pour confirmer : `) : undefined)
  if (saisie === undefined || saisie.trim() !== code) {
    throw new ErreurSpawner(`Suppression refusée : confirmation absente ou différente du code (aucun client supprimé ; la sauvegarde reste disponible)`)
  }
  exiger(await composeClient(ctx, code, ['down', '--volumes', '--remove-orphans']), 'docker compose down')
  await supprimerDossier(chemins(ctx, code).dossier)
  ctx.ecrire(`Client ${code} supprimé (registre et volumes). La sauvegarde est conservée dans ${dossierSauvegardes(ctx.racine, code)}`)
}

type LignePs = { readonly Service?: string; readonly State?: string; readonly Health?: string; readonly Status?: string }

const lireSortiePs = (sortie: string): readonly LignePs[] => {
  const texte = sortie.trim()
  if (texte === '') return []
  try {
    const brut: unknown = texte.startsWith('[') ? JSON.parse(texte) : texte.split('\n').map((l) => JSON.parse(l) as unknown)
    return Array.isArray(brut) ? (brut as LignePs[]) : []
  } catch {
    return []
  }
}

const etatClient = async (ctx: Contexte, code: string): Promise<void> => {
  const d = await lireDescripteurClient(ctx.racine, code)
  ctx.ecrire(`${d.code}  version ${d.version}  état voulu ${d.etat}  ${d.url}`)
  if (!(await existe(chemins(ctx, code).compose))) {
    ctx.ecrire('  (non appliqué)')
    return
  }
  const r = await composeClient(ctx, code, ['ps', '--all', '--format', 'json'])
  if (r.code !== 0) {
    ctx.ecrire('  état des briques indisponible (docker injoignable ?)')
    return
  }
  const lignes = lireSortiePs(r.sortie)
  if (lignes.length === 0) ctx.ecrire('  aucun conteneur')
  for (const l of lignes) ctx.ecrire(`  ${l.Service ?? '?'} : ${l.State ?? '?'}${l.Health !== undefined && l.Health !== '' ? ` (${l.Health})` : ''}`)
}

export const etat = async (ctx: Contexte, code?: string): Promise<void> => {
  if (code !== undefined) {
    await etatClient(ctx, verifierCode(code))
    return
  }
  const codes = await listerCodes(ctx.racine)
  if (codes.length === 0) ctx.ecrire('Aucun client dans le registre.')
  for (const c of codes) {
    try {
      await etatClient(ctx, c)
    } catch (e) {
      ctx.ecrire(`${c}  descripteur illisible : ${e instanceof Error ? e.message.split('\n')[0] ?? '' : ''}`)
    }
  }
}

/** proxy [--email <adresse>] : rend et démarre le proxy partagé (crée aussi le réseau `cadre-proxy`). */
export const proxy = async (ctx: Contexte, email?: string): Promise<void> => {
  const emailAcme = email ?? ctx.emailAcme
  if (emailAcme === undefined || emailAcme === '') throw new ErreurSpawner('Adresse de contact Let\'s Encrypt requise : --email <adresse> ou CADRE_ACME_EMAIL')
  const dossier = dossierProxy(ctx.racine)
  const compose = join(dossier, FICHIERS.compose)
  if (ctx.enteteOrigine !== undefined && !MOTIF_SECRET_ORIGINE.test(ctx.enteteOrigine))
    throw new ErreurSpawner('CADRE_PROXY_ENTETE_SECRET : 32 à 256 caractères parmi lettres, chiffres, « - » et « _ »')
  const opts = {
    emailAcme,
    ...(ctx.resolveurTls !== undefined ? { resolveurTls: ctx.resolveurTls } : {}),
    ...(ctx.defiAcme !== undefined ? { defiAcme: ctx.defiAcme } : {}),
    ...(ctx.zoneRoute53 !== undefined ? { zoneRoute53: ctx.zoneRoute53 } : {}),
    ...(ctx.hubPublic !== undefined ? { hub: ctx.hubPublic } : {}),
    derriereCdn: ctx.enteteOrigine !== undefined,
  }
  const contenu = rendreProxy(opts)
  const routeHub = rendreRouteHub(opts)
  await creerDossier(dossier, 0o755)
  await ecrireFichier(compose, contenu, 0o644)
  const env = join(dossier, FICHIERS.env)
  // Le secret de l'en-tête d'origine ne vit que dans ce .env (0600), lu par docker compose sur l'hôte.
  if (ctx.enteteOrigine !== undefined) await ecrireFichier(env, `CADRE_ENTETE_ORIGINE=${ctx.enteteOrigine}\n`, 0o600)
  else await supprimerFichier(env)
  const routes = join(dossier, DOSSIER_ROUTES)
  if (routeHub !== undefined) {
    await creerDossier(routes, 0o755)
    await ecrireFichier(join(routes, FICHIER_ROUTE_HUB), routeHub, 0o644)
    ctx.ecrire(`Proxy : hub publié sur https://${ctx.hubPublic?.hote ?? ''} (le hub doit écouter sur la passerelle Docker, CADRE_HUB_HOTE=172.17.0.1)`)
  } else await supprimerFichier(join(routes, FICHIER_ROUTE_HUB))
  ctx.ecrire('Proxy : docker compose -p cadre-proxy up -d --wait')
  exiger(await ctx.executeur('docker', ['compose', '-p', 'cadre-proxy', '-f', compose, 'up', '-d', '--wait'], { cwd: dossier }), 'docker compose up (proxy)')
}

/** Brique de l'état remonté pour un service Compose (`rendu-python` s'appelle `rendu` côté hub). */
const briqueDeService = (service: string | undefined): NomBrique | undefined =>
  service === 'front' || service === 'api' || service === 'mcp' ? service : service === 'rendu-python' ? 'rendu' : undefined

const valeurDepuisCompose = (l: LignePs, arrete: boolean): EtatBriqueValeur => {
  const sante = l.Health ?? ''
  if (l.State === 'running') return sante === 'unhealthy' ? 'ne-repond-pas' : sante === 'starting' ? 'demarrage' : 'repond'
  if (l.State === 'paused') return 'arretee'
  return arrete ? 'arretee' : 'ne-repond-pas'
}

/** Pilotage compose pour l'état remonté : `docker compose ps --all --format json`. */
export const pilotageCompose: Pilotage = {
  appliquee: (ctx, code) => existe(chemins(ctx, code).compose),
  briques: async (ctx, d) => {
    const r = await composeClient(ctx, d.code, ['ps', '--all', '--format', 'json'])
    if (r.code !== 0) return undefined
    const sortie = new Map<NomBrique, EtatBriqueValeur>()
    for (const l of lireSortiePs(r.sortie)) {
      const nom = briqueDeService(l.Service)
      if (nom !== undefined) sortie.set(nom, valeurDepuisCompose(l, d.etat === 'arrete'))
    }
    return sortie
  },
}

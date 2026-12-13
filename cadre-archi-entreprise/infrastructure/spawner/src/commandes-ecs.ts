import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { ConfigEcs, PortAws, RouteVoulue } from './aws/port.ts'
import {
  chemins,
  controlerDomaines,
  ecrireSecrets,
  exiger,
  horodatage,
  modifierDescripteur,
  MOTIF_VERSION,
  rassemblerSecrets,
  verifierSecretsPresents,
  type Contexte,
  type OptionsCreation,
  type OptionsSuppression,
} from './commandes.ts'
import { lireDescripteur, type Descripteur } from './descripteur.ts'
import type { EtatBriqueValeur, NomBrique } from './echanges.ts'
import type { BriqueObservee, Pilotage } from './etat.ts'
import {
  creerDossier,
  dossierClient,
  dossierSauvegardes,
  ecrireFichier,
  ErreurSpawner,
  existe,
  FICHIERS,
  lireDescripteurClient,
  listerCodes,
  supprimerDossier,
  verifierCode,
} from './registre.ts'
import { dossierVolume } from './rendu-compose.ts'
import { definitionTache, rendreEcs, type NomBriqueEcs, type PlanEcs } from './rendu-ecs.ts'
import type { Secrets } from './secrets.ts'

/**
 * Commandes du pilote ECS Fargate : mêmes verbes que les pilotes compose et kubernetes, appliqués par le port AWS.
 * Le registre (fichiers) est sur l'EFS monté par le spawner (`CADRE_SPAWNER_RACINE`) : les données d'un client sont
 * dans `clients/<code>/donnees/<volume>`, la même arborescence que `CADRE_VOLUMES=registre` sur la VM, ce qui permet
 * au spawner de sauvegarder par un simple `tar`, sans tâche à lancer.
 * `ecs.json` (sans secret) marque un client appliqué et garde le résumé du dernier rendu.
 */

const outils = (ctx: Contexte): { readonly aws: PortAws; readonly config: ConfigEcs } => {
  if (ctx.ecs === undefined) throw new ErreurSpawner('Pilote ecs sans configuration AWS (variables CADRE_ECS_* posées par Terraform)')
  return ctx.ecs
}

const fichierEcs = (ctx: Contexte, code: string): string => join(dossierClient(ctx.racine, code), FICHIERS.ecs)

/** Ordre de démarrage : ce dont une brique dépend d'abord. */
const ORDRE: readonly NomBriqueEcs[] = ['rendu', 'api', 'mcp', 'front']

const planDe = (ctx: Contexte, d: Descripteur, secrets: Secrets): PlanEcs => {
  const { config } = outils(ctx)
  return rendreEcs(d, secrets, {
    registre: config.registre,
    region: config.region,
    groupeJournaux: config.groupeJournaux,
    ...(ctx.urlHub !== undefined ? { urlHub: ctx.urlHub } : {}),
    ...(ctx.domainesOperateur !== undefined ? { domainesOperateur: ctx.domainesOperateur } : {}),
    ...(ctx.chargement !== undefined ? { chargement: ctx.chargement } : {}),
    ...(ctx.enteteOrigine !== undefined ? { enteteOrigine: ctx.enteteOrigine } : {}),
  })
}

/** Applique le plan (idempotent) : secret, espace de noms, points d'accès, rôle, groupes, entrée, définitions, services. */
/**
 * Jeu de démonstration demandé (`donnees_depart`) : copié de l'image du spawner vers `<racine>/jeux/<nom>` (EFS) s'il n'y est pas déjà.
 * Les conteneurs `seeds` des clients le montent ensuite en lecture seule. Jamais d'écrasement d'un jeu déjà présent.
 */
const assurerJeu = async (ctx: Contexte, d: Descripteur): Promise<void> => {
  if (d.donnees_depart === 'aucun') return
  const cible = join(ctx.racine, 'jeux', d.donnees_depart)
  if (await stat(join(cible, 'appliquer.sh')).then((s) => s.isFile(), () => false)) return
  const source = join(process.env['CADRE_JEUX_SOURCE'] ?? '/opt/cadre/jeux-demo', d.donnees_depart)
  if (!(await stat(source).then((s) => s.isDirectory(), () => false))) {
    ctx.ecrireErreur(`Client ${d.code} : jeu ${d.donnees_depart} introuvable dans l'image du spawner (${source}), l'API démarrera sans données`)
    return
  }
  exiger(await ctx.executeur('mkdir', ['-p', cible]), 'Création du dossier du jeu de démonstration')
  exiger(await ctx.executeur('cp', ['-R', `${source}/.`, cible]), 'Copie du jeu de démonstration')
  ctx.ecrire(`Client ${d.code} : jeu ${d.donnees_depart} copié sur l'EFS (${cible})`)
}

const appliquerStack = async (ctx: Contexte, d: Descripteur, secrets: Secrets): Promise<void> => {
  const { aws, config } = outils(ctx)
  const plan = planDe(ctx, d, secrets) // valide tout avant le premier appel AWS
  ctx.ecrire(`Client ${d.code} : secret ${plan.nomSecret}, espace de noms ${plan.espaceNoms}`)
  await assurerJeu(ctx, d)
  const arnSecret = await aws.ecrireSecret(d.code, plan.nomSecret, plan.valeursSecret)
  await aws.assurerEspaceNoms(d.code, plan.espaceNoms)
  const points = new Map<string, { readonly id: string; readonly arn: string }>()
  for (const v of plan.volumes) points.set(v.nom, await aws.assurerPointAcces(d.code, v))
  const roleTache = await aws.assurerRoleTache(d.code, [...points.values()].map((p) => p.arn))
  ctx.ecrire(`Client ${d.code} : groupes de sécurité par brique (${plan.briques.map((b) => b.nom).join(', ')})`)
  const groupes = await aws.assurerGroupes(d.code, plan.briques.map((b) => ({ brique: b.nom, entrees: b.entrees, sorties: b.sorties })))
  const routes: RouteVoulue[] = plan.briques.flatMap((b) =>
    b.cible === undefined ? [] : b.cible.routes.map((r) => ({ brique: b.nom, port: b.cible?.port ?? 0, sante: b.cible?.sante ?? '/', hote: r.hote, ...(r.chemins !== undefined ? { chemins: r.chemins } : {}), ordre: r.ordre })),
  )
  const cibles = await aws.assurerEntree(d.code, routes, plan.entete)
  const ids = new Map([...points].map(([nom, p]) => [nom, p.id]))
  for (const nom of ORDRE) {
    const b = plan.briques.find((x) => x.nom === nom)
    if (b === undefined) continue
    const definition = await aws.enregistrerDefinition(
      definitionTache(plan, b, { region: config.region, groupeJournaux: config.groupeJournaux, roleExecution: config.roleExecution, roleTache, efs: config.efs, architecture: config.architecture, arnSecret, pointsAcces: ids }),
    )
    const groupe = groupes.get(nom)
    if (groupe === undefined) throw new ErreurSpawner(`Groupe de sécurité manquant pour ${nom}`)
    const cible = cibles.get(nom)
    await aws.assurerService(d.code, {
      brique: nom,
      definition,
      groupe,
      nombre: plan.arrete ? 0 : 1,
      espaceNoms: plan.espaceNoms,
      ...(b.publie !== undefined ? { publie: b.publie } : {}),
      ...(cible !== undefined && b.cible !== undefined ? { cible: { arn: cible, port: b.cible.port } } : {}),
    })
    ctx.ecrire(`Client ${d.code} : service ${plan.prefixe}-${nom} (${String(b.cpu)} CPU, ${String(b.memoire)} Mio)`)
  }
  const resume = { code: d.code, version: d.version, briques: plan.briques.map((b) => b.nom), volumes: plan.volumes.map((v) => v.nom), arrete: plan.arrete }
  await ecrireFichier(fichierEcs(ctx, d.code), `${JSON.stringify(resume, null, 2)}\n`, 0o644)
}

const exigerRendu = async (ctx: Contexte, code: string): Promise<Descripteur> => {
  const d = await lireDescripteurClient(ctx.racine, code)
  if (!(await existe(fichierEcs(ctx, code)))) throw new ErreurSpawner(`Le client ${code} n'a pas encore été appliqué (ecs.json absent) : lancer « appliquer ${code} »`)
  return d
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
  if (await existe(opts.depose === true ? fichierEcs(ctx, d.code) : c.descripteur)) throw new ErreurSpawner(`Le client ${d.code} existe déjà : modifier son client.yaml puis « appliquer »`)
  await controlerDomaines(ctx, d)
  const rassembles = await rassemblerSecrets(ctx, d.code, fichierSecrets)
  const { secrets } = rassembles
  verifierSecretsPresents(d, secrets)
  planDe(ctx, d, secrets) // tout est validé en mémoire avant d'écrire
  await creerDossier(c.dossier)
  await ecrireFichier(c.descripteur, texte, 0o640)
  await ecrireSecrets(ctx, d.code, rassembles)
  ctx.ecrire(`Client ${d.code} créé dans ${c.dossier}`)
  await appliquerStack(ctx, d, secrets)
}

export const appliquer = async (ctx: Contexte, code: string): Promise<void> => {
  const d = await lireDescripteurClient(ctx.racine, code)
  if (d.etat === 'supprime') throw new ErreurSpawner(`Le client ${code} est à l'état « supprime »`)
  await controlerDomaines(ctx, d)
  const rassembles = await rassemblerSecrets(ctx, code, undefined)
  const { secrets } = rassembles
  verifierSecretsPresents(d, secrets)
  await ecrireSecrets(ctx, code, rassembles)
  await appliquerStack(ctx, d, secrets)
}

/** arreter <code> : services à 0 tâche (données EFS conservées). */
export const arreter = async (ctx: Contexte, code: string): Promise<void> => {
  await exigerRendu(ctx, code)
  await modifierDescripteur(ctx, code, 'etat', 'arrete')
  await outils(ctx).aws.mettreAEchelle(code, 0)
  ctx.ecrire(`Client ${code} arrêté (0 tâche, données conservées sur l'EFS).`)
}

export const demarrer = async (ctx: Contexte, code: string): Promise<void> => {
  await lireDescripteurClient(ctx.racine, code)
  await modifierDescripteur(ctx, code, 'etat', 'actif')
  await appliquer(ctx, code)
}

/** Sauvegarde le référentiel s'il existe ; sinon (API jamais démarrée) il n'y a rien à sauvegarder et l'opération continue. */
const sauvegarderSiReferentiel = async (ctx: Contexte, code: string): Promise<void> => {
  const referentiel = dossierVolume(ctx.racine, code, 'referentiel')
  if (await stat(referentiel).then((x) => x.isDirectory(), () => false)) await sauvegarder(ctx, code)
  else ctx.ecrire(`Client ${code} : aucun référentiel (${referentiel}), sauvegarde ignorée`)
}

export const mettreAJour = async (ctx: Contexte, code: string, version: string): Promise<void> => {
  if (!MOTIF_VERSION.test(version)) throw new ErreurSpawner('Version invalide : tag d\'image attendu')
  const avant = await lireDescripteurClient(ctx.racine, code)
  if (avant.version === version) {
    ctx.ecrire(`Client ${code} : déjà en version ${version}`)
    return
  }
  // Référentiel jamais créé (l'API n'a jamais démarré) : rien à sauvegarder, la mise à jour ne doit pas en dépendre.
  await sauvegarderSiReferentiel(ctx, code)
  const c = chemins(ctx, code)
  const texteAvant = await modifierDescripteur(ctx, code, 'version', version)
  try {
    const apres = await lireDescripteurClient(ctx.racine, code)
    const rassembles = await rassemblerSecrets(ctx, code, undefined)
    verifierSecretsPresents(apres, rassembles.secrets)
    await ecrireSecrets(ctx, code, rassembles)
    ctx.ecrire(`Client ${code} : ${avant.version} → ${version}`)
    await appliquerStack(ctx, apres, rassembles.secrets)
  } catch (e) {
    await ecrireFichier(c.descripteur, texteAvant, 0o640)
    ctx.ecrireErreur(`Mise à jour annulée : registre remis en version ${avant.version}. Relancer « appliquer ${code} » si des services ont déjà changé.`)
    throw e
  }
}

/** sauvegarder <code> : tar.gz du référentiel, lu directement sur l'EFS monté (aucune tâche à lancer), vérifié puis rangé en 0600. */
export const sauvegarder = async (ctx: Contexte, code: string): Promise<string> => {
  await exigerRendu(ctx, code)
  const source = dossierVolume(ctx.racine, code, 'referentiel')
  if (!(await stat(source).then((s) => s.isDirectory(), () => false)))
    throw new ErreurSpawner(`Référentiel introuvable sur l'EFS (${source}) : rien à sauvegarder`)
  const dossier = dossierSauvegardes(ctx.racine, code)
  await creerDossier(dossier)
  const chemin = join(dossier, `referentiel-${code}-${horodatage(ctx.maintenant())}.tar.gz`)
  exiger(await ctx.executeur('tar', ['czf', chemin, '-C', source, '.']), 'La sauvegarde (tar)')
  exiger(await ctx.executeur('tar', ['tzf', chemin]), 'La vérification de la sauvegarde')
  exiger(await ctx.executeur('chmod', ['600', chemin]), 'chmod de la sauvegarde')
  ctx.ecrire(`Sauvegarde du client ${code} : ${chemin}`)
  return chemin
}

/** supprimer <code> : sauvegarde forcée, confirmation, puis services, entrée, groupes, points d'accès, rôle, secret, données. */
export const supprimer = async (ctx: Contexte, code: string, opts: OptionsSuppression = {}): Promise<void> => {
  await exigerRendu(ctx, code)
  await sauvegarderSiReferentiel(ctx, code) // si elle échoue (référentiel présent), rien n'est supprimé
  const saisie = opts.confirmation ?? (ctx.demander !== undefined ? await ctx.demander(`Suppression IRRÉVERSIBLE du client ${code}, de ses services et de ses données. Retapez le code pour confirmer : `) : undefined)
  if (saisie === undefined || saisie.trim() !== code) {
    throw new ErreurSpawner('Suppression refusée : confirmation absente ou différente du code (aucun client supprimé ; la sauvegarde reste disponible)')
  }
  const { aws } = outils(ctx)
  // Ordre imposé par AWS : plus de tâche (donc plus d'interface réseau) avant de retirer les groupes de sécurité.
  await aws.supprimerServices(code)
  await aws.supprimerEntree(code)
  await aws.supprimerGroupes(code)
  await aws.supprimerPointsAcces(code)
  await aws.supprimerDefinitions(code)
  await aws.supprimerRoleTache(code)
  await aws.supprimerSecret(`cadre/clients/${code}`)
  await aws.supprimerEspaceNoms(`cadre-${code}`)
  await supprimerDossier(chemins(ctx, code).dossier)
  ctx.ecrire(`Client ${code} supprimé (services, réseau, rôle, secret, données et registre). La sauvegarde est conservée dans ${dossierSauvegardes(ctx.racine, code)}`)
}

export const valeurBrique = (e: { readonly voulu: number; readonly enCours: number; readonly deploiement: string; readonly sain?: boolean }): EtatBriqueValeur => {
  if (e.voulu === 0) return 'arretee'
  if (e.deploiement === 'echec') return 'ne-repond-pas'
  // Les tâches tournent ET l'ALB juge les cibles saines (briques exposées) : sinon la brique démarre encore.
  if (e.enCours >= e.voulu && e.deploiement === 'termine') return e.sain === false ? 'demarrage' : 'repond'
  return e.deploiement === 'en_cours' ? 'demarrage' : 'ne-repond-pas'
}

const etatClient = async (ctx: Contexte, code: string): Promise<void> => {
  const d = await lireDescripteurClient(ctx.racine, code)
  ctx.ecrire(`${d.code}  version ${d.version}  état voulu ${d.etat}  ECS Fargate  ${d.url}`)
  if (!(await existe(fichierEcs(ctx, code)))) {
    ctx.ecrire('  (non appliqué)')
    return
  }
  const services = await outils(ctx).aws.etatServices(code)
  if (services === undefined) {
    ctx.ecrire('  état des services indisponible (AWS injoignable ?)')
    return
  }
  if (services.size === 0) ctx.ecrire('  aucun service')
  for (const [nom, e] of services) ctx.ecrire(`  ${nom} : ${String(e.enCours)}/${String(e.voulu)} tâche(s), déploiement ${e.deploiement}`)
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

/** Pilotage ECS pour l'état remonté : état des services (tâches voulues, en cours, déploiement). */
export const pilotageEcs: Pilotage = {
  appliquee: (ctx, code) => existe(fichierEcs(ctx, code)),
  briques: async (ctx, d) => {
    const services = await outils(ctx).aws.etatServices(d.code)
    if (services === undefined) return undefined
    const sortie = new Map<NomBrique, BriqueObservee>()
    for (const [nom, e] of services) sortie.set(nom, { valeur: valeurBrique(e), ...(e.detail !== undefined ? { detail: e.detail } : {}) })
    return sortie
  },
}

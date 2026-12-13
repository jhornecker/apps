import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { lireDescripteur, type Descripteur } from './descripteur.ts'
import type { EtatBriqueValeur, NomBrique } from './echanges.ts'
import type { BriqueObservee, Pilotage } from './etat.ts'
import type { OptionsCommande, ResultatCommande } from './executeur.ts'
import {
  chemins,
  controlerDomaines,
  ecrireSecrets,
  exiger,
  horodatage,
  modifierDescripteur,
  MOTIF_VERSION,
  queue,
  rassemblerSecrets,
  verifierSecretsPresents,
  type Contexte,
  type OptionsCreation,
  type OptionsSuppression,
} from './commandes.ts'
import {
  creerDossier,
  dossierSauvegardes,
  ecrireFichier,
  ErreurSpawner,
  existe,
  lireDescripteurClient,
  listerCodes,
  supprimerDossier,
  verifierCode,
} from './registre.ts'
import { deploymentApi, nomNamespace, nomRelease, rendreNamespace, rendreValeursHelm, type OptionsHelm } from './rendu-helm.ts'
import type { Secrets } from './secrets.ts'

/**
 * Commandes du pilote Kubernetes (LLD § 2.2) : mêmes verbes que le pilote compose, appliqués par `kubectl` et `helm`
 * via l'exécuteur injectable. Un client = un namespace `cadre-<code>` = une release Helm `cadre-<code>`.
 * Les secrets ne sont jamais écrits sur disque en clair : le Secret est envoyé à `kubectl` par l'entrée standard.
 */

const config = (ctx: Contexte): NonNullable<Contexte['k8s']> => {
  if (ctx.k8s === undefined) throw new ErreurSpawner('Pilote kubernetes sans configuration du chart (CADRE_K8S_CHART)')
  return ctx.k8s
}

const optionsHelm = (ctx: Contexte): OptionsHelm => {
  // Le chart ne fait pas partie des options de rendu (il sert à la commande helm).
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { chart, ...reste } = config(ctx)
  return { ...reste, ...(ctx.urlHub !== undefined ? { urlHub: ctx.urlHub } : {}), ...(ctx.domainesOperateur !== undefined ? { domainesOperateur: ctx.domainesOperateur } : {}), ...(ctx.chargement !== undefined ? { chargement: ctx.chargement } : {}) }
}

const kubectl = (ctx: Contexte, args: readonly string[], options?: OptionsCommande): Promise<ResultatCommande> => ctx.executeur('kubectl', args, options)

/** Échec sans la sortie d'erreur : pour les commandes qui manipulent des secrets. */
const exigerSansDetail = (r: ResultatCommande, action: string): void => {
  if (r.code !== 0) throw new ErreurSpawner(`${action} a échoué (code ${String(r.code)}, détail non affiché : la commande manipule des secrets)`)
}

/** Écrit values.yaml puis applique namespace, Secret, et enfin la release Helm (idempotent). */
const appliquerStack = async (ctx: Contexte, d: Descripteur, secrets: Secrets): Promise<void> => {
  const c = chemins(ctx, d.code)
  const fichiers = rendreValeursHelm(d, secrets, optionsHelm(ctx))
  await ecrireFichier(c.values, fichiers['values.yaml'], 0o644)
  const ns = nomNamespace(d.code)
  ctx.ecrire(`Client ${d.code} : kubectl apply (namespace ${ns}, Secret cadre-secrets)`)
  exiger(await kubectl(ctx, ['apply', '-f', '-'], { entree: rendreNamespace(d.code) }), 'kubectl apply (namespace)')
  // Application côté serveur : pas d'annotation « last-applied » qui recopierait les secrets dans l'objet.
  exigerSansDetail(
    await kubectl(ctx, ['apply', '--server-side', '--force-conflicts', '--field-manager=cadre-spawn', '-f', '-'], { entree: fichiers['secret.yaml'] }),
    'kubectl apply (Secret)',
  )
  if (d.etat === 'arrete') ctx.ecrire(`Client ${d.code} : état voulu « arrete », la release est installée avec 0 réplica.`)
  ctx.ecrire(`Client ${d.code} : helm upgrade --install ${nomRelease(d.code)} -n ${ns} --wait`)
  exiger(await ctx.executeur('helm', ['upgrade', '--install', nomRelease(d.code), config(ctx).chart, '-n', ns, '-f', c.values, '--wait']), 'helm upgrade')
}

const exigerRendu = async (ctx: Contexte, code: string): Promise<Descripteur> => {
  const d = await lireDescripteurClient(ctx.racine, code)
  if (!(await existe(chemins(ctx, code).values))) throw new ErreurSpawner(`Le client ${code} n'a pas encore été appliqué (values.yaml absent) : lancer « appliquer ${code} »`)
  return d
}

/** creer <client.yaml> [--secrets <fichier chiffré>] : valide, génère les secrets manquants, rend, applique. */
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
  if (await existe(opts.depose === true ? c.values : c.descripteur)) throw new ErreurSpawner(`Le client ${d.code} existe déjà : modifier son client.yaml puis « appliquer »`)
  await controlerDomaines(ctx, d)
  const rassembles = await rassemblerSecrets(ctx, d.code, fichierSecrets)
  const { secrets } = rassembles
  verifierSecretsPresents(d, secrets)
  // Tout est validé et rendu en mémoire AVANT d'écrire dans le registre.
  rendreValeursHelm(d, secrets, optionsHelm(ctx))
  await creerDossier(c.dossier)
  await ecrireFichier(c.descripteur, texte, 0o640)
  await ecrireSecrets(ctx, d.code, rassembles)
  ctx.ecrire(`Client ${d.code} créé dans ${c.dossier}`)
  await appliquerStack(ctx, d, secrets)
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
  await appliquerStack(ctx, d, secrets)
}

/** arreter <code> : réplicas à 0 (les PVC sont conservés) ; l'état voulu « arrete » est noté dans client.yaml. */
export const arreter = async (ctx: Contexte, code: string): Promise<void> => {
  await exigerRendu(ctx, code)
  await modifierDescripteur(ctx, code, 'etat', 'arrete')
  exiger(await kubectl(ctx, ['scale', 'deployment', '--all', '--replicas=0', '-n', nomNamespace(code)]), 'kubectl scale')
  ctx.ecrire(`Client ${code} arrêté (réplicas à 0, volumes conservés).`)
}

/** demarrer <code> : état « actif » puis application : le rendu remet les réplicas prévus par le chart. */
export const demarrer = async (ctx: Contexte, code: string): Promise<void> => {
  await lireDescripteurClient(ctx.racine, code)
  await modifierDescripteur(ctx, code, 'etat', 'actif')
  await appliquer(ctx, code)
}

/** mettre-a-jour <code> <version> : change le tag des images et relance la release (les nœuds tirent les nouvelles images). */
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
  const valuesAvant = await readFile(c.values, 'utf8').catch(() => undefined)
  const texteAvant = await modifierDescripteur(ctx, code, 'version', version)
  try {
    const apres = await lireDescripteurClient(ctx.racine, code)
    const rassembles = await rassemblerSecrets(ctx, code, undefined)
    const { secrets } = rassembles
    verifierSecretsPresents(apres, secrets)
    await ecrireSecrets(ctx, code, rassembles)
    ctx.ecrire(`Client ${code} : ${avant.version} → ${version}`)
    await appliquerStack(ctx, apres, secrets)
  } catch (e) {
    await ecrireFichier(c.descripteur, texteAvant, 0o640)
    if (valuesAvant !== undefined) await ecrireFichier(c.values, valuesAvant, 0o644)
    ctx.ecrireErreur(`Mise à jour annulée : registre remis en version ${avant.version}. Relancer « appliquer ${code} » si la release a déjà été modifiée.`)
    throw e
  }
}

/**
 * sauvegarder <code> : archive tar.gz du référentiel, produite DANS le pod de l'API par `kubectl exec` (tar, puis base64 car
 * l'exécuteur lit du texte), décodée et vérifiée (gzip complet, tar non vide) avant d'être rangée en 0600.
 */
export const sauvegarder = async (ctx: Contexte, code: string): Promise<string> => {
  const d = await exigerRendu(ctx, code)
  const r = await kubectl(ctx, ['exec', '-n', nomNamespace(code), `deploy/${deploymentApi(d)}`, '-c', 'api', '--', 'sh', '-c', 'tar czf - -C /data/referentiel . | base64'])
  exiger(r, 'La sauvegarde (kubectl exec)')
  const archive = Buffer.from(r.sortie.replace(/\s+/g, ''), 'base64')
  try {
    // gunzip contrôle la somme de contrôle : une sortie tronquée est refusée. 1024 octets : un tar vide (deux blocs de fin).
    if (gunzipSync(archive).length < 1024) throw new Error('vide')
  } catch {
    throw new ErreurSpawner('La sauvegarde a échoué : archive reçue invalide ou vide (le pod de l\'API est-il démarré ?)')
  }
  const dossier = dossierSauvegardes(ctx.racine, code)
  await creerDossier(dossier)
  const chemin = join(dossier, `referentiel-${code}-${horodatage(ctx.maintenant())}.tar.gz`)
  await ecrireFichier(chemin, archive, 0o600)
  ctx.ecrire(`Sauvegarde du client ${code} : ${chemin}`)
  return chemin
}

/** supprimer <code> : sauvegarde forcée, confirmation en retapant le code, puis helm uninstall et suppression du namespace. */
export const supprimer = async (ctx: Contexte, code: string, opts: OptionsSuppression = {}): Promise<void> => {
  await exigerRendu(ctx, code)
  await sauvegarder(ctx, code) // si elle échoue, rien n'est supprimé
  const saisie = opts.confirmation ?? (ctx.demander !== undefined ? await ctx.demander(`Suppression IRRÉVERSIBLE du client ${code}, de son namespace et de ses PVC. Retapez le code pour confirmer : `) : undefined)
  if (saisie === undefined || saisie.trim() !== code) {
    throw new ErreurSpawner(`Suppression refusée : confirmation absente ou différente du code (aucun client supprimé ; la sauvegarde reste disponible)`)
  }
  const ns = nomNamespace(code)
  const u = await ctx.executeur('helm', ['uninstall', nomRelease(code), '-n', ns, '--wait'])
  if (u.code !== 0 && !u.erreur.includes('not found')) exiger(u, 'helm uninstall')
  exiger(await kubectl(ctx, ['delete', 'namespace', ns, '--ignore-not-found', '--wait=true']), 'kubectl delete namespace')
  await supprimerDossier(chemins(ctx, code).dossier)
  ctx.ecrire(`Client ${code} supprimé (release, namespace, PVC et registre). La sauvegarde est conservée dans ${dossierSauvegardes(ctx.racine, code)}`)
}

type Pod = {
  readonly metadata?: { readonly name?: string }
  readonly status?: {
    readonly phase?: string
    readonly containerStatuses?: readonly {
      readonly name?: string
      readonly ready?: boolean
      readonly restartCount?: number
      readonly state?: { readonly waiting?: { readonly reason?: string; readonly message?: string }; readonly terminated?: { readonly reason?: string; readonly message?: string } }
      readonly lastState?: { readonly terminated?: { readonly reason?: string } }
    }[]
  }
}

const lirePods = (sortie: string): readonly Pod[] => {
  try {
    const brut = JSON.parse(sortie) as { items?: unknown }
    return Array.isArray(brut.items) ? (brut.items as Pod[]) : []
  } catch {
    return []
  }
}

const etatClient = async (ctx: Contexte, code: string): Promise<void> => {
  const d = await lireDescripteurClient(ctx.racine, code)
  ctx.ecrire(`${d.code}  version ${d.version}  état voulu ${d.etat}  topologie ${d.kubernetes.topologie}  ${d.url}`)
  if (!(await existe(chemins(ctx, code).values))) {
    ctx.ecrire('  (non appliqué)')
    return
  }
  const r = await kubectl(ctx, ['get', 'pods', '-n', nomNamespace(code), '-o', 'json'])
  if (r.code !== 0) {
    ctx.ecrire(`  état des pods indisponible (cluster injoignable ?)\n${queue(r.erreur)}`.trimEnd())
    return
  }
  const pods = lirePods(r.sortie)
  if (pods.length === 0) ctx.ecrire('  aucun pod')
  for (const p of pods) {
    const conteneurs = p.status?.containerStatuses ?? []
    const prets = conteneurs.filter((x) => x.ready === true).length
    const relances = conteneurs.reduce((n, x) => n + (x.restartCount ?? 0), 0)
    ctx.ecrire(`  ${p.metadata?.name ?? '?'} : ${p.status?.phase ?? '?'} (prêt ${String(prets)}/${String(conteneurs.length)}, redémarrages ${String(relances)})`)
  }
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

const NOMS_BRIQUES: readonly string[] = ['front', 'api', 'rendu', 'mcp']

/** Pilotage kubernetes pour l'état remonté : `kubectl get pods -o json`, un conteneur par brique (les deux topologies). */
export const pilotageK8s: Pilotage = {
  appliquee: (ctx, code) => existe(chemins(ctx, code).values),
  briques: async (ctx, d) => {
    const r = await kubectl(ctx, ['get', 'pods', '-n', nomNamespace(d.code), '-o', 'json'])
    if (r.code !== 0) return undefined
    const sortie = new Map<NomBrique, BriqueObservee>()
    const rang: Record<EtatBriqueValeur, number> = { repond: 3, demarrage: 2, 'ne-repond-pas': 1, arretee: 0, desactivee: 0, inconnu: 0 }
    for (const p of lirePods(r.sortie)) {
      for (const c of p.status?.containerStatuses ?? []) {
        const nom = c.name
        if (nom === undefined || !NOMS_BRIQUES.includes(nom)) continue
        const attente = c.state?.waiting?.reason
        const valeur: EtatBriqueValeur = c.ready === true ? 'repond' : attente === 'ContainerCreating' || attente === 'PodInitializing' ? 'demarrage' : 'ne-repond-pas'
        const avant = sortie.get(nom as NomBrique)
        const valeurAvant = avant === undefined ? undefined : typeof avant === 'string' ? avant : avant.valeur
        // Cause lisible : raison d'attente ou d'arrêt du conteneur (ImagePullBackOff, CrashLoopBackOff, OOMKilled…).
        const raison = attente ?? c.state?.terminated?.reason ?? c.lastState?.terminated?.reason
        const message = c.state?.waiting?.message ?? c.state?.terminated?.message
        const detail = valeur === 'repond' ? undefined : [raison, message?.slice(0, 200), p.status?.phase !== undefined && p.status.phase !== 'Running' ? `pod ${p.status.phase}` : undefined].filter((x) => x !== undefined && x !== '').join(' : ')
        // Plusieurs réplicas : la brique répond si l'un d'eux répond.
        if (valeurAvant === undefined || rang[valeur] > rang[valeurAvant]) sortie.set(nom as NomBrique, detail !== undefined && detail !== '' ? { valeur, detail } : valeur)
      }
    }
    return sortie
  },
}

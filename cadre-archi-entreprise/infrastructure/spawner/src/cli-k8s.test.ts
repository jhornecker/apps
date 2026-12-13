import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { stringify } from 'yaml'
import { beforeEach, describe, expect, it } from 'vitest'
import { executerCli, type DependancesCli } from './cli.ts'
import { CHEMIN_EXEMPLE, descripteurExemple, texteExemple } from './essais/fixtures.ts'
import type { Executeur, OptionsCommande } from './executeur.ts'

type Appel = { commande: string; args: readonly string[]; options: OptionsCommande | undefined }

const SECRET_OIDC = 'secret-oidc-essai-k8s'
const ARCHIVE_TAR = gzipSync(Buffer.alloc(2048, 1)) // une « archive » valide : gzip d'au moins deux blocs tar

type Reponses = {
  /** Remplace la réponse d'une commande (clé : « commande arg0 arg1 » en préfixe). */
  readonly echoue?: (commande: string, args: readonly string[]) => boolean
  readonly archive?: string
  readonly pods?: unknown
}

/** Exécuteur factice : sops, kubectl et helm simulés ; aucun appel réel. */
const fabrique = (rep: Reponses = {}) => {
  const appels: Appel[] = []
  const executeur: Executeur = (commande, args, options) => {
    appels.push({ commande, args, options })
    if (rep.echoue?.(commande, args) === true) return Promise.resolve({ code: 1, sortie: '', erreur: 'échec simulé' })
    if (commande === 'sops' && args[0] === '-d') return Promise.resolve({ code: 0, sortie: `CADRE_OIDC_CLIENT_SECRET: ${SECRET_OIDC}\n`, erreur: '' })
    if (commande === 'sops' && args[0] === '-e') {
      // Le clair est dans le fichier temporaire (dernier argument) : on l'expose comme `entree` pour les assertions.
      const clair = readFileSync(String(args[args.length - 1]), 'utf8')
      appels[appels.length - 1] = { commande, args, options: { ...options, entree: clair } }
      return Promise.resolve({ code: 0, sortie: `sops-chiffre:\n${clair.replace(/: .*/g, ': ENC')}`, erreur: '' })
    }
    if (commande === 'kubectl' && args[0] === 'exec') return Promise.resolve({ code: 0, sortie: rep.archive ?? `${ARCHIVE_TAR.toString('base64').replace(/(.{76})/g, '$1\n')}\n`, erreur: '' })
    if (commande === 'kubectl' && args[0] === 'get') return Promise.resolve({ code: 0, sortie: JSON.stringify(rep.pods ?? { items: [] }), erreur: '' })
    return Promise.resolve({ code: 0, sortie: '', erreur: '' })
  }
  return { appels, executeur }
}

let racine = ''
let sorties: string[] = []
let erreurs: string[] = []

beforeEach(() => {
  racine = mkdtempSync(join(tmpdir(), 'cadre-spawn-k8s-'))
  sorties = []
  erreurs = []
})

const CHART = '/chart/cadre'

const deps = (executeur: Executeur, extra: Partial<DependancesCli> = {}, env: Record<string, string> = {}): DependancesCli => ({
  executeur,
  env: { CADRE_SPAWNER_RACINE: racine, CADRE_K8S_CHART: CHART, ...env },
  ecrire: (l) => sorties.push(l),
  ecrireErreur: (l) => erreurs.push(l),
  maintenant: () => new Date('2026-12-11T10:30:00Z'),
  ...extra,
})

const secretsChiffres = (): string => {
  const chemin = join(racine, 'fournis.enc.yaml')
  writeFileSync(chemin, 'sops: fictif\n')
  return chemin
}

const K = ['--pilote', 'kubernetes']
const creerAcme = (executeur: Executeur, extra: string[] = K): Promise<number> => executerCli([...extra, 'creer', CHEMIN_EXEMPLE, '--secrets', secretsChiffres()], deps(executeur))
const dossier = (f: string): string => join(racine, 'clients', 'acme', f)
const lignes = (appels: readonly Appel[], commande: string): string[] => appels.filter((a) => a.commande === commande).map((a) => a.args.join(' '))

describe('cadre-spawn --pilote kubernetes : creer', () => {
  it('rend values.yaml, applique le namespace et le Secret, puis la release Helm, dans cet ordre', async () => {
    const { appels, executeur } = fabrique()
    expect(await creerAcme(executeur)).toBe(0)
    const sequence = appels.filter((a) => a.commande !== 'sops').map((a) => `${a.commande} ${a.args[0] ?? ''}`)
    expect(sequence).toEqual(['kubectl apply', 'kubectl apply', 'helm upgrade'])
    const [ns, secret] = appels.filter((a) => a.commande === 'kubectl')
    expect(ns?.args).toEqual(['apply', '-f', '-'])
    expect(ns?.options?.entree).toMatch(/kind: Namespace[\s\S]*name: cadre-acme/)
    expect(secret?.args).toEqual(['apply', '--server-side', '--force-conflicts', '--field-manager=cadre-spawn', '-f', '-'])
    expect(secret?.options?.entree).toContain(SECRET_OIDC)
    expect(secret?.options?.entree).toMatch(/namespace: cadre-acme/)
    expect(lignes(appels, 'helm')).toEqual([`upgrade --install cadre-acme ${CHART} -n cadre-acme -f ${dossier('values.yaml')} --wait`])
  })

  it('n\'écrit aucun secret en clair : ni dans values.yaml, ni sur disque, ni dans les arguments', async () => {
    const { appels, executeur } = fabrique()
    expect(await creerAcme(executeur)).toBe(0)
    expect(existsSync(dossier('values.yaml'))).toBe(true)
    expect(existsSync(dossier('compose.yml'))).toBe(false)
    expect(existsSync(dossier('.env'))).toBe(false)
    expect(existsSync(dossier('secret.yaml'))).toBe(false)
    expect(statSync(dossier('secrets.enc.yaml')).mode & 0o777).toBe(0o600)
    // jeton-hub.sha256 : empreinte SHA-256 du jeton du client (64 caractères hexadécimaux), voulue ; le jeton lui-même n'est jamais écrit
    for (const f of readdirSync(join(racine, 'clients', 'acme')).filter((n) => n !== 'jeton-hub.sha256')) expect(readFileSync(dossier(f), 'utf8'), f).not.toMatch(new RegExp(`${SECRET_OIDC}|[A-Za-z0-9_-]{64}`))
    for (const a of appels) expect(a.args.join(' '), `${a.commande} ${a.args[0] ?? ''}`).not.toContain(SECRET_OIDC)
    expect([...sorties, ...erreurs].join('\n')).not.toContain(SECRET_OIDC)
    // la clé de session générée est chiffrée avant d'être écrite, et envoyée au cluster par l'entrée standard seulement
    const secret = appels.find((a) => a.commande === 'kubectl' && a.args.includes('--server-side'))
    expect(secret?.options?.entree).toMatch(/CADRE_SESSION_CLE: [A-Za-z0-9_-]{64}/)
  })

  it('le pilote vient aussi de CADRE_SPAWNER_PILOTE ; le chart par défaut est celui du dépôt', async () => {
    const { appels, executeur } = fabrique()
    const d: DependancesCli = { ...deps(executeur, {}, { CADRE_SPAWNER_PILOTE: 'kubernetes' }), env: { CADRE_SPAWNER_RACINE: racine, CADRE_SPAWNER_PILOTE: 'kubernetes' } }
    expect(await executerCli(['creer', CHEMIN_EXEMPLE, '--secrets', secretsChiffres()], d)).toBe(0)
    expect(lignes(appels, 'docker')).toEqual([])
    const helm = appels.find((a) => a.commande === 'helm')
    expect(helm?.args[3]).toMatch(/infrastructure\/k8s\/cadre$/)
    expect(existsSync(join(helm?.args[3] ?? '', 'Chart.yaml'))).toBe(true)
  })

  it('passe les réglages du cluster au rendu', async () => {
    const { executeur } = fabrique()
    const env = { CADRE_K8S_CLASSE_INGRESS: 'nginx', CADRE_K8S_CLUSTER_ISSUER: 'ca', CADRE_K8S_STORAGE_CLASS: 'rapide', CADRE_K8S_PULL_SECRETS: 'ghcr, autre' }
    expect(await executerCli([...K, 'creer', CHEMIN_EXEMPLE, '--secrets', secretsChiffres()], deps(executeur, {}, env))).toBe(0)
    const v = readFileSync(dossier('values.yaml'), 'utf8')
    expect(v).toMatch(/className: nginx/)
    expect(v).toMatch(/storageClass: rapide/)
    expect(v).toMatch(/cert-manager.io\/cluster-issuer: ca/)
    expect(v).toMatch(/name: ghcr[\s\S]*name: autre/)
  })

  it('n\'écrit rien et n\'appelle ni kubectl ni helm si un secret requis manque', async () => {
    const appels: Appel[] = []
    const executeur: Executeur = (commande, args, options) => {
      appels.push({ commande, args, options })
      return Promise.resolve({ code: 0, sortie: commande === 'sops' ? '{}\n' : '', erreur: '' })
    }
    expect(await creerAcme(executeur)).toBe(1)
    expect(erreurs.join('\n')).toContain('CADRE_OIDC_CLIENT_SECRET')
    expect(existsSync(join(racine, 'clients', 'acme'))).toBe(false)
    expect(appels.filter((a) => a.commande !== 'sops')).toEqual([])
  })

  it('un échec de helm est signalé (code 1) sans révéler de secret', async () => {
    const { executeur } = fabrique({ echoue: (c) => c === 'helm' })
    expect(await creerAcme(executeur)).toBe(1)
    expect(erreurs.join('\n')).toContain('helm upgrade a échoué')
    expect(erreurs.join('\n')).not.toContain(SECRET_OIDC)
  })

  it('un échec du Secret n\'affiche pas la sortie de kubectl et n\'installe pas la release', async () => {
    const { appels, executeur } = fabrique({ echoue: (c, a) => c === 'kubectl' && a.includes('--server-side') })
    expect(await creerAcme(executeur)).toBe(1)
    expect(erreurs.join('\n')).toContain('kubectl apply (Secret) a échoué')
    expect(erreurs.join('\n')).not.toContain('échec simulé')
    expect(lignes(appels, 'helm')).toEqual([])
  })

  it('refuse un pilote inconnu', async () => {
    const { appels, executeur } = fabrique()
    expect(await executerCli(['--pilote', 'nomad', 'etat'], deps(executeur))).toBe(1)
    expect(erreurs.join('\n')).toContain('Pilote inconnu')
    expect(appels).toEqual([])
  })

  it('la commande proxy est réservée au pilote compose', async () => {
    const { appels, executeur } = fabrique()
    expect(await executerCli([...K, 'proxy', '--email', 'a@exemple.test'], deps(executeur))).toBe(1)
    expect(erreurs.join('\n')).toContain('pilote compose')
    expect(appels).toEqual([])
  })
})

describe('cadre-spawn --pilote kubernetes : cycle de vie', () => {
  it('appliquer re-rend et relance helm (idempotent)', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli([...K, 'appliquer', 'acme'], deps(executeur))).toBe(0)
    expect(lignes(appels, 'helm')).toHaveLength(1)
    expect(lignes(appels, 'kubectl')).toHaveLength(2)
  })

  it('arreter met les réplicas à 0 et note l\'état voulu ; demarrer relance la release', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli([...K, 'arreter', 'acme'], deps(executeur))).toBe(0)
    expect(lignes(appels, 'kubectl')).toEqual(['scale deployment --all --replicas=0 -n cadre-acme'])
    expect(readFileSync(dossier('client.yaml'), 'utf8')).toMatch(/^etat: arrete/m)
    expect(readFileSync(dossier('client.yaml'), 'utf8')).toContain('# Descripteur client FICTIF') // commentaires conservés
    appels.length = 0
    expect(await executerCli([...K, 'demarrer', 'acme'], deps(executeur))).toBe(0)
    expect(readFileSync(dossier('client.yaml'), 'utf8')).toMatch(/^etat: actif/m)
    expect(lignes(appels, 'helm')).toHaveLength(1)
    expect(readFileSync(dossier('values.yaml'), 'utf8')).toMatch(/^arrete: false/m)
  })

  it('un client à l\'état « arrete » est installé avec 0 réplica (arrete: true)', async () => {
    const { executeur } = fabrique()
    const chemin = join(racine, 'arrete.yaml')
    writeFileSync(chemin, texteExemple().replace(/^etat: actif/m, 'etat: arrete'))
    expect(await executerCli([...K, 'creer', chemin, '--secrets', secretsChiffres()], deps(executeur))).toBe(0)
    expect(readFileSync(dossier('values.yaml'), 'utf8')).toMatch(/^arrete: true/m)
  })

  it('etat liste les pods (prêts, redémarrages) ; non appliqué si pas de rendu', async () => {
    const { appels, executeur } = fabrique({
      pods: {
        items: [
          { metadata: { name: 'api-abc' }, status: { phase: 'Running', containerStatuses: [{ ready: true, restartCount: 1 }] } },
          { metadata: { name: 'rendu-xyz' }, status: { phase: 'Pending', containerStatuses: [{ ready: false, restartCount: 0 }] } },
        ],
      },
    })
    await creerAcme(executeur)
    sorties.length = 0
    appels.length = 0
    expect(await executerCli([...K, 'etat'], deps(executeur))).toBe(0)
    expect(lignes(appels, 'kubectl')).toEqual(['get pods -n cadre-acme -o json'])
    const texte = sorties.join('\n')
    expect(texte).toContain('acme  version 2026.12.11  état voulu actif  topologie separee')
    expect(texte).toContain('api-abc : Running (prêt 1/1, redémarrages 1)')
    expect(texte).toContain('rendu-xyz : Pending (prêt 0/1, redémarrages 0)')
  })

  it('mettre-a-jour change le tag et relance helm ; annule le registre en cas d\'échec', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli([...K, 'mettre-a-jour', 'acme', '2027.01.05'], deps(executeur))).toBe(0)
    expect(readFileSync(dossier('client.yaml'), 'utf8')).toMatch(/^version: 2027.01.05/m)
    expect(readFileSync(dossier('values.yaml'), 'utf8')).toMatch(/^version: 2027.01.05/m)
    const { executeur: casse } = fabrique({ echoue: (c) => c === 'helm' })
    expect(await executerCli([...K, 'mettre-a-jour', 'acme', '2027.02.01'], deps(casse))).toBe(1)
    expect(readFileSync(dossier('client.yaml'), 'utf8')).toMatch(/^version: 2027.01.05/m)
    expect(readFileSync(dossier('values.yaml'), 'utf8')).toMatch(/^version: 2027.01.05/m)
    expect(erreurs.join('\n')).toContain('Mise à jour annulée')
  })
})

describe('cadre-spawn --pilote kubernetes : sauvegarder / supprimer', () => {
  const sauvegardes = (): string[] => {
    try {
      return readdirSync(join(racine, 'sauvegardes', 'acme'))
    } catch {
      return []
    }
  }

  it('sauvegarde le référentiel par kubectl exec (tar du pod de l\'API) en 0600', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli([...K, 'sauvegarder', 'acme'], deps(executeur))).toBe(0)
    expect(lignes(appels, 'kubectl')).toEqual(['exec -n cadre-acme deploy/api -c api -- sh -c tar czf - -C /data/referentiel . | base64'])
    const [fichier] = sauvegardes()
    expect(fichier).toBe('referentiel-acme-20261211T103000Z.tar.gz')
    const chemin = join(racine, 'sauvegardes', 'acme', fichier ?? '')
    expect(statSync(chemin).mode & 0o777).toBe(0o600)
    expect(gunzipSync(readFileSync(chemin)).length).toBe(2048)
  })

  it('en topologie groupée, vise le Deployment unique « cadre »', async () => {
    const { appels, executeur } = fabrique()
    const chemin = join(racine, 'groupee.yaml')
    writeFileSync(chemin, stringify({ ...descripteurExemple(), kubernetes: { topologie: 'groupee' } }))
    expect(await executerCli([...K, 'creer', chemin, '--secrets', secretsChiffres()], deps(executeur))).toBe(0)
    appels.length = 0
    expect(await executerCli([...K, 'sauvegarder', 'acme'], deps(executeur))).toBe(0)
    expect(lignes(appels, 'kubectl')[0]).toContain('deploy/cadre -c api')
  })

  it('refuse une archive tronquée ou vide : aucun fichier de sauvegarde', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    for (const archive of ['', ARCHIVE_TAR.subarray(0, 30).toString('base64'), gzipSync(Buffer.alloc(10)).toString('base64')]) {
      const { executeur: e } = fabrique({ archive })
      expect(await executerCli([...K, 'sauvegarder', 'acme'], deps(e))).toBe(1)
    }
    expect(erreurs.join('\n')).toContain('archive reçue invalide ou vide')
    expect(sauvegardes()).toEqual([])
  })

  it('supprimer : sauvegarde forcée, confirmation, puis helm uninstall et suppression du namespace', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli([...K, 'supprimer', 'acme'], deps(executeur, { demander: () => Promise.resolve('acme') }))).toBe(0)
    const sequence = appels.map((a) => `${a.commande} ${a.args[0] ?? ''}`)
    expect(sequence).toEqual(['kubectl exec', 'helm uninstall', 'kubectl delete'])
    expect(lignes(appels, 'helm')).toEqual(['uninstall cadre-acme -n cadre-acme --wait'])
    expect(lignes(appels, 'kubectl')[1]).toBe('delete namespace cadre-acme --ignore-not-found --wait=true')
    expect(existsSync(join(racine, 'clients', 'acme'))).toBe(false)
    expect(sauvegardes()).toHaveLength(1)
  })

  it('supprimer refuse sans confirmation correcte : sauvegarde faite, rien de supprimé', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli([...K, 'supprimer', 'acme'], deps(executeur))).toBe(1)
    expect(await executerCli([...K, 'supprimer', 'acme', '--oui-je-confirme', 'autre'], deps(executeur))).toBe(1)
    expect(lignes(appels, 'helm')).toEqual([])
    expect(lignes(appels, 'kubectl').filter((l) => l.startsWith('delete'))).toEqual([])
    expect(existsSync(dossier('client.yaml'))).toBe(true)
    expect(sauvegardes().length).toBeGreaterThan(0)
  })

  it('supprimer ne supprime rien si la sauvegarde échoue', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    const { appels, executeur: casse } = fabrique({ echoue: (c, a) => c === 'kubectl' && a[0] === 'exec' })
    expect(await executerCli([...K, 'supprimer', 'acme', '--oui-je-confirme', 'acme'], deps(casse))).toBe(1)
    expect(lignes(appels, 'helm')).toEqual([])
    expect(existsSync(dossier('client.yaml'))).toBe(true)
  })
})

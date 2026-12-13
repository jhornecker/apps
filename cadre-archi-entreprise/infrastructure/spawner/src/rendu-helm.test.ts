import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { parse, parseAllDocuments } from 'yaml'
import { describe, expect, it } from 'vitest'
import { descripteurAvec, descripteurExemple, descripteurMaximal, SECRETS_ESSAI, SECRETS_MAXIMAUX } from './essais/fixtures.ts'
import { ErreurRendu, rendreCompose } from './rendu-compose.ts'
import { deploymentApi, NOM_SECRET, rendreNamespace, rendreValeursHelm } from './rendu-helm.ts'
import type { Secrets } from './secrets.ts'

type Valeurs = {
  version: string
  topologie: string
  arrete: boolean
  client: { code: string }
  config: Record<string, Record<string, string> | undefined>
  secretExistant: string
  secretsEnv: Record<string, string[]>
  seeds: { actif: boolean; claimExistant?: string }
  mcp: { actif: boolean }
  api: { resources: { requests: Record<string, string>; limits: Record<string, string> } }
  ingress: { hote: string; className?: string; tls?: { actif?: boolean; annotations: Record<string, string> } }
  reseau: { smtp: { actif: boolean; port?: number }; controleurIngress?: unknown }
  persistance: { storageClass?: string }
  imagePullSecrets?: { name: string }[]
  gabarits: { actif: boolean; claimExistant?: string }
}
type Compose = { services: Record<string, { environment?: Record<string, string> }> }

const rendre = (d = descripteurExemple(), s: Secrets = SECRETS_ESSAI, o = {}) => rendreValeursHelm(d, s, o)
const valeurs = (d = descripteurExemple(), s: Secrets = SECRETS_ESSAI, o = {}): Valeurs => parse(rendre(d, s, o)['values.yaml']) as Valeurs

/** Valeur Compose → valeur neutre : référence de secret `${NOM...}` → `secret:NOM`, sinon texte avec `$$` ramené à `$`. */
const neutre = (v: string): string => {
  const m = /^\$\{([A-Z_]+)(?::\?[^}]*|:-)\}$/.exec(v)
  return m !== null ? `secret:${m[1] ?? ''}` : v.split('$$').join('$')
}

describe('rendu helm : valeurs', () => {
  it('est pur et déterministe', () => {
    expect(rendre()).toEqual(rendre())
  })

  it('rend la topologie du descripteur (séparée par défaut, groupée si demandé) et des adresses internes cohérentes', () => {
    const sep = valeurs()
    expect(sep.topologie).toBe('separee')
    expect(sep.config['front']?.['NUXT_API_URL']).toBe('http://api:4000')
    expect(sep.config['api']?.['CADRE_RENDU_URL']).toBe('http://rendu:8000')
    const gr = valeurs(descripteurAvec({ kubernetes: { topologie: 'groupee' } }))
    expect(gr.topologie).toBe('groupee')
    expect(gr.config['front']?.['NUXT_API_URL']).toBe('http://localhost:4000')
    expect(gr.config['api']?.['CADRE_RENDU_URL']).toBe('http://localhost:8000')
    expect(deploymentApi(descripteurExemple())).toBe('api')
    expect(deploymentApi(descripteurAvec({ kubernetes: { topologie: 'groupee' } }))).toBe('cadre')
  })

  it('ne met AUCUN secret dans values.yaml (ni valeur, ni clé générique) ; il ne cite que des noms de clés', () => {
    for (const [d, s] of [[descripteurExemple(), SECRETS_ESSAI], [descripteurMaximal(), SECRETS_MAXIMAUX]] as const) {
      const texte = rendre(d, s)['values.yaml']
      for (const valeur of Object.values(s)) expect(texte).not.toContain(valeur)
      const v = parse(texte) as Valeurs
      expect(v.secretExistant).toBe(NOM_SECRET)
      expect(texte).not.toMatch(/^secrets:/m)
    }
    const max = valeurs(descripteurMaximal(), SECRETS_MAXIMAUX)
    expect(max.secretsEnv['front']).toEqual(['CADRE_OIDC_CLIENT_SECRET', 'CADRE_SESSION_CLE'])
    expect([...(max.secretsEnv['api'] ?? [])].sort()).toEqual(
      ['CADRE_ASSISTANT_CLE', 'CADRE_GRAPH_CLIENT_SECRET', 'CADRE_PLAUD_MCP_JETON', 'CADRE_SMTP_MOT_DE_PASSE', 'CADRE_TEAMS_CLIENT_SECRET'],
    )
  })

  it('le Secret porte les secrets, dans le namespace cadre-<code>', () => {
    const secret = parse(rendre(descripteurMaximal(), SECRETS_MAXIMAUX)['secret.yaml']) as {
      kind: string
      metadata: { name: string; namespace: string }
      stringData: Record<string, string>
    }
    expect(secret.kind).toBe('Secret')
    expect(secret.metadata).toMatchObject({ name: NOM_SECRET, namespace: 'cadre-acme' })
    expect(secret.stringData).toEqual(SECRETS_MAXIMAUX)
  })

  it('refuse un secret requis manquant ou multi-lignes (les noms seulement dans le message)', () => {
    expect(() => rendre(descripteurExemple(), { CADRE_SESSION_CLE: 'x' })).toThrow(/CADRE_OIDC_CLIENT_SECRET/)
    expect(() => rendre(descripteurMaximal(), SECRETS_ESSAI)).toThrow(ErreurRendu)
    expect(() => rendre(descripteurExemple(), { ...SECRETS_ESSAI, CADRE_OIDC_CLIENT_SECRET: 'a\nb' })).toThrow(/CADRE_OIDC_CLIENT_SECRET/)
    try {
      rendre(descripteurExemple(), { ...SECRETS_ESSAI, CADRE_OIDC_CLIENT_SECRET: 'a\nvaleur-secrete' })
    } catch (e) {
      expect((e as Error).message).not.toContain('valeur-secrete')
    }
  })

  for (const [nom, d, s] of [['minimal', descripteurExemple(), SECRETS_ESSAI], ['maximal', descripteurMaximal(), SECRETS_MAXIMAUX]] as const) {
    it(`les variables de chaque brique sont celles du rendu compose (${nom})`, () => {
      const compose = parse(rendreCompose(d, s, { racine: '/srv/cadre' })['compose.yml']) as Compose
      const v = valeurs(d, s)
      const correspondance: Record<string, string> = { api: 'api', front: 'front', mcp: 'mcp', rendu: 'rendu-python' }
      const adresses = ['NUXT_API_URL', 'CADRE_RENDU_URL'] // seules différences : noms de services propres à chaque pilote
      for (const [brique, service] of Object.entries(correspondance)) {
        const env = compose.services[service]?.environment
        if (brique === 'mcp' && !d.offre.mcp.actif) {
          expect(env).toBeUndefined()
          expect(v.config['mcp']).toBeUndefined()
          continue
        }
        const horsAdresses = (o: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(o).filter(([k]) => !adresses.includes(k)))
        const attendu = horsAdresses(Object.fromEntries(Object.entries(env ?? {}).map(([k, x]) => [k, neutre(x)])))
        const complet: Record<string, string> = { ...(v.config[brique] ?? {}) }
        for (const n of v.secretsEnv[brique] ?? []) complet[n] = `secret:${n}`
        const obtenu = horsAdresses(complet)
        expect(obtenu, brique).toEqual(attendu)
      }
    })
  }

  it('convertit les ressources du descripteur (1g → 1Gi, cpu en limite, demande au quart)', () => {
    const v = valeurs(descripteurAvec({ ressources: { memoire_api: '2g', cpu_api: '2.0', memoire_front: '256m' } }))
    expect(v.api.resources).toEqual({ requests: { cpu: '500m', memory: '2Gi' }, limits: { cpu: '2.0', memory: '2Gi' } })
    expect((v as unknown as { front: Valeurs['api'] }).front.resources.limits['memory']).toBe('256Mi')
  })

  it('seeds : désactivés en production, activés (jeu à fournir) pour une démo', () => {
    expect(valeurs().seeds).toEqual({ actif: false })
    expect(valeurs(descripteurAvec({ donnees_depart: 'demo-hopital' })).seeds).toEqual({ actif: true, claimExistant: 'jeu-demo-hopital' })
  })

  it('TLS terminé en amont (ALB d\'AWS) : Ingress sans tls ni annotation cert-manager', () => {
    const v = valeurs(descripteurExemple(), SECRETS_ESSAI, { classeIngress: 'nginx', clusterIssuer: 'ignore', tlsEnAmont: true })
    expect(v.ingress).toMatchObject({ className: 'nginx', tls: { actif: false, annotations: {} } })
  })

  it('arrêt, MCP, SMTP, gabarits, ingress et réglages du cluster', () => {
    expect(valeurs(descripteurAvec({ etat: 'arrete' })).arrete).toBe(true)
    expect(valeurs().arrete).toBe(false)
    const max = valeurs(descripteurMaximal(), SECRETS_MAXIMAUX, {
      classeIngress: 'nginx',
      clusterIssuer: 'ca-interne',
      storageClass: 'rapide',
      imagePullSecrets: ['ghcr'],
      namespaceIngress: 'traefik',
    })
    expect(max.mcp.actif).toBe(true)
    expect(max.config['mcp']?.['CADRE_MCP_AUDIENCE']).toBe('cadre-acme-mcp')
    expect(max.reseau.smtp).toEqual({ actif: true, port: 587 })
    expect(max.gabarits).toEqual({ actif: true, claimExistant: 'gabarits' })
    expect(max.ingress).toMatchObject({ hote: 'cadre.acme.exemple', className: 'nginx', tls: { annotations: { 'cert-manager.io/cluster-issuer': 'ca-interne' } } })
    expect(max.persistance.storageClass).toBe('rapide')
    expect(max.imagePullSecrets).toEqual([{ name: 'ghcr' }])
    expect(JSON.stringify(max.reseau.controleurIngress)).toContain('traefik')
    expect(valeurs().reseau.smtp).toEqual({ actif: false })
    expect(valeurs().ingress.className).toBeUndefined()
  })

  it('le namespace porte le profil de sécurité restricted', () => {
    const ns = parse(rendreNamespace('acme')) as { metadata: { name: string; labels: Record<string, string> } }
    expect(ns.metadata.name).toBe('cadre-acme')
    expect(ns.metadata.labels['pod-security.kubernetes.io/enforce']).toBe('restricted')
  })
})

/**
 * Le chart lui-même : `helm lint` et `helm template` si `helm` est disponible (variable HELM_BIN ou PATH), validation
 * `kubeconform` en plus si KUBECONFORM_BIN ou PATH. Sinon les essais sont ignorés (comme `docker compose config`).
 */
const HELM = process.env['HELM_BIN'] ?? 'helm'
const KUBECONFORM = process.env['KUBECONFORM_BIN'] ?? 'kubeconform'
const CHART = fileURLToPath(new URL('../../k8s/cadre', import.meta.url))

type Objet = {
  kind: string
  metadata: { name: string }
  spec: Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
}

// helm lint, helm template et kubeconform sont des processus externes : sur le runner de la CI, « lint, deux topologies » prend environ 25 s.
describe('chart helm cadre (si helm est installé)', { timeout: 60_000 }, () => {
  const dossier = mkdtempSync(join(tmpdir(), 'cadre-helm-'))
  const fichierValeurs = (nom: string, d = descripteurExemple(), s: Secrets = SECRETS_ESSAI, o = {}): string => {
    const chemin = join(dossier, `${nom}.yaml`)
    writeFileSync(chemin, rendre(d, s, o)['values.yaml'])
    return chemin
  }
  const template = (valeursFichier: string): Objet[] => {
    const r = spawnSync(HELM, ['template', 'cadre-acme', CHART, '-n', 'cadre-acme', '--kube-version', '1.30.0', '-f', valeursFichier])
    expect(r.status, r.stderr.toString()).toBe(0)
    const sortie = r.stdout.toString()
    const kubeconform = spawnSync(KUBECONFORM, ['-version'])
    if (kubeconform.status === 0) {
      const c = spawnSync(KUBECONFORM, ['-strict', '-summary', '-kubernetes-version', '1.30.0'], { input: sortie })
      expect(c.status, c.stdout.toString() + c.stderr.toString()).toBe(0)
    }
    return parseAllDocuments(sortie).map((doc) => doc.toJS() as Objet | null).filter((o): o is Objet => o !== null)
  }
  const conteneurs = (o: Objet): { name: string; securityContext: Record<string, unknown>; volumeMounts: { name: string; mountPath: string }[]; env?: { name: string; valueFrom: unknown }[] }[] =>
    o.spec['template'].spec.containers

  it('lint, deux topologies', (ctx) => {
    if (spawnSync(HELM, ['version', '--short']).status !== 0) ctx.skip()
    const l = spawnSync(HELM, ['lint', CHART, '--strict', '-f', fichierValeurs('lint')])
    expect(l.status, l.stdout.toString()).toBe(0)
    for (const topologie of ['separee', 'groupee'] as const) {
      const objets = template(fichierValeurs(topologie, descripteurAvec({ kubernetes: { topologie } })))
      const deployments = objets.filter((o) => o.kind === 'Deployment')
      // durcissement identique sur chaque conteneur, /tmp en emptyDir, probes
      for (const dep of deployments) {
        for (const c of conteneurs(dep)) {
          expect(c.securityContext, c.name).toMatchObject({
            runAsNonRoot: true,
            readOnlyRootFilesystem: true,
            allowPrivilegeEscalation: false,
            capabilities: { drop: ['ALL'] },
            seccompProfile: { type: 'RuntimeDefault' },
          })
          expect(c.volumeMounts.some((m) => m.name === 'tmp' && m.mountPath === '/tmp'), c.name).toBe(true)
        }
        expect(dep.spec['template'].spec.volumes.find((v: { name: string }) => v.name === 'tmp')).toEqual({ name: 'tmp', emptyDir: {} })
      }
      if (topologie === 'separee') {
        expect(deployments.map((o) => o.metadata.name).sort()).toEqual(['api', 'front', 'rendu'])
        expect(objets.filter((o) => o.kind === 'Service').map((o) => o.metadata.name).sort()).toEqual(['api', 'front', 'rendu'])
        const rendu = objets.find((o) => o.kind === 'NetworkPolicy' && o.metadata.name === 'rendu')
        expect(rendu?.spec['egress']).toEqual([]) // aucune sortie pour le rendu
        expect(rendu?.spec['policyTypes']).toEqual(['Ingress', 'Egress'])
      } else {
        expect(deployments.map((o) => o.metadata.name)).toEqual(['cadre'])
        expect(conteneurs(deployments[0] as Objet).map((c) => c.name)).toEqual(['front', 'api', 'rendu'])
        expect(objets.filter((o) => o.kind === 'Service').map((o) => o.metadata.name)).toEqual(['front'])
        expect(objets.filter((o) => o.kind === 'NetworkPolicy').map((o) => o.metadata.name).sort()).toEqual(['cadre', 'refus-par-defaut'])
      }
      // l'API : un réplica, Recreate, PVC ReadWriteOnce
      const api = deployments.find((o) => o.metadata.name === (topologie === 'separee' ? 'api' : 'cadre')) as Objet
      expect(api.spec['replicas']).toBe(1)
      expect(api.spec['strategy']).toEqual({ type: 'Recreate' })
      const pvc = objets.filter((o) => o.kind === 'PersistentVolumeClaim')
      expect(pvc.map((o) => o.metadata.name).sort()).toEqual(['conversations', 'preparation', 'referentiel', 'traces'])
      for (const p of pvc) expect(p.spec['accessModes']).toEqual(['ReadWriteOnce'])
      // aucun Secret rendu par le chart (le spawner l'applique) ; l'ingress vise le front
      expect(objets.some((o) => o.kind === 'Secret')).toBe(false)
      expect(objets.find((o) => o.kind === 'Ingress')?.spec['rules'][0].host).toBe('cadre.acme.exemple')
    }
  })

  it('MCP actif, démonstration et arrêt', (ctx) => {
    if (spawnSync(HELM, ['version', '--short']).status !== 0) ctx.skip()
    for (const topologie of ['separee', 'groupee'] as const) {
      const d = descripteurAvec({ ...JSON.parse(JSON.stringify(descripteurMaximal())), kubernetes: { topologie } })
      const objets = template(fichierValeurs(`max-${topologie}`, d, SECRETS_MAXIMAUX, { clusterIssuer: 'ca' }))
      const ingress = objets.find((o) => o.kind === 'Ingress') as Objet
      const chemins = ingress.spec['rules'][0].http.paths as { path: string; backend: { service: { name: string; port: { number: number } } } }[]
      expect(chemins.find((p) => p.path === '/mcp')?.backend.service).toEqual({ name: topologie === 'separee' ? 'mcp' : 'front', port: { number: 4100 } })
      expect(objets.some((o) => o.kind === 'Deployment' && o.metadata.name === 'mcp')).toBe(topologie === 'separee')
      const api = objets.find((o) => o.kind === 'Deployment' && o.metadata.name === (topologie === 'separee' ? 'api' : 'cadre')) as Objet
      expect(api.spec['template'].spec.initContainers[0].name).toBe('seeds')
      expect(objets.find((o) => o.kind === 'Ingress')?.spec['tls']).toBeDefined()
    }
    const arret = template(fichierValeurs('arret', descripteurAvec({ etat: 'arrete' })))
    for (const dep of arret.filter((o) => o.kind === 'Deployment')) expect(dep.spec['replicas']).toBe(0)
  })

  it('isolation entre clients : aucune NetworkPolicy n\'ouvre un autre namespace ni le réseau privé', (ctx) => {
    if (spawnSync(HELM, ['version', '--short']).status !== 0) ctx.skip()
    type Pair = { podSelector?: { matchLabels?: Record<string, string> }; namespaceSelector?: { matchLabels?: Record<string, string> }; ipBlock?: { cidr: string; except?: string[] } }
    const PRIVES = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '169.254.0.0/16']
    const cas = [
      { nom: 'ouvert', o: {}, attendu: undefined },
      { nom: 'ferme', o: { sortiesHttps: ['20.190.128.0/18', '40.126.0.0/18'] }, attendu: ['20.190.128.0/18', '40.126.0.0/18'] },
    ]
    for (const topologie of ['separee', 'groupee'] as const) {
      for (const c of cas) {
        const d = descripteurAvec({ ...JSON.parse(JSON.stringify(descripteurMaximal())), kubernetes: { topologie } })
        const politiques = template(fichierValeurs(`iso-${topologie}-${c.nom}`, d, SECRETS_MAXIMAUX, c.o)).filter((o) => o.kind === 'NetworkPolicy')
        // Refus par défaut de tout le namespace, entrée et sortie.
        expect(politiques.find((p) => p.metadata.name === 'refus-par-defaut')?.spec).toEqual({ podSelector: {}, policyTypes: ['Ingress', 'Egress'] })
        const memeClient = (x: Pair): boolean => x.namespaceSelector === undefined && x.podSelector?.matchLabels?.['app.kubernetes.io/instance'] === 'cadre-acme'
        for (const p of politiques) {
          const etiquette = `${topologie}/${c.nom}/${p.metadata.name}`
          for (const regle of (p.spec['ingress'] ?? []) as { from: Pair[] }[]) {
            for (const x of regle.from) {
              // Entrée : un pod du MÊME client, ou le contrôleur d'ingress ; jamais un autre namespace ni une plage d'adresses.
              const controleur = x.namespaceSelector?.matchLabels?.['kubernetes.io/metadata.name'] === 'ingress-nginx'
              expect(memeClient(x) || controleur, etiquette).toBe(true)
              expect(x.ipBlock, etiquette).toBeUndefined()
            }
          }
          for (const regle of (p.spec['egress'] ?? []) as { to: Pair[] }[]) {
            for (const x of regle.to) {
              if (x.ipBlock !== undefined) {
                // Sortie par adresse : liste fermée telle quelle, sinon Internet MOINS les réseaux privés (donc les autres clients).
                if (c.attendu !== undefined && x.ipBlock.except === undefined) expect(c.attendu, etiquette).toContain(x.ipBlock.cidr)
                else for (const prive of PRIVES) expect(x.ipBlock.except, etiquette).toContain(prive)
              } else if (x.namespaceSelector !== undefined) {
                // Seul autre namespace joignable : le DNS du cluster.
                expect(x.namespaceSelector.matchLabels?.['kubernetes.io/metadata.name'], etiquette).toBe('kube-system')
                expect(x.podSelector?.matchLabels?.['k8s-app'], etiquette).toBe('kube-dns')
              } else expect(memeClient(x), etiquette).toBe(true)
            }
          }
        }
      }
    }
  })

  it('refuse des valeurs hors schéma', (ctx) => {
    if (spawnSync(HELM, ['version', '--short']).status !== 0) ctx.skip()
    const r = spawnSync(HELM, ['template', 'x', CHART, '--kube-version', '1.30.0', '--set', 'version=1', '--set', 'ingress.hote=a.exemple', '--set', 'topologie=triple'])
    expect(r.status).not.toBe(0)
    expect(r.stderr.toString()).toContain('topologie')
  })
})

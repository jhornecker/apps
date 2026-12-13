import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { awsMemoire, type AwsMemoire } from './aws/memoire.ts'
import { configEcs, executerCli, type DependancesCli } from './cli.ts'
import { CHEMIN_EXEMPLE } from './essais/fixtures.ts'
import type { Executeur, OptionsCommande } from './executeur.ts'

type Appel = { commande: string; args: readonly string[]; options: OptionsCommande | undefined }

const SECRET_OIDC = 'secret-oidc-essai-ecs'

/** Exécuteur factice : sops et tar simulés ; aucun appel réel. */
const fabrique = (echoue?: (commande: string, args: readonly string[]) => boolean) => {
  const appels: Appel[] = []
  const executeur: Executeur = (commande, args, options) => {
    appels.push({ commande, args, options })
    if (echoue?.(commande, args) === true) return Promise.resolve({ code: 1, sortie: '', erreur: 'échec simulé' })
    if (commande === 'sops' && args[0] === '-d') return Promise.resolve({ code: 0, sortie: `CADRE_OIDC_CLIENT_SECRET: ${SECRET_OIDC}\n`, erreur: '' })
    if (commande === 'sops' && args[0] === '-e') return Promise.resolve({ code: 0, sortie: 'sops-chiffre: ENC\n', erreur: '' })
    return Promise.resolve({ code: 0, sortie: '', erreur: '' })
  }
  return { appels, executeur }
}

const ENV_ECS = {
  AWS_REGION: 'eu-west-3',
  CADRE_ECS_CLUSTER: 'cadre',
  CADRE_ECS_REGISTRE: '000000000000.dkr.ecr.eu-west-3.amazonaws.com/cadre',
  CADRE_ECS_JOURNAUX: '/cadre/clients',
  CADRE_ECS_ROLE_EXECUTION: 'arn:aws:iam::0:role/cadre-execution',
  CADRE_ECS_LIMITE_ROLES: 'arn:aws:iam::0:policy/cadre-limite-clients',
  CADRE_ECS_EFS: 'fs-1',
  CADRE_ECS_VPC: 'vpc-1',
  CADRE_ECS_SOUS_RESEAUX: 'subnet-a, subnet-b',
  CADRE_ECS_SG_ALB: 'sg-alb',
  CADRE_ECS_SG_EFS: 'sg-efs',
  CADRE_ECS_SG_POINTS: 'sg-points',
  CADRE_ECS_PREFIXE_S3: 'pl-s3',
  CADRE_ECS_ECOUTEUR: 'arn:aws:elasticloadbalancing:eu-west-3:0:listener/app/cadre/1/2',
}

let racine = ''
let sorties: string[] = []
let erreurs: string[] = []
let aws: AwsMemoire

beforeEach(() => {
  racine = mkdtempSync(join(tmpdir(), 'cadre-spawn-ecs-'))
  sorties = []
  erreurs = []
  aws = awsMemoire()
})

const deps = (executeur: Executeur, env: Record<string, string> = ENV_ECS): DependancesCli => ({
  executeur,
  env: { CADRE_SPAWNER_RACINE: racine, ...env },
  ecrire: (l) => sorties.push(l),
  ecrireErreur: (l) => erreurs.push(l),
  maintenant: () => new Date('2026-12-12T10:30:00Z'),
  aws: () => aws,
})

const secretsChiffres = (): string => {
  const chemin = join(racine, 'fournis.enc.yaml')
  writeFileSync(chemin, 'sops: fictif\n')
  return chemin
}

const E = ['--pilote', 'ecs']
const creerAcme = (executeur: Executeur): Promise<number> => executerCli([...E, 'creer', CHEMIN_EXEMPLE, '--secrets', secretsChiffres()], deps(executeur))
const dossier = (f: string): string => join(racine, 'clients', 'acme', f)

describe('cadre-spawn --pilote ecs : configuration', () => {
  it('lit les variables posées par Terraform', () => {
    const c = configEcs(ENV_ECS)
    expect(c.sousReseaux).toEqual(['subnet-a', 'subnet-b'])
    expect(c.architecture).toBe('ARM64')
  })

  it('refuse une configuration incomplète en nommant les variables manquantes (aucun appel AWS)', async () => {
    const { executeur } = fabrique()
    expect(await executerCli([...E, 'etat'], deps(executeur, { AWS_REGION: 'eu-west-3' }))).toBe(2)
    expect(erreurs.join('\n')).toContain('CADRE_ECS_CLUSTER')
    expect(aws.appels).toEqual([])
  })

  it('refuse une architecture inconnue', () => {
    expect(() => configEcs({ ...ENV_ECS, CADRE_ECS_ARCHITECTURE: 'POWER' })).toThrow(/ARM64/)
  })

  it('« proxy » ne concerne pas le pilote ecs', async () => {
    const { executeur } = fabrique()
    expect(await executerCli([...E, 'proxy'], deps(executeur))).toBe(1)
    expect(erreurs.join('\n')).toContain('ALB')
  })
})

describe('cadre-spawn --pilote ecs : creer', () => {
  it('écrit le secret, l\'espace de noms, les points d\'accès, le rôle, les groupes, l\'entrée et un service par brique', async () => {
    const { executeur } = fabrique()
    expect(await creerAcme(executeur)).toBe(0)
    expect(erreurs).toEqual([])
    expect(aws.secrets.get('cadre/clients/acme')?.['CADRE_OIDC_CLIENT_SECRET']).toBe(SECRET_OIDC)
    expect(aws.espaces.has('cadre-acme')).toBe(true)
    expect(aws.pointsAcces.get('acme')?.map((v) => v.nom)).toEqual(['referentiel', 'preparation', 'traces', 'conversations'])
    expect(aws.roles.get('acme')).toHaveLength(4)
    expect(aws.groupes.get('acme')?.map((g) => g.brique)).toEqual(['front', 'api', 'rendu'])
    expect(aws.entrees.get('acme')?.routes.map((r) => r.brique)).toEqual(['front'])
    expect([...(aws.services.get('acme')?.keys() ?? [])]).toEqual(['rendu', 'api', 'front'])
    expect(aws.services.get('acme')?.get('api')?.publie).toEqual({ alias: 'api', port: 4000 })
    expect(aws.services.get('acme')?.get('front')?.cible?.port).toBe(3000)
    expect(existsSync(dossier('ecs.json'))).toBe(true)
    expect(readFileSync(dossier('ecs.json'), 'utf8')).not.toContain(SECRET_OIDC)
  })

  it('aucune valeur de secret dans les définitions de tâche ni dans la sortie', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    expect(JSON.stringify(aws.definitions)).not.toContain(SECRET_OIDC)
    expect(sorties.join('\n')).not.toContain(SECRET_OIDC)
    expect(aws.definitions.map((d) => d.family)).toEqual(['cadre-acme-rendu', 'cadre-acme-api', 'cadre-acme-front'])
  })

  it('refuse un second creer du même client', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    expect(await creerAcme(executeur)).toBe(1)
    expect(erreurs.join('\n')).toContain('existe déjà')
  })
})

describe('cadre-spawn --pilote ecs : cycle de vie', () => {
  it('arreter met les services à 0 ; demarrer les remet à 1', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    expect(await executerCli([...E, 'arreter', 'acme'], deps(executeur))).toBe(0)
    expect(aws.appels).toContain('mettreAEchelle acme 0')
    expect(readFileSync(dossier('client.yaml'), 'utf8')).toMatch(/etat: arrete/)
    expect(await executerCli([...E, 'demarrer', 'acme'], deps(executeur))).toBe(0)
    expect(aws.services.get('acme')?.get('front')?.nombre).toBe(1)
  })

  it('etat rend les tâches de chaque service ; etat --ecrire écrit etat.json', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    expect(await executerCli([...E, 'etat', 'acme', '--ecrire'], deps(executeur))).toBe(0)
    expect(sorties.join('\n')).toContain('front : 1/1 tâche(s), déploiement termine')
    const etat = JSON.parse(readFileSync(dossier('etat.json'), 'utf8')) as { pilote: string; briques: { nom: string; etat: string }[] }
    expect(etat.pilote).toBe('ecs')
    expect(etat.briques.find((b) => b.nom === 'front')?.etat).toBe('repond')
  })

  it('sauvegarder archive le référentiel lu sur l\'EFS par tar, vérifié puis en 0600', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    mkdirSync(dossier('donnees/referentiel'), { recursive: true })
    expect(await executerCli([...E, 'sauvegarder', 'acme'], deps(executeur))).toBe(0)
    const tar = appels.filter((a) => a.commande === 'tar').map((a) => a.args[0])
    expect(tar).toEqual(['czf', 'tzf'])
    expect(appels.some((a) => a.commande === 'chmod' && a.args[0] === '600')).toBe(true)
  })

  it('sauvegarder refuse un référentiel absent', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    expect(await executerCli([...E, 'sauvegarder', 'acme'], deps(executeur))).toBe(1)
    expect(erreurs.join('\n')).toContain('Référentiel introuvable')
  })

  it('supprimer : sauvegarde, confirmation, puis services avant groupes, secret et registre', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    mkdirSync(dossier('donnees/referentiel'), { recursive: true })
    expect(await executerCli([...E, 'supprimer', 'acme', '--oui-je-confirme', 'acme'], deps(executeur))).toBe(0)
    const ordre = aws.appels.filter((a) => a.startsWith('supprimer'))
    expect(ordre).toEqual([
      'supprimerServices acme',
      'supprimerEntree acme',
      'supprimerGroupes acme',
      'supprimerPointsAcces acme',
      'supprimerDefinitions acme',
      'supprimerRoleTache acme',
      'supprimerSecret cadre/clients/acme',
      'supprimerEspaceNoms cadre-acme',
    ])
    expect(existsSync(dossier('client.yaml'))).toBe(false)
  })

  it('supprimer sans confirmation ne retire rien', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    mkdirSync(dossier('donnees/referentiel'), { recursive: true })
    expect(await executerCli([...E, 'supprimer', 'acme', '--oui-je-confirme', 'autre'], deps(executeur))).toBe(1)
    expect(aws.appels.filter((a) => a.startsWith('supprimer'))).toEqual([])
  })

  it('mettre-a-jour change la version des images', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    mkdirSync(dossier('donnees/referentiel'), { recursive: true })
    expect(await executerCli([...E, 'mettre-a-jour', 'acme', '9.9.9'], deps(executeur))).toBe(0)
    expect(aws.definitions.at(-1)?.containerDefinitions?.[0]?.image).toMatch(/:9\.9\.9$/)
  })

  it('mettre-a-jour sans référentiel (API jamais démarrée) : sauvegarde ignorée, la version change quand même', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    expect(await executerCli([...E, 'mettre-a-jour', 'acme', '9.9.9'], deps(executeur))).toBe(0)
    expect(appels.some((a) => a.commande === 'tar')).toBe(false)
    expect(aws.definitions.at(-1)?.containerDefinitions?.[0]?.image).toMatch(/:9\.9\.9$/)
  })

  it('supprimer sans référentiel (API jamais démarrée) : sauvegarde ignorée, le client est supprimé', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    expect(await executerCli([...E, 'supprimer', 'acme', '--oui-je-confirme', 'acme'], deps(executeur))).toBe(0)
    expect(appels.some((a) => a.commande === 'tar')).toBe(false)
    expect(aws.appels).toContain('supprimerServices acme')
  })

  it('creer avec un jeu de démonstration : copié de l\'image du spawner vers l\'EFS avant le déploiement', async () => {
    const { appels, executeur } = fabrique()
    const source = mkdtempSync(join(tmpdir(), 'cadre-jeux-'))
    mkdirSync(join(source, 'demo-assurance'), { recursive: true })
    process.env['CADRE_JEUX_SOURCE'] = source
    try {
      const exemple = join(racine, 'avec-jeu.yaml')
      writeFileSync(exemple, readFileSync(CHEMIN_EXEMPLE, 'utf8').replace(/^donnees_depart:.*$/m, '').concat('\ndonnees_depart: demo-assurance\n'))
      expect(await executerCli([...E, 'creer', exemple, '--secrets', secretsChiffres()], deps(executeur))).toBe(0)
    } finally {
      delete process.env['CADRE_JEUX_SOURCE']
    }
    const cp = appels.find((a) => a.commande === 'cp')
    expect(cp?.args[0]).toBe('-R')
    expect(cp?.args[2]).toBe(join(racine, 'jeux', 'demo-assurance'))
  })
})

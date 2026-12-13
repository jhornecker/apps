import { mkdtempSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stringify } from 'yaml'
import { beforeEach, describe, expect, it } from 'vitest'
import { executerCli, type DependancesCli } from './cli.ts'
import { CHEMIN_EXEMPLE, descripteurAvec } from './essais/fixtures.ts'
import type { Executeur, OptionsCommande } from './executeur.ts'

type Appel = { commande: string; args: readonly string[]; options: OptionsCommande | undefined }

/** Exécuteur factice : enregistre les appels, simule sops (clair en JSON-YAML) et docker ; aucun appel réel. */
const fabrique = (reponses: { sops?: string; dockerEchoue?: (args: readonly string[]) => boolean } = {}) => {
  const appels: Appel[] = []
  const executeur: Executeur = (commande, args, options) => {
    appels.push({ commande, args, options })
    if (commande === 'sops' && args[0] === '-d') return Promise.resolve({ code: 0, sortie: reponses.sops ?? 'CADRE_OIDC_CLIENT_SECRET: secret-oidc-essai\n', erreur: '' })
    if (commande === 'sops' && args[0] === '-e') {
      // Le clair est dans le fichier temporaire (dernier argument) : on l'expose comme `entree` pour les assertions.
      const clair = readFileSync(String(args[args.length - 1]), 'utf8')
      appels[appels.length - 1] = { commande, args, options: { ...options, entree: clair } }
      return Promise.resolve({ code: 0, sortie: `sops-chiffre:\n${clair.replace(/: .*/g, ': ENC')}`, erreur: '' })
    }
    if (commande === 'docker' && reponses.dockerEchoue?.(args) === true) return Promise.resolve({ code: 1, sortie: '', erreur: 'échec simulé' })
    return Promise.resolve({ code: 0, sortie: '', erreur: '' })
  }
  return { appels, executeur }
}

let racine = ''
let sorties: string[] = []
let erreurs: string[] = []

beforeEach(() => {
  racine = mkdtempSync(join(tmpdir(), 'cadre-spawn-'))
  sorties = []
  erreurs = []
})

const deps = (executeur: Executeur, extra: Partial<DependancesCli> = {}): DependancesCli => ({
  executeur,
  env: { CADRE_SPAWNER_RACINE: racine },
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

const dockerAppels = (appels: readonly Appel[]): string[] => appels.filter((a) => a.commande === 'docker').map((a) => a.args.join(' '))

const creerAcme = async (executeur: Executeur): Promise<number> => executerCli(['creer', CHEMIN_EXEMPLE, '--secrets', secretsChiffres()], deps(executeur))

describe('cadre-spawn creer', () => {
  it('valide, génère la clé de session, rend le registre et démarre le projet cadre-acme', async () => {
    const { appels, executeur } = fabrique()
    expect(await creerAcme(executeur)).toBe(0)
    const dossier = join(racine, 'clients', 'acme')
    for (const f of ['client.yaml', 'secrets.enc.yaml', 'compose.yml', '.env']) expect(existsSync(join(dossier, f)), f).toBe(true)
    expect(statSync(join(dossier, '.env')).mode & 0o777).toBe(0o600)
    expect(statSync(join(dossier, 'secrets.enc.yaml')).mode & 0o777).toBe(0o600)
    expect(readFileSync(join(dossier, '.env'), 'utf8')).toMatch(/CADRE_SESSION_CLE="[A-Za-z0-9_-]{64}"/)
    const up = dockerAppels(appels).find((a) => a.endsWith('up -d --wait --remove-orphans'))
    expect(up).toMatch(/^compose -p cadre-acme -f .*compose\.yml --env-file .*\.env up -d --wait/)
    // la clé générée est chiffrée avant d'être écrite : le fichier du registre ne contient pas la valeur en clair
    expect(readFileSync(join(dossier, 'secrets.enc.yaml'), 'utf8')).not.toMatch(/[A-Za-z0-9_-]{64}/)
    expect(appels.some((a) => a.commande === 'sops' && a.args[0] === '-e' && a.options?.entree?.includes('CADRE_SESSION_CLE'))).toBe(true)
  })

  it('n\'écrit rien et ne lance pas docker si un secret requis manque', async () => {
    const { appels, executeur } = fabrique({ sops: '{}\n' })
    expect(await creerAcme(executeur)).toBe(1)
    expect(erreurs.join('\n')).toContain('CADRE_OIDC_CLIENT_SECRET')
    expect(existsSync(join(racine, 'clients', 'acme'))).toBe(false)
    expect(dockerAppels(appels)).toEqual([])
  })

  it('refuse un domaine déjà pris par un autre client du registre', async () => {
    const { appels, executeur } = fabrique()
    expect(await creerAcme(executeur)).toBe(0)
    const autre = join(racine, 'hopital.yaml')
    writeFileSync(autre, stringify({ ...JSON.parse(JSON.stringify(descripteurAvec({ code: 'hopital', url: 'https://cadre.hopital.exemple' }))) }))
    appels.length = 0
    expect(await executerCli(['creer', autre, '--secrets', secretsChiffres()], deps(executeur))).toBe(1)
    expect(erreurs.join('\n')).toContain('domaine_deja_pris')
    expect(dockerAppels(appels)).toEqual([])
  })

  it('refuse de recréer un client existant', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    expect(await creerAcme(executeur)).toBe(1)
    expect(erreurs.join('\n')).toContain('existe déjà')
  })

  it('n\'affiche jamais de secret', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    expect([...sorties, ...erreurs].join('\n')).not.toContain('secret-oidc-essai')
  })
})

describe('cadre-spawn appliquer / arreter / demarrer / etat / mettre-a-jour', () => {
  it('appliquer re-rend et applique', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli(['appliquer', 'acme'], deps(executeur))).toBe(0)
    expect(dockerAppels(appels).some((a) => a.includes('-p cadre-acme') && a.endsWith('up -d --wait --remove-orphans'))).toBe(true)
  })

  it('arreter fixe l\'état voulu (commentaires conservés) et arrête sans supprimer les volumes', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli(['arreter', 'acme'], deps(executeur))).toBe(0)
    const yaml = readFileSync(join(racine, 'clients', 'acme', 'client.yaml'), 'utf8')
    expect(yaml).toMatch(/etat: arrete/)
    expect(yaml).toContain('# actif | arrete | supprime')
    expect(dockerAppels(appels).some((a) => a.endsWith(' stop'))).toBe(true)
    expect(dockerAppels(appels).join('\n')).not.toContain('--volumes')
    appels.length = 0
    expect(await executerCli(['demarrer', 'acme'], deps(executeur))).toBe(0)
    expect(readFileSync(join(racine, 'clients', 'acme', 'client.yaml'), 'utf8')).toMatch(/etat: actif/)
    expect(dockerAppels(appels).some((a) => a.endsWith('up -d --wait --remove-orphans'))).toBe(true)
  })

  it('etat affiche la santé de chaque brique', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    const ps = JSON.stringify({ Service: 'api', State: 'running', Health: 'healthy' })
    const executeurPs: Executeur = (c, a, o) => (a.includes('ps') ? Promise.resolve({ code: 0, sortie: `${ps}\n`, erreur: '' }) : executeur(c, a, o))
    expect(await executerCli(['etat', 'acme'], deps(executeurPs))).toBe(0)
    expect(sorties.join('\n')).toContain('api : running (healthy)')
    sorties = []
    expect(await executerCli(['etat'], deps(executeurPs))).toBe(0)
    expect(sorties.join('\n')).toContain('acme')
  })

  it('mettre-a-jour change le tag, tire les images et recrée', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli(['mettre-a-jour', 'acme', '2027.01.05'], deps(executeur))).toBe(0)
    expect(readFileSync(join(racine, 'clients', 'acme', 'compose.yml'), 'utf8')).toContain('cadre-api:2027.01.05')
    const d = dockerAppels(appels)
    expect(d.findIndex((a) => a.endsWith(' pull'))).toBeGreaterThanOrEqual(0)
    expect(d.findIndex((a) => a.endsWith(' pull'))).toBeLessThan(d.findIndex((a) => a.endsWith('up -d --wait --remove-orphans')))
  })

  it('mettre-a-jour annule le registre si le tirage échoue', async () => {
    const base = fabrique()
    await creerAcme(base.executeur)
    const { executeur } = fabrique({ dockerEchoue: (a) => a.includes('pull') })
    expect(await executerCli(['mettre-a-jour', 'acme', '2027.01.05'], deps(executeur))).toBe(1)
    expect(readFileSync(join(racine, 'clients', 'acme', 'client.yaml'), 'utf8')).toContain('version: 2026.12.11')
    expect(readFileSync(join(racine, 'clients', 'acme', 'compose.yml'), 'utf8')).toContain('cadre-api:2026.12.11')
  })

  it('refuse un code ou une version invalides avant tout accès au disque ou à docker', async () => {
    const { appels, executeur } = fabrique()
    expect(await executerCli(['appliquer', '../../etc'], deps(executeur))).toBe(1)
    expect(await executerCli(['mettre-a-jour', 'acme', 'v1; reboot'], deps(executeur))).toBe(1)
    expect(appels).toEqual([])
  })
})

describe('cadre-spawn sauvegarder / supprimer', () => {
  it('sauvegarde le volume referentiel du projet par un conteneur éphémère sans réseau', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli(['sauvegarder', 'acme'], deps(executeur))).toBe(0)
    const run = appels.find((a) => a.commande === 'docker' && a.args[0] === 'run')
    expect(run?.args).toContain('cadre-acme_referentiel:/source:ro')
    expect(run?.args).toContain('--network')
    expect(run?.args).toContain('none')
    expect(run?.args.join(' ')).toContain(`${join(racine, 'sauvegardes', 'acme')}:/sauvegarde`)
    expect(run?.args).toContain('referentiel-acme-20261211T103000Z.tar.gz')
    expect(statSync(join(racine, 'sauvegardes', 'acme')).mode & 0o777).toBe(0o700)
  })

  it('ne sauvegarde pas un volume absent (docker run en créerait un vide)', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    const { appels, executeur: sansVolume } = fabrique({ dockerEchoue: (a) => a[0] === 'volume' })
    expect(await executerCli(['sauvegarder', 'acme'], deps(sansVolume))).toBe(1)
    expect(appels.some((a) => a.args[0] === 'run')).toBe(false)
  })

  it('supprimer refuse sans confirmation (sauvegarde faite, rien de supprimé)', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli(['supprimer', 'acme'], deps(executeur))).toBe(1) // pas de `demander` : entrée non interactive
    expect(erreurs.join('\n')).toContain('Suppression refusée')
    expect(dockerAppels(appels).join('\n')).not.toContain('down')
    expect(existsSync(join(racine, 'clients', 'acme', 'client.yaml'))).toBe(true)
    expect(appels.some((a) => a.args[0] === 'run')).toBe(true) // la sauvegarde a bien précédé
  })

  it('supprimer refuse une confirmation différente du code', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli(['supprimer', 'acme', '--oui-je-confirme', 'autre'], deps(executeur))).toBe(1)
    expect(await executerCli(['supprimer', 'acme'], deps(executeur, { demander: () => Promise.resolve('oui') }))).toBe(1)
    expect(dockerAppels(appels).join('\n')).not.toContain('down')
  })

  it('supprimer : sauvegarde d\'abord, puis down --volumes après confirmation interactive', async () => {
    const { appels, executeur } = fabrique()
    await creerAcme(executeur)
    appels.length = 0
    expect(await executerCli(['supprimer', 'acme'], deps(executeur, { demander: () => Promise.resolve('acme') }))).toBe(0)
    const d = dockerAppels(appels)
    const iSauvegarde = d.findIndex((a) => a.startsWith('run '))
    const iDown = d.findIndex((a) => a.endsWith('down --volumes --remove-orphans'))
    expect(iSauvegarde).toBeGreaterThanOrEqual(0)
    expect(iDown).toBeGreaterThan(iSauvegarde)
    expect(existsSync(join(racine, 'clients', 'acme'))).toBe(false)
  })

  it('supprimer --oui-je-confirme <code> fonctionne sans interaction', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    expect(await executerCli(['supprimer', 'acme', '--oui-je-confirme', 'acme'], deps(executeur))).toBe(0)
    expect(existsSync(join(racine, 'clients', 'acme'))).toBe(false)
  })

  it('supprimer ne supprime rien si la sauvegarde échoue', async () => {
    const { executeur } = fabrique()
    await creerAcme(executeur)
    const { appels, executeur: casse } = fabrique({ dockerEchoue: (a) => a[0] === 'run' })
    expect(await executerCli(['supprimer', 'acme', '--oui-je-confirme', 'acme'], deps(casse))).toBe(1)
    expect(dockerAppels(appels).join('\n')).not.toContain('down')
    expect(existsSync(join(racine, 'clients', 'acme', 'client.yaml'))).toBe(true)
  })
})

describe('cadre-spawn proxy', () => {
  it('rend et démarre le proxy du projet cadre-proxy', async () => {
    const { appels, executeur } = fabrique()
    expect(await executerCli(['proxy', '--email', 'exploitation@exemple.test'], deps(executeur))).toBe(0)
    expect(existsSync(join(racine, 'proxy', 'compose.yml'))).toBe(true)
    expect(dockerAppels(appels)[0]).toMatch(/^compose -p cadre-proxy -f .*compose\.yml up -d --wait$/)
  })

  it('exige une adresse ACME', async () => {
    const { appels, executeur } = fabrique()
    expect(await executerCli(['proxy'], deps(executeur))).toBe(1)
    expect(appels).toEqual([])
  })
})

describe('aide', () => {
  it('commande inconnue : code 2', async () => {
    const { executeur } = fabrique()
    expect(await executerCli(['danser'], deps(executeur))).toBe(2)
  })
})

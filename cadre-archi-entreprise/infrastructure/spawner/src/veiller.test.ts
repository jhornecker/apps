import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { executerCli } from './cli.ts'
import type { Contexte } from './commandes.ts'
import { type Demande, nomFichierDemande, schemaEtat } from './echanges.ts'
import { texteExemple } from './essais/fixtures.ts'
import type { Executeur, OptionsCommande } from './executeur.ts'
import { passer, veiller } from './veiller.ts'
import { rendreCompose } from './rendu-compose.ts'
import { rendreValeursHelm } from './rendu-helm.ts'
import { descripteurExemple, SECRETS_MAXIMAUX } from './essais/fixtures.ts'

type Appel = { commande: string; args: readonly string[]; options: OptionsCommande | undefined }

const PS_SAIN = [
  { Service: 'front', State: 'running', Health: '' },
  { Service: 'api', State: 'running', Health: 'healthy' },
  { Service: 'rendu-python', State: 'running', Health: 'healthy' },
]

const fabrique = (opts: { ps?: () => unknown[]; echoue?: (args: readonly string[]) => boolean } = {}) => {
  const appels: Appel[] = []
  // sops factice « à mémoire » : ce qui a été chiffré est rendu au déchiffrement
  let stocke = ''
  const executeur: Executeur = (commande, args, options) => {
    appels.push({ commande, args, options })
    if (commande === 'docker' && opts.echoue?.(args) === true) return Promise.resolve({ code: 1, sortie: '', erreur: 'échec simulé' })
    if (commande === 'sops' && args[0] === '-d') return Promise.resolve({ code: 0, sortie: `CADRE_OIDC_CLIENT_SECRET: secret-oidc-essai\n${stocke}`, erreur: '' })
    if (commande === 'sops' && args[0] === '-e') {
      const clair = readFileSync(args.at(-1) ?? '', 'utf8')
      stocke = clair.split('\n').filter((l) => !l.startsWith('CADRE_OIDC_CLIENT_SECRET')).join('\n')
      return Promise.resolve({ code: 0, sortie: `sops-chiffre:\n${clair.replace(/: .*/g, ': ENC')}`, erreur: '' })
    }
    if (commande === 'docker' && args.includes('ps')) return Promise.resolve({ code: 0, sortie: (opts.ps?.() ?? PS_SAIN).map((l) => JSON.stringify(l)).join('\n'), erreur: '' })
    return Promise.resolve({ code: 0, sortie: '', erreur: '' })
  }
  return { appels, executeur }
}

let racine = ''
let sorties: string[] = []
let erreurs: string[] = []
let horloge = 0

const ctxDe = (executeur: Executeur): Contexte => ({
  racine,
  executeur,
  ecrire: (l) => sorties.push(l),
  ecrireErreur: (l) => erreurs.push(l),
  maintenant: () => new Date(Date.UTC(2026, 11, 11, 10, 30, 0) + horloge * 1000),
  urlHub: 'https://hub.exemple.fr/api',
})

beforeEach(() => {
  racine = mkdtempSync(join(tmpdir(), 'cadre-veiller-'))
  sorties = []
  erreurs = []
  horloge = 0
})

/** Ce que fait le hub : fiche + secrets chiffrés dans le registre, puis une demande. */
const deposerFiche = (code = 'acme', texte = texteExemple()): void => {
  const dossier = join(racine, 'clients', code)
  mkdirSync(dossier, { recursive: true })
  writeFileSync(join(dossier, 'client.yaml'), texte.replace(/^code: acme/m, `code: ${code}`))
  writeFileSync(join(dossier, 'secrets.enc.yaml'), 'sops: fictif\n')
}

let sequence = 0
const demander = (action: Demande['action'], code = 'acme', parametres: Demande['parametres'] = {}): string => {
  sequence += 1
  const quand = new Date(Date.UTC(2026, 11, 11, 10, 0, sequence))
  const d: Demande = { version: 1, quand: quand.toISOString(), code, action, par: 'op-1', parametres }
  mkdirSync(join(racine, 'demandes'), { recursive: true })
  const nom = nomFichierDemande(d, quand)
  writeFileSync(join(racine, 'demandes', nom), JSON.stringify(d))
  return nom
}

const resultat = (nom: string): { statut: string; message: string } => JSON.parse(readFileSync(join(racine, 'demandes', 'traitees', nom), 'utf8')) as { statut: string; message: string }
const etatDe = (code = 'acme') => schemaEtat.parse(JSON.parse(readFileSync(join(racine, 'clients', code, 'etat.json'), 'utf8')))
const dockerAppels = (appels: readonly Appel[]): string[] => appels.filter((a) => a.commande === 'docker').map((a) => a.args.join(' '))

describe('cadre-spawn veiller : demandes du hub', () => {
  it('crée le client déposé : rend, démarre, range le jeton (empreinte seulement), écrit l\'état, classe la demande', async () => {
    const { appels, executeur } = fabrique()
    deposerFiche()
    const nom = demander('creer')
    expect(await passer(ctxDe(executeur), 'compose')).toBe(1)
    const dossier = join(racine, 'clients', 'acme')
    expect(existsSync(join(dossier, 'compose.yml'))).toBe(true)
    expect(dockerAppels(appels).some((a) => a.endsWith('up -d --wait --remove-orphans'))).toBe(true)
    // le jeton est dans le .env de l'API ; le hub n'en reçoit que l'empreinte
    const env = readFileSync(join(dossier, '.env'), 'utf8')
    const jeton = /CADRE_HUB_JETON="([^"]+)"/.exec(env)?.[1] ?? ''
    expect(Buffer.from(jeton, 'base64url')).toHaveLength(32)
    expect(readFileSync(join(dossier, 'jeton-hub.sha256'), 'utf8').trim()).toBe(createHash('sha256').update(jeton).digest('hex'))
    expect(readFileSync(join(dossier, 'compose.yml'), 'utf8')).toContain('CADRE_HUB_URL: https://hub.exemple.fr/api')
    expect(readFileSync(join(dossier, 'compose.yml'), 'utf8')).not.toContain(jeton)
    expect(readFileSync(join(dossier, 'secrets.enc.yaml'), 'utf8')).not.toContain(jeton)
    // demande classée, sortie de la file
    expect(resultat(nom).statut).toBe('ok')
    expect(readdirSync(join(racine, 'demandes')).filter((n) => n.endsWith('.json'))).toEqual([])
    // état remonté
    const e = etatDe()
    expect(e.etat).toBe('actif')
    expect(e.version_installee).toBe('2026.12.11')
    expect(e.briques.map((b) => [b.nom, b.etat])).toEqual([['front', 'repond'], ['api', 'repond'], ['rendu', 'repond'], ['mcp', 'desactivee']])
    expect(JSON.stringify(e)).not.toContain(jeton)
  })

  it('traite les demandes dans l\'ordre, une à la fois', async () => {
    const { appels, executeur } = fabrique()
    deposerFiche()
    demander('creer')
    await passer(ctxDe(executeur), 'compose')
    appels.length = 0
    demander('arreter')
    demander('demarrer')
    expect(await passer(ctxDe(executeur), 'compose')).toBe(2)
    const d = dockerAppels(appels)
    expect(d.findIndex((a) => a.endsWith(' stop'))).toBeGreaterThanOrEqual(0)
    expect(d.findIndex((a) => a.endsWith(' stop'))).toBeLessThan(d.findIndex((a) => a.endsWith('up -d --wait --remove-orphans')))
    expect(readFileSync(join(racine, 'clients', 'acme', 'client.yaml'), 'utf8')).toMatch(/^etat: actif/m)
  })

  it('une demande en échec est classée en échec, l\'erreur remonte dans l\'état, la suivante est traitée', async () => {
    const { executeur } = fabrique({ echoue: (a) => a.includes('run') })
    deposerFiche()
    demander('creer')
    await passer(ctxDe(executeur), 'compose')
    const echec = demander('sauvegarder')
    const suite = demander('appliquer')
    await passer(ctxDe(executeur), 'compose')
    expect(resultat(echec).statut).toBe('echec')
    expect(resultat(echec).message).toContain('La sauvegarde a échoué')
    expect(resultat(suite).statut).toBe('ok')
    // le dernier traitement réussi (appliquer) a effacé l'erreur
    expect(etatDe().derniere_erreur).toBeUndefined()
    const { executeur: casse } = fabrique({ echoue: (a) => a.includes('run') })
    demander('sauvegarder')
    await passer(ctxDe(casse), 'compose')
    expect(etatDe().derniere_erreur?.message).toContain('La sauvegarde a échoué')
  })

  it('met à jour après une sauvegarde forcée, avant de changer de version', async () => {
    const { appels, executeur } = fabrique()
    deposerFiche()
    demander('creer')
    await passer(ctxDe(executeur), 'compose')
    appels.length = 0
    demander('mettre-a-jour', 'acme', { version: '2026.12.18' })
    await passer(ctxDe(executeur), 'compose')
    const d = dockerAppels(appels)
    const iSauvegarde = d.findIndex((a) => a.startsWith('run '))
    const iPull = d.findIndex((a) => a.endsWith(' pull'))
    expect(iSauvegarde).toBeGreaterThanOrEqual(0)
    expect(iSauvegarde).toBeLessThan(iPull)
    expect(readFileSync(join(racine, 'clients', 'acme', 'compose.yml'), 'utf8')).toContain('cadre-api:2026.12.18')
  })

  it('refuse de mettre à jour si la sauvegarde échoue : rien n\'est changé', async () => {
    const { executeur } = fabrique()
    deposerFiche()
    demander('creer')
    await passer(ctxDe(executeur), 'compose')
    const { executeur: casse } = fabrique({ echoue: (a) => a.includes('run') })
    const nom = demander('mettre-a-jour', 'acme', { version: '2026.12.18' })
    await passer(ctxDe(casse), 'compose')
    expect(resultat(nom).statut).toBe('echec')
    expect(readFileSync(join(racine, 'clients', 'acme', 'client.yaml'), 'utf8')).toContain('version: 2026.12.11')
  })

  it('supprime avec la confirmation du code ; refuse sans elle ; rejouée, la suppression reste sans effet', async () => {
    const { executeur } = fabrique()
    deposerFiche()
    demander('creer')
    await passer(ctxDe(executeur), 'compose')
    const refus = demander('supprimer')
    await passer(ctxDe(executeur), 'compose')
    expect(resultat(refus).statut).toBe('echec')
    expect(existsSync(join(racine, 'clients', 'acme', 'client.yaml'))).toBe(true)
    const ok = demander('supprimer', 'acme', { confirmation: 'acme' })
    await passer(ctxDe(executeur), 'compose')
    expect(resultat(ok).statut).toBe('ok')
    expect(existsSync(join(racine, 'clients', 'acme'))).toBe(false)
    const rejeu = demander('supprimer', 'acme', { confirmation: 'acme' })
    await passer(ctxDe(executeur), 'compose')
    expect(resultat(rejeu).statut).toBe('ok')
  })

  it('rejouer « creer » sur un client déjà créé applique sans erreur (idempotent)', async () => {
    const { executeur } = fabrique()
    deposerFiche()
    demander('creer')
    await passer(ctxDe(executeur), 'compose')
    const jeton = readFileSync(join(racine, 'clients', 'acme', 'jeton-hub.sha256'), 'utf8')
    const rejeu = demander('creer')
    await passer(ctxDe(executeur), 'compose')
    expect(resultat(rejeu).statut).toBe('ok')
    expect(readFileSync(join(racine, 'clients', 'acme', 'jeton-hub.sha256'), 'utf8')).toBe(jeton)
  })

  it('« mettre-a-jour » sur un client jamais déployé fixe la version et déploie (au lieu de réclamer une sauvegarde)', async () => {
    const { executeur, appels } = fabrique()
    deposerFiche()
    const nom = demander('mettre-a-jour', 'acme', { version: '2026.12.19' })
    await passer(ctxDe(executeur), 'compose')
    expect(resultat(nom).statut).toBe('ok')
    expect(readFileSync(join(racine, 'clients', 'acme', 'client.yaml'), 'utf8')).toContain('2026.12.19')
    expect(dockerAppels(appels).some((l) => l.includes('up'))).toBe(true)
  })

  it('une demande illisible ou hors schéma est classée sans rien exécuter', async () => {
    const { appels, executeur } = fabrique()
    mkdirSync(join(racine, 'demandes'), { recursive: true })
    writeFileSync(join(racine, 'demandes', '20261211T100000000Z-acme-appliquer.json'), '{"action":"rm -rf"}')
    writeFileSync(join(racine, 'demandes', '20261211T100001000Z-acme-creer.json.tmp-1'), 'brouillon')
    await passer(ctxDe(executeur), 'compose')
    expect(resultat('20261211T100000000Z-acme-appliquer.json').statut).toBe('echec')
    expect(appels).toEqual([])
    expect(existsSync(join(racine, 'demandes', '20261211T100001000Z-acme-creer.json.tmp-1'))).toBe(true)
  })

  it('remonte la brique en panne avec la date depuis laquelle elle l\'est', async () => {
    let panne = false
    const { executeur } = fabrique({ ps: () => (panne ? [PS_SAIN[0], { Service: 'api', State: 'running', Health: 'unhealthy' }, PS_SAIN[2]] : PS_SAIN) })
    deposerFiche()
    demander('creer')
    await passer(ctxDe(executeur), 'compose')
    panne = true
    horloge = 600
    await passer(ctxDe(executeur), 'compose')
    const premier = etatDe()
    expect(premier.etat).toBe('en-erreur')
    const api = premier.briques.find((b) => b.nom === 'api')
    expect(api?.etat).toBe('ne-repond-pas')
    horloge = 1200
    await passer(ctxDe(executeur), 'compose')
    expect(etatDe().briques.find((b) => b.nom === 'api')?.depuis).toBe(api?.depuis)
    expect(etatDe().briques.find((b) => b.nom === 'api')?.controle).not.toBe(api?.controle)
  })

  it('un client déposé mais pas encore créé est « en-attente » ; arrêté, ses briques sont arrêtées', async () => {
    const { executeur } = fabrique({ ps: () => PS_SAIN.map((l) => ({ ...l, State: 'exited' })) })
    deposerFiche()
    await passer(ctxDe(executeur), 'compose')
    expect(etatDe().etat).toBe('en-attente')
    demander('creer')
    await passer(ctxDe(executeur), 'compose')
    demander('arreter')
    await passer(ctxDe(executeur), 'compose')
    expect(etatDe().etat).toBe('arrete')
    expect(etatDe().briques.filter((b) => b.nom !== 'mcp').every((b) => b.etat === 'arretee')).toBe(true)
  })

  it('boucle : plusieurs passes, intervalle injecté, arrêt demandé', async () => {
    const { executeur } = fabrique()
    deposerFiche()
    let passes = 0
    const attentes: number[] = []
    await veiller(ctxDe(executeur), {
      piloteParDefaut: 'compose',
      intervalleMs: 5000,
      attendre: (ms) => {
        attentes.push(ms)
        if (attentes.length === 1) demander('creer')
        return Promise.resolve()
      },
      continuer: () => ++passes <= 2,
    })
    expect(attentes).toEqual([5000, 5000])
    expect(existsSync(join(racine, 'clients', 'acme', 'compose.yml'))).toBe(true)
  })

  it('respecte le pilote du descripteur : kubernetes passe par kubectl et helm, jamais docker', async () => {
    const appels: Appel[] = []
    const executeur: Executeur = (commande, args, options) => {
      appels.push({ commande, args, options })
      if (commande === 'sops' && args[0] === '-d') return Promise.resolve({ code: 0, sortie: 'CADRE_OIDC_CLIENT_SECRET: x\n', erreur: '' })
      if (commande === 'sops' && args[0] === '-e') return Promise.resolve({ code: 0, sortie: 'sops-chiffre: oui\n', erreur: '' })
      if (commande === 'kubectl' && args[0] === 'get') return Promise.resolve({ code: 0, sortie: JSON.stringify({ items: [{ status: { containerStatuses: [{ name: 'front', ready: true }, { name: 'api', ready: false, state: { waiting: { reason: 'CrashLoopBackOff' } } }, { name: 'rendu', ready: true }] } }] }), erreur: '' })
      return Promise.resolve({ code: 0, sortie: '', erreur: '' })
    }
    deposerFiche('acme', `${texteExemple()}pilote: kubernetes\n`)
    demander('creer')
    const ctx: Contexte = { ...ctxDe(executeur), k8s: { chart: '/chart/cadre' } }
    await passer(ctx, 'compose')
    expect(appels.some((a) => a.commande === 'helm')).toBe(true)
    expect(appels.some((a) => a.commande === 'docker')).toBe(false)
    const e = etatDe()
    expect(e.pilote).toBe('kubernetes')
    expect(e.etat).toBe('en-erreur')
    expect(e.briques.find((b) => b.nom === 'api')?.etat).toBe('ne-repond-pas')
  })
})

describe('cadre-spawn etat --ecrire', () => {
  it('écrit etat.json pour le client demandé', async () => {
    const { executeur } = fabrique()
    deposerFiche()
    demander('creer')
    await passer(ctxDe(executeur), 'compose')
    const code = await executerCli(['etat', 'acme', '--ecrire'], {
      executeur,
      env: { CADRE_SPAWNER_RACINE: racine },
      ecrire: (l) => sorties.push(l),
      ecrireErreur: (l) => erreurs.push(l),
      maintenant: () => new Date('2026-12-12T08:00:00Z'),
    })
    expect(code).toBe(0)
    expect(etatDe().mis_a_jour).toBe('2026-12-12T08:00:00.000Z')
    expect(sorties.join('\n')).toContain('etat.json écrit pour 1 client(s)')
  })
})

describe('variables du hub rendues dans la stack du client', () => {
  it('compose : CADRE_HUB_URL en clair, CADRE_HUB_JETON par référence ${...} et dans le .env seulement', () => {
    const r = rendreCompose(descripteurExemple(), SECRETS_MAXIMAUX, { racine: '/srv/cadre', urlHub: 'https://hub.exemple.fr/api' })
    expect(r['compose.yml']).toContain('CADRE_HUB_URL: https://hub.exemple.fr/api')
    expect(r['compose.yml']).toContain('CADRE_HUB_JETON: ${CADRE_HUB_JETON:-}')
    expect(r['compose.yml']).not.toContain('jeton-hub-essai')
    expect(r['.env']).toContain('CADRE_HUB_JETON="jeton-hub-essai"')
    // sans URL de hub : rien n'est rendu
    expect(rendreCompose(descripteurExemple(), SECRETS_MAXIMAUX, { racine: '/srv/cadre' })['compose.yml']).not.toContain('CADRE_HUB_URL')
  })

  it('helm : l\'URL est dans les valeurs, le jeton dans le Secret seulement', () => {
    const r = rendreValeursHelm(descripteurExemple(), SECRETS_MAXIMAUX, { urlHub: 'https://hub.exemple.fr/api' })
    expect(r['values.yaml']).toContain('CADRE_HUB_URL: https://hub.exemple.fr/api')
    expect(r['values.yaml']).not.toContain('jeton-hub-essai')
    expect(r['values.yaml']).toContain('- CADRE_HUB_JETON')
    expect(r['secret.yaml']).toContain('CADRE_HUB_JETON: jeton-hub-essai')
  })
})

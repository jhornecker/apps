import { describe, expect, it } from 'vitest'
import { descripteurAvec, descripteurExemple, descripteurMaximal, SECRETS_ESSAI, SECRETS_MAXIMAUX } from './essais/fixtures.ts'
import { ErreurRendu } from './rendu-compose.ts'
import { definitionTache, rendreEcs, tailleFargate, type BriqueEcs, type OptionsEcs, type PlanEcs } from './rendu-ecs.ts'

const O: OptionsEcs = { registre: '000000000000.dkr.ecr.eu-west-3.amazonaws.com/cadre', region: 'eu-west-3', groupeJournaux: '/cadre/clients' }
const ENTETE = 'a'.repeat(40)

const brique = (p: PlanEcs, nom: string): BriqueEcs => {
  const b = p.briques.find((x) => x.nom === nom)
  if (b === undefined) throw new Error(`brique ${nom} absente`)
  return b
}

const cablage = (p: PlanEcs) => ({
  region: 'eu-west-3',
  groupeJournaux: '/cadre/clients',
  roleExecution: 'arn:aws:iam::0:role/exec',
  roleTache: 'arn:aws:iam::0:role/cadre-clients/tache',
  efs: 'fs-1',
  architecture: 'ARM64' as const,
  arnSecret: 'arn:aws:secretsmanager:eu-west-3:0:secret:cadre/clients/acme-AbCdEf',
  pointsAcces: new Map(p.volumes.map((v) => [v.nom, `fsap-${v.nom}`])),
})

describe('rendu ecs : plan', () => {
  it('est pur et déterministe', () => {
    expect(rendreEcs(descripteurExemple(), SECRETS_ESSAI, O)).toEqual(rendreEcs(descripteurExemple(), SECRETS_ESSAI, O))
  })

  it('nomme tout par client : préfixe, espace de noms Service Connect et secret', () => {
    const p = rendreEcs(descripteurExemple(), SECRETS_ESSAI, O)
    expect(p.prefixe).toBe('cadre-acme')
    expect(p.espaceNoms).toBe('cadre-acme')
    expect(p.nomSecret).toBe('cadre/clients/acme')
  })

  it('rend front, api et rendu ; mcp seulement si actif', () => {
    expect(rendreEcs(descripteurExemple(), SECRETS_ESSAI, O).briques.map((b) => b.nom)).toEqual(['front', 'api', 'rendu'])
    expect(rendreEcs(descripteurMaximal(), SECRETS_MAXIMAUX, O).briques.map((b) => b.nom)).toEqual(['front', 'api', 'rendu', 'mcp'])
  })

  it('met les secrets dans le secret JSON du client, jamais dans l\'environnement en clair', () => {
    const p = rendreEcs(descripteurExemple(), SECRETS_ESSAI, O)
    expect(p.valeursSecret['CADRE_OIDC_CLIENT_SECRET']).toBe('secret-oidc-essai')
    const texte = JSON.stringify(p.briques.map((b) => b.conteneurs.map((c) => c.environnement)))
    expect(texte).not.toContain('secret-oidc-essai')
    expect(texte).not.toContain(SECRETS_ESSAI.CADRE_SESSION_CLE)
    expect(brique(p, 'front').conteneurs[0]?.secrets).toEqual({ CADRE_OIDC_CLIENT_SECRET: 'CADRE_OIDC_CLIENT_SECRET', CADRE_SESSION_CLE: 'CADRE_SESSION_CLE' })
  })

  it('/tmp de l\'API : un conteneur init-tmp en root le rend inscriptible avant le démarrage de l\'api (Fargate)', () => {
    const p = rendreEcs(descripteurExemple(), SECRETS_ESSAI, O)
    const conteneurs = brique(p, 'api').conteneurs
    const init = conteneurs.find((x) => x.nom === 'init-tmp')
    expect(init).toMatchObject({ essentiel: false, utilisateur: '0', commande: ['sh', '-c', 'chmod 1777 /tmp'] })
    expect(conteneurs.find((x) => x.nom === 'api')?.attendInit).toBe('init-tmp')
  })

  it('range les données du client sous /registre/clients/<code> (4 niveaux au plus, contrainte des points d accès EFS)', () => {
    const p = rendreEcs(descripteurExemple(), SECRETS_ESSAI, O)
    for (const v of p.volumes) {
      expect(v.chemin.split('/').length - 1).toBeLessThanOrEqual(4) // contrainte AWS : 4 niveaux au plus
      if (v.partage !== true) expect(v.chemin.startsWith('/registre/clients/acme/')).toBe(true)
    }
  })

  it('jeu de départ : volume partagé en lecture seule, conteneur seeds non essentiel attendu par l\'api', () => {
    const p = rendreEcs(descripteurMaximal(), SECRETS_MAXIMAUX, O)
    expect(p.volumes.find((v) => v.nom === 'jeu-demo-assurance')).toEqual({ nom: 'jeu-demo-assurance', chemin: '/registre/jeux/demo-assurance', partage: true })
    const seeds = brique(p, 'api').conteneurs.find((x) => x.nom === 'seeds')
    const api = brique(p, 'api').conteneurs.find((x) => x.nom === 'api')
    expect(seeds?.nom).toBe('seeds')
    expect(seeds?.essentiel).toBe(false)
    expect(seeds?.montages.find((m) => m.dans === '/seeds')?.lectureSeule).toBe(true)
    expect(api?.attend).toBe('seeds')
    // Jeu absent de l'EFS : le conteneur seeds ne doit pas faire échouer le démarrage de l'API.
    expect(seeds?.commande?.join(' ')).toContain('else echo')
    expect(seeds?.commande?.join(' ')).toContain('/registre/jeux/demo-assurance')
  })

  it('cloisonne le réseau par groupes de sécurité : front ← ALB, api ← front, rendu ← api, rendu sans Internet', () => {
    const p = rendreEcs(descripteurExemple(), SECRETS_ESSAI, O)
    expect(brique(p, 'front').entrees).toEqual([{ port: 3000, pair: 'alb' }])
    expect(brique(p, 'api').entrees).toEqual([{ port: 4000, pair: 'front' }])
    expect(brique(p, 'rendu').entrees).toEqual([{ port: 8000, pair: 'api' }])
    expect(brique(p, 'rendu').sorties.some((r) => 'internet' in r)).toBe(false)
    expect(brique(p, 'rendu').sorties).toContainEqual({ port: 443, pair: 'points' })
  })

  it('mcp actif : joint par l\'ALB sur /mcp et les métadonnées OAuth, lit l\'api, monte le référentiel en lecture seule', () => {
    const p = rendreEcs(descripteurMaximal(), SECRETS_MAXIMAUX, O)
    const mcp = brique(p, 'mcp')
    expect(mcp.cible?.routes[0]?.chemins).toEqual(['/mcp', '/mcp/*', '/.well-known/oauth-protected-resource*'])
    expect(mcp.cible?.routes[0]?.ordre).toBeLessThan(brique(p, 'front').cible?.routes[0]?.ordre ?? 0)
    expect(brique(p, 'api').entrees).toContainEqual({ port: 4000, pair: 'mcp' })
    expect(mcp.conteneurs[0]?.montages.find((m) => m.volume === 'referentiel')?.lectureSeule).toBe(true)
  })

  it('l\'état « arrete » rend des services à 0', () => {
    expect(rendreEcs(descripteurAvec({ etat: 'arrete' }), SECRETS_ESSAI, O).arrete).toBe(true)
  })

  it('en-tête d\'origine : repris s\'il est valide, refusé sinon', () => {
    expect(rendreEcs(descripteurExemple(), SECRETS_ESSAI, { ...O, enteteOrigine: ENTETE }).entete).toEqual({ nom: 'X-Cadre-Origine', valeur: ENTETE })
    expect(() => rendreEcs(descripteurExemple(), SECRETS_ESSAI, { ...O, enteteOrigine: 'court' })).toThrow(ErreurRendu)
  })

  it('refuse un secret manquant', () => {
    expect(() => rendreEcs(descripteurExemple(), { CADRE_SESSION_CLE: 'cle-de-session-essai-0123456789abcdefghijklmnopqrstuvwxyz' }, O)).toThrow()
  })
})

describe('rendu ecs : taille Fargate', () => {
  it('arrondit à une combinaison CPU / mémoire acceptée par Fargate', () => {
    expect(tailleFargate('0.25', '512m')).toEqual({ cpu: 256, memoire: 512 })
    const t = tailleFargate('0.5', '3g')
    expect(t.cpu).toBeGreaterThanOrEqual(512)
    expect(t.memoire).toBeGreaterThanOrEqual(3072)
    expect(tailleFargate('0.25', '4g')).toEqual({ cpu: 512, memoire: 4096 })
    expect(() => tailleFargate('32', '1g')).toThrow(ErreurRendu)
  })
})

describe('rendu ecs : définition de tâche', () => {
  it('Fargate awsvpc, racine en lecture seule, capacités retirées, journaux awslogs par client', () => {
    const p = rendreEcs(descripteurExemple(), SECRETS_ESSAI, O)
    const def = definitionTache(p, brique(p, 'api'), cablage(p))
    expect(def.family).toBe('cadre-acme-api')
    expect(def.networkMode).toBe('awsvpc')
    expect(def.requiresCompatibilities).toEqual(['FARGATE'])
    const c = def.containerDefinitions?.find((x) => x.name === 'api')
    expect(c?.readonlyRootFilesystem).toBe(true)
    expect(c?.linuxParameters?.capabilities?.drop).toEqual(['ALL'])
    expect(c?.logConfiguration?.options?.['awslogs-stream-prefix']).toBe('acme/api')
  })

  it('secrets lus par ECS par clé du secret JSON ; aucune valeur dans la définition', () => {
    const p = rendreEcs(descripteurExemple(), SECRETS_ESSAI, O)
    const def = definitionTache(p, brique(p, 'front'), cablage(p))
    expect(JSON.stringify(def)).not.toContain('secret-oidc-essai')
    const s = def.containerDefinitions?.find((x) => x.name === 'front')?.secrets?.find((x) => x.name === 'CADRE_OIDC_CLIENT_SECRET')
    expect(s?.valueFrom).toBe('arn:aws:secretsmanager:eu-west-3:0:secret:cadre/clients/acme-AbCdEf:CADRE_OIDC_CLIENT_SECRET::')
  })

  it('volumes EFS chiffrés en transit, montés par point d\'accès avec autorisation IAM', () => {
    const p = rendreEcs(descripteurExemple(), SECRETS_ESSAI, O)
    const def = definitionTache(p, brique(p, 'api'), cablage(p))
    const ref = def.volumes?.find((v) => v.name === 'referentiel')
    expect(ref?.efsVolumeConfiguration).toEqual({ fileSystemId: 'fs-1', transitEncryption: 'ENABLED', authorizationConfig: { accessPointId: 'fsap-referentiel', iam: 'ENABLED' } })
  })

  it('refuse un volume sans point d\'accès', () => {
    const p = rendreEcs(descripteurExemple(), SECRETS_ESSAI, O)
    expect(() => definitionTache(p, brique(p, 'api'), { ...cablage(p), pointsAcces: new Map() })).toThrow(ErreurRendu)
  })
})

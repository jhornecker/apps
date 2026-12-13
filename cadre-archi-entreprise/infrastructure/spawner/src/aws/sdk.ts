import { createHash } from 'node:crypto'
import {
  AuthorizeSecurityGroupEgressCommand,
  AuthorizeSecurityGroupIngressCommand,
  CreateSecurityGroupCommand,
  DeleteSecurityGroupCommand,
  DescribeSecurityGroupRulesCommand,
  DescribeSecurityGroupsCommand,
  EC2Client,
  RevokeSecurityGroupEgressCommand,
  RevokeSecurityGroupIngressCommand,
  type IpPermission,
  type SecurityGroupRule,
} from '@aws-sdk/client-ec2'
import {
  CreateServiceCommand,
  DeleteServiceCommand,
  DeleteTaskDefinitionsCommand,
  DeregisterTaskDefinitionCommand,
  DescribeServicesCommand,
  DescribeTasksCommand,
  ECSClient,
  ListTaskDefinitionsCommand,
  ListTasksCommand,
  RegisterTaskDefinitionCommand,
  UpdateServiceCommand,
  waitUntilServicesInactive,
  type Service,
} from '@aws-sdk/client-ecs'
import { CreateAccessPointCommand, DeleteAccessPointCommand, DescribeAccessPointsCommand, EFSClient, type AccessPointDescription } from '@aws-sdk/client-efs'
import {
  CreateRuleCommand,
  CreateTargetGroupCommand,
  DeleteRuleCommand,
  DeleteTargetGroupCommand,
  DescribeRulesCommand,
  DescribeTagsCommand,
  DescribeTargetGroupsCommand,
  DescribeTargetHealthCommand,
  ElasticLoadBalancingV2Client,
  ModifyRuleCommand,
  type RuleCondition,
} from '@aws-sdk/client-elastic-load-balancing-v2'
import { CreateRoleCommand, DeleteRoleCommand, DeleteRolePolicyCommand, GetRoleCommand, IAMClient, PutRolePolicyCommand } from '@aws-sdk/client-iam'
import {
  CreateSecretCommand,
  DeleteSecretCommand,
  DescribeSecretCommand,
  PutSecretValueCommand,
  RestoreSecretCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager'
import { CreateHttpNamespaceCommand, DeleteNamespaceCommand, GetOperationCommand, ListNamespacesCommand, ServiceDiscoveryClient } from '@aws-sdk/client-servicediscovery'
import { ErreurSpawner } from '../registre.ts'
import type { NomBriqueEcs, RegleSg, VolumeEcs } from '../rendu-ecs.ts'
import { ETIQUETTE_CLIENT, type ConfigEcs, type EtatService, type GroupeVoulu, type PortAws, type RouteVoulue, type ServiceVoulu } from './port.ts'

/**
 * Adaptateur réel du port AWS (SDK v3). Jamais exécuté dans les tests (aucun compte AWS) : vérifié par le typage
 * et à l'essai sur le compte du porteur. Chaque ressource porte l'étiquette `cadre-client` ; les noms sont dérivés du
 * code client (déjà validé par son motif). Les droits IAM du spawner (Terraform) bornent tout ceci aux ressources
 * étiquetées et au chemin IAM `/cadre-clients/`.
 */

const BRIQUES: readonly NomBriqueEcs[] = ['front', 'api', 'rendu', 'mcp']
const attendre = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const nomErreur = (e: unknown): string => (e instanceof Error ? e.name : '')
const etiquettes = (code: string) => [{ Key: ETIQUETTE_CLIENT, Value: code }]
const nomService = (code: string, b: NomBriqueEcs): string => `cadre-${code}-${b}`
/** Groupe cible : 32 caractères au plus, d'où une empreinte courte du code. */
const nomCible = (code: string, b: NomBriqueEcs): string => `cadre-${createHash('sha256').update(code).digest('hex').slice(0, 10)}-${b}`
const compte = (arnRole: string): string => arnRole.split(':')[4] ?? ''

export const awsSdk = (c: ConfigEcs): PortAws => {
  const region = { region: c.region }
  const ec2 = new EC2Client(region)
  const ecs = new ECSClient(region)
  const efs = new EFSClient(region)
  const elb = new ElasticLoadBalancingV2Client(region)
  const iam = new IAMClient(region)
  const sm = new SecretsManagerClient(region)
  const sd = new ServiceDiscoveryClient(region)

  const servicesDuClient = async (code: string): Promise<readonly Service[]> => {
    const r = await ecs.send(new DescribeServicesCommand({ cluster: c.cluster, services: BRIQUES.map((b) => nomService(code, b)) }))
    return (r.services ?? []).filter((s) => s.status === 'ACTIVE')
  }

  const groupesDuClient = async (code: string) =>
    (await ec2.send(new DescribeSecurityGroupsCommand({ Filters: [{ Name: 'vpc-id', Values: [c.vpc] }, { Name: `tag:${ETIQUETTE_CLIENT}`, Values: [code] }] }))).SecurityGroups ?? []

  const pointsDuFs = async (): Promise<AccessPointDescription[]> => {
    const sortie: AccessPointDescription[] = []
    let jeton: string | undefined
    do {
      const r = await efs.send(new DescribeAccessPointsCommand({ FileSystemId: c.efs, ...(jeton !== undefined ? { NextToken: jeton } : {}) }))
      sortie.push(...(r.AccessPoints ?? []))
      jeton = r.NextToken
    } while (jeton !== undefined)
    return sortie
  }
  const etiquette = (ap: AccessPointDescription, cle: string): string | undefined => ap.Tags?.find((t) => t.Key === cle)?.Value

  /** Règles de l'écouteur qui appartiennent au client (étiquette), avec leur priorité. */
  const reglesDuClient = async (code: string) => {
    const regles = (await elb.send(new DescribeRulesCommand({ ListenerArn: c.ecouteur }))).Rules ?? []
    const arns = regles.map((r) => r.RuleArn).filter((a): a is string => a !== undefined)
    const tags = new Map<string, Record<string, string>>()
    for (let i = 0; i < arns.length; i += 20) {
      const r = await elb.send(new DescribeTagsCommand({ ResourceArns: arns.slice(i, i + 20) }))
      for (const d of r.TagDescriptions ?? []) if (d.ResourceArn !== undefined) tags.set(d.ResourceArn, Object.fromEntries((d.Tags ?? []).map((t) => [t.Key ?? '', t.Value ?? ''])))
    }
    return {
      toutes: regles,
      client: regles
        .filter((r) => r.RuleArn !== undefined && tags.get(r.RuleArn)?.[ETIQUETTE_CLIENT] === code)
        .map((r) => ({ arn: r.RuleArn ?? '', priorite: Number(r.Priority), route: tags.get(r.RuleArn ?? '')?.['cadre-route'] ?? '' })),
    }
  }

  const permission = (r: RegleSg, groupes: ReadonlyMap<NomBriqueEcs, string>): IpPermission => {
    const base = { IpProtocol: 'tcp', FromPort: r.port, ToPort: r.port }
    if ('internet' in r) return { ...base, IpRanges: [{ CidrIp: '0.0.0.0/0' }] }
    if ('prefixe' in r) return { ...base, PrefixListIds: [{ PrefixListId: c.prefixeS3 }] }
    const id = r.pair === 'alb' ? c.sgAlb : r.pair === 'efs' ? c.sgEfs : r.pair === 'points' ? c.sgPoints : groupes.get(r.pair)
    if (id === undefined) throw new ErreurSpawner(`Groupe de sécurité inconnu : ${r.pair}`)
    return { ...base, UserIdGroupPairs: [{ GroupId: id }] }
  }
  const cle = (p: { port?: number; cidr?: string; prefixe?: string; groupe?: string }): string => `${String(p.port)}|${p.cidr ?? ''}|${p.prefixe ?? ''}|${p.groupe ?? ''}`
  const cleVoulue = (p: IpPermission): string =>
    cle({ port: p.FromPort ?? -1, ...(p.IpRanges?.[0]?.CidrIp !== undefined ? { cidr: p.IpRanges[0].CidrIp } : {}), ...(p.PrefixListIds?.[0]?.PrefixListId !== undefined ? { prefixe: p.PrefixListIds[0].PrefixListId } : {}), ...(p.UserIdGroupPairs?.[0]?.GroupId !== undefined ? { groupe: p.UserIdGroupPairs[0].GroupId } : {}) })
  const cleActuelle = (r: SecurityGroupRule): string =>
    r.IpProtocol !== 'tcp' || r.FromPort !== r.ToPort
      ? `autre:${r.SecurityGroupRuleId ?? ''}`
      : cle({ port: r.FromPort ?? -1, ...(r.CidrIpv4 !== undefined ? { cidr: r.CidrIpv4 } : {}), ...(r.PrefixListId !== undefined ? { prefixe: r.PrefixListId } : {}), ...(r.ReferencedGroupInfo?.GroupId !== undefined ? { groupe: r.ReferencedGroupInfo.GroupId } : {}) })

  /** Remplace les règles d'un groupe par celles voulues (révoque le reste, y compris la sortie « tout » posée à la création). */
  const synchroniser = async (groupe: string, voulues: readonly IpPermission[], sortie: boolean): Promise<void> => {
    const actuelles = ((await ec2.send(new DescribeSecurityGroupRulesCommand({ Filters: [{ Name: 'group-id', Values: [groupe] }] }))).SecurityGroupRules ?? []).filter((r) => r.IsEgress === sortie)
    const voulu = new Map(voulues.map((p) => [cleVoulue(p), p]))
    const enTrop = actuelles.filter((r) => !voulu.has(cleActuelle(r))).map((r) => r.SecurityGroupRuleId).filter((x): x is string => x !== undefined)
    const presentes = new Set(actuelles.map(cleActuelle))
    const manquantes = [...voulu].filter(([k]) => !presentes.has(k)).map(([, p]) => p)
    if (enTrop.length > 0) {
      if (sortie) await ec2.send(new RevokeSecurityGroupEgressCommand({ GroupId: groupe, SecurityGroupRuleIds: enTrop }))
      else await ec2.send(new RevokeSecurityGroupIngressCommand({ GroupId: groupe, SecurityGroupRuleIds: enTrop }))
    }
    if (manquantes.length > 0) {
      if (sortie) await ec2.send(new AuthorizeSecurityGroupEgressCommand({ GroupId: groupe, IpPermissions: manquantes }))
      else await ec2.send(new AuthorizeSecurityGroupIngressCommand({ GroupId: groupe, IpPermissions: manquantes }))
    }
  }

  return {
    ecrireSecret: async (code, nom, valeurs) => {
      const SecretString = JSON.stringify(valeurs)
      try {
        const d = await sm.send(new DescribeSecretCommand({ SecretId: nom }))
        if (d.DeletedDate !== undefined) await sm.send(new RestoreSecretCommand({ SecretId: nom }))
        const r = await sm.send(new PutSecretValueCommand({ SecretId: nom, SecretString }))
        return r.ARN ?? ''
      } catch (e) {
        if (nomErreur(e) !== 'ResourceNotFoundException') throw e
        const r = await sm.send(new CreateSecretCommand({ Name: nom, SecretString, Tags: etiquettes(code) }))
        return r.ARN ?? ''
      }
    },
    supprimerSecret: async (nom) => {
      try {
        await sm.send(new DeleteSecretCommand({ SecretId: nom, RecoveryWindowInDays: 7 }))
      } catch (e) {
        if (nomErreur(e) !== 'ResourceNotFoundException') throw e
      }
    },

    assurerEspaceNoms: async (code, nom) => {
      const trouve = async () => (await sd.send(new ListNamespacesCommand({ Filters: [{ Name: 'NAME', Values: [nom], Condition: 'EQ' }] }))).Namespaces?.[0]
      const existant = await trouve()
      if (existant?.Arn !== undefined) return existant.Arn
      const op = await sd.send(new CreateHttpNamespaceCommand({ Name: nom, CreatorRequestId: `cadre-${code}`, Tags: etiquettes(code) }))
      for (let i = 0; i < 30; i++) {
        const etat = (await sd.send(new GetOperationCommand({ OperationId: op.OperationId }))).Operation?.Status
        if (etat === 'SUCCESS') break
        if (etat === 'FAIL') throw new ErreurSpawner(`Création de l'espace de noms ${nom} en échec`)
        await attendre(2000)
      }
      const cree = await trouve()
      if (cree?.Arn === undefined) throw new ErreurSpawner(`Espace de noms ${nom} introuvable après création`)
      return cree.Arn
    },
    supprimerEspaceNoms: async (nom) => {
      const ns = (await sd.send(new ListNamespacesCommand({ Filters: [{ Name: 'NAME', Values: [nom], Condition: 'EQ' }] }))).Namespaces?.[0]
      if (ns?.Id === undefined) return
      // Les services Cloud Map créés par Service Connect disparaissent avec les services ECS, parfois avec un délai.
      for (let i = 0; i < 10; i++) {
        try {
          await sd.send(new DeleteNamespaceCommand({ Id: ns.Id }))
          return
        } catch (e) {
          if (nomErreur(e) !== 'ResourceInUse') throw e
          await attendre(6000)
        }
      }
      throw new ErreurSpawner(`L'espace de noms ${nom} est encore utilisé : relancer la suppression plus tard`)
    },

    assurerPointAcces: async (code, v: VolumeEcs) => {
      // `partage:v2:` : les volumes partagés vivent désormais sous /registre (visibles du spawner) ; l'ancien point d'accès, à la racine, est laissé de côté.
      const repere = v.partage === true ? `partage:v2:${v.nom}` : `${code}:${v.nom}`
      const jeton = createHash('sha256').update(repere).digest('hex').slice(0, 64)
      // Retrouve un point d'accès déjà créé : par étiquette, par jeton de création ou par dossier racine (jamais plus d'un par volume).
      const trouver = async () => {
        const ap = (await pointsDuFs()).find((x) => x.LifeCycleState !== 'deleting' && x.LifeCycleState !== 'deleted' && (etiquette(x, 'cadre-volume') === repere || x.ClientToken === jeton || x.RootDirectory?.Path === v.chemin))
        return ap?.AccessPointId !== undefined && ap.AccessPointArn !== undefined ? { id: ap.AccessPointId, arn: ap.AccessPointArn } : undefined
      }
      const existant = await trouver()
      if (existant !== undefined) return existant
      try {
        const r = await efs.send(
          new CreateAccessPointCommand({
            ClientToken: jeton,
            FileSystemId: c.efs,
            PosixUser: { Uid: 1000, Gid: 1000 },
            RootDirectory: { Path: v.chemin, CreationInfo: { OwnerUid: 1000, OwnerGid: 1000, Permissions: v.partage === true ? '0750' : '0700' } },
            Tags: [{ Key: 'cadre-volume', Value: repere }, ...(v.partage === true ? [] : etiquettes(code))],
          }),
        )
        if (r.AccessPointId === undefined || r.AccessPointArn === undefined) throw new ErreurSpawner(`Point d'accès EFS ${v.nom} non créé`)
        return { id: r.AccessPointId, arn: r.AccessPointArn }
      } catch (e) {
        if (nomErreur(e) !== 'AccessPointAlreadyExists') throw e
        // Créé par un essai précédent mais pas encore visible dans la liste (cohérence à terme) : on attend et on le reprend.
        for (let essai = 0; essai < 6; essai++) {
          await attendre(2000)
          const reprise = await trouver()
          if (reprise !== undefined) return reprise
        }
        throw new ErreurSpawner(`Point d'accès EFS ${v.nom} : déjà créé (jeton ${jeton.slice(0, 8)}…) mais introuvable dans la liste ; vérifier les points d'accès du système de fichiers ${c.efs}`)
      }
    },
    supprimerPointsAcces: async (code) => {
      for (const ap of await pointsDuFs()) {
        if (etiquette(ap, ETIQUETTE_CLIENT) === code && ap.AccessPointId !== undefined) await efs.send(new DeleteAccessPointCommand({ AccessPointId: ap.AccessPointId }))
      }
    },

    assurerRoleTache: async (code, pointsAcces) => {
      const RoleName = `cadre-${code}-tache`
      try {
        await iam.send(new GetRoleCommand({ RoleName }))
      } catch (e) {
        if (nomErreur(e) !== 'NoSuchEntityException') throw e
        await iam.send(
          new CreateRoleCommand({
            RoleName,
            Path: '/cadre-clients/',
            PermissionsBoundary: c.limiteRoles,
            Tags: etiquettes(code),
            AssumeRolePolicyDocument: JSON.stringify({
              Version: '2012-10-17',
              Statement: [{ Effect: 'Allow', Principal: { Service: 'ecs-tasks.amazonaws.com' }, Action: 'sts:AssumeRole', Condition: { StringEquals: { 'aws:SourceAccount': compte(c.roleExecution) } } }],
            }),
          }),
        )
      }
      const fs = `arn:aws:elasticfilesystem:${c.region}:${compte(c.roleExecution)}:file-system/${c.efs}`
      await iam.send(
        new PutRolePolicyCommand({
          RoleName,
          PolicyName: 'efs-du-client',
          PolicyDocument: JSON.stringify({
            Version: '2012-10-17',
            Statement: [{ Effect: 'Allow', Action: ['elasticfilesystem:ClientMount', 'elasticfilesystem:ClientWrite'], Resource: fs, Condition: { StringEquals: { 'elasticfilesystem:AccessPointArn': [...pointsAcces] } } }],
          }),
        }),
      )
      const r = await iam.send(new GetRoleCommand({ RoleName }))
      return r.Role?.Arn ?? ''
    },
    supprimerRoleTache: async (code) => {
      const RoleName = `cadre-${code}-tache`
      try {
        await iam.send(new DeleteRolePolicyCommand({ RoleName, PolicyName: 'efs-du-client' }))
      } catch (e) {
        if (nomErreur(e) !== 'NoSuchEntityException') throw e
      }
      try {
        await iam.send(new DeleteRoleCommand({ RoleName }))
      } catch (e) {
        if (nomErreur(e) !== 'NoSuchEntityException') throw e
      }
    },

    assurerGroupes: async (code, groupes: readonly GroupeVoulu[]) => {
      const existants = await groupesDuClient(code)
      const ids = new Map<NomBriqueEcs, string>()
      for (const g of groupes) {
        const GroupName = `cadre-${code}-${g.brique}`
        const trouve = existants.find((x) => x.GroupName === GroupName)?.GroupId
        const id =
          trouve ??
          (
            await ec2.send(
              new CreateSecurityGroupCommand({
                GroupName,
                Description: `Cadre ${code} : ${g.brique}`,
                VpcId: c.vpc,
                TagSpecifications: [{ ResourceType: 'security-group', Tags: [...etiquettes(code), { Key: 'Name', Value: GroupName }] }],
              }),
            )
          ).GroupId
        if (id === undefined) throw new ErreurSpawner(`Groupe de sécurité ${GroupName} non créé`)
        ids.set(g.brique, id)
      }
      // Les règles se posent une fois tous les groupes connus (elles se citent entre elles).
      for (const g of groupes) {
        const id = ids.get(g.brique) ?? ''
        await synchroniser(id, g.entrees.map((r) => permission(r, ids)), false)
        await synchroniser(id, g.sorties.map((r) => permission(r, ids)), true)
      }
      return ids
    },
    supprimerGroupes: async (code) => {
      const groupes = await groupesDuClient(code)
      // Vider d'abord les règles : un groupe cité par un autre ne se supprime pas.
      for (const g of groupes) {
        if (g.GroupId === undefined) continue
        try {
          await synchroniser(g.GroupId, [], false)
          await synchroniser(g.GroupId, [], true)
        } catch (e) {
          if (nomErreur(e) !== 'InvalidGroup.NotFound') throw e // déjà supprimé : rien à vider
        }
      }
      for (const g of groupes) {
        if (g.GroupId === undefined) continue
        for (let i = 0; ; i++) {
          try {
            await ec2.send(new DeleteSecurityGroupCommand({ GroupId: g.GroupId }))
            break
          } catch (e) {
            // Interfaces réseau des tâches en cours de libération.
            if (nomErreur(e) === 'InvalidGroup.NotFound') break // déjà supprimé (reprise d'une suppression interrompue)
            if (nomErreur(e) !== 'DependencyViolation' || i >= 20) throw e
            await attendre(6000)
          }
        }
      }
    },

    supprimerDefinitions: async (code) => {
      // Familles exactes `cadre-<code>-<brique>` : le préfixe seul confondrait `a` et `a-b`.
      const familles = new Set(BRIQUES.map((b) => nomService(code, b)))
      const lister = async (statut: 'ACTIVE' | 'INACTIVE'): Promise<string[]> => {
        const arns: string[] = []
        for (const famille of familles) {
          let jeton: string | undefined
          do {
            const r = await ecs.send(new ListTaskDefinitionsCommand({ familyPrefix: famille, status: statut, ...(jeton !== undefined ? { nextToken: jeton } : {}) }))
            for (const arn of r.taskDefinitionArns ?? []) if (arn.split('/').pop()?.split(':')[0] === famille) arns.push(arn)
            jeton = r.nextToken
          } while (jeton !== undefined)
        }
        return arns
      }
      for (const arn of await lister('ACTIVE')) await ecs.send(new DeregisterTaskDefinitionCommand({ taskDefinition: arn }))
      const inactives = await lister('INACTIVE')
      for (let i = 0; i < inactives.length; i += 10) await ecs.send(new DeleteTaskDefinitionsCommand({ taskDefinitions: inactives.slice(i, i + 10) }))
    },

    enregistrerDefinition: async (definition) => {
      const r = await ecs.send(new RegisterTaskDefinitionCommand(definition))
      const arn = r.taskDefinition?.taskDefinitionArn
      if (arn === undefined) throw new ErreurSpawner(`Définition de tâche ${definition.family ?? ''} non enregistrée`)
      return arn
    },

    assurerEntree: async (code, routes: readonly RouteVoulue[], entete) => {
      const cibles = new Map<NomBriqueEcs, string>()
      for (const r of routes) {
        if (cibles.has(r.brique)) continue
        const Name = nomCible(code, r.brique)
        let arn: string | undefined
        try {
          arn = (await elb.send(new DescribeTargetGroupsCommand({ Names: [Name] }))).TargetGroups?.[0]?.TargetGroupArn
        } catch (e) {
          if (nomErreur(e) !== 'TargetGroupNotFoundException') throw e
        }
        arn ??= (
          await elb.send(
            new CreateTargetGroupCommand({
              Name,
              Protocol: 'HTTP',
              Port: r.port,
              VpcId: c.vpc,
              TargetType: 'ip',
              HealthCheckPath: r.sante,
              Matcher: { HttpCode: '200-399' },
              Tags: etiquettes(code),
            }),
          )
        ).TargetGroups?.[0]?.TargetGroupArn
        if (arn === undefined) throw new ErreurSpawner(`Groupe cible ${Name} non créé`)
        cibles.set(r.brique, arn)
      }
      const { toutes, client } = await reglesDuClient(code)
      // Un bloc de 10 priorités par client : 10k + ordre (le MCP, ordre 1, passe avant le front, ordre 2).
      const prises = new Set(toutes.map((r) => Number(r.Priority)).filter((p) => Number.isFinite(p)))
      let bloc = client.length > 0 ? Math.floor((client[0]?.priorite ?? 10) / 10) : 1
      if (client.length === 0) while ([...Array(10).keys()].some((i) => prises.has(bloc * 10 + i))) bloc++
      for (const r of routes) {
        const Conditions: RuleCondition[] = [
          { Field: 'host-header', HostHeaderConfig: { Values: [r.hote] } },
          ...(r.chemins !== undefined ? [{ Field: 'path-pattern', PathPatternConfig: { Values: [...r.chemins] } }] : []),
          ...(entete !== undefined ? [{ Field: 'http-header', HttpHeaderConfig: { HttpHeaderName: entete.nom, Values: [entete.valeur] } }] : []),
        ]
        const Actions = [{ Type: 'forward' as const, TargetGroupArn: cibles.get(r.brique) ?? '' }]
        const repere = `${r.brique}:${String(r.ordre)}`
        const existante = client.find((x) => x.route === repere)
        if (existante !== undefined) await elb.send(new ModifyRuleCommand({ RuleArn: existante.arn, Conditions, Actions }))
        else
          await elb.send(
            new CreateRuleCommand({ ListenerArn: c.ecouteur, Priority: bloc * 10 + r.ordre, Conditions, Actions, Tags: [...etiquettes(code), { Key: 'cadre-route', Value: repere }] }),
          )
      }
      return cibles
    },
    supprimerEntree: async (code) => {
      for (const r of (await reglesDuClient(code)).client) await elb.send(new DeleteRuleCommand({ RuleArn: r.arn }))
      for (const b of BRIQUES) {
        try {
          const tg = (await elb.send(new DescribeTargetGroupsCommand({ Names: [nomCible(code, b)] }))).TargetGroups?.[0]?.TargetGroupArn
          if (tg !== undefined) await elb.send(new DeleteTargetGroupCommand({ TargetGroupArn: tg }))
        } catch (e) {
          if (nomErreur(e) !== 'TargetGroupNotFoundException') throw e
        }
      }
    },

    assurerService: async (code, s: ServiceVoulu) => {
      const serviceName = nomService(code, s.brique)
      const reseau = { awsvpcConfiguration: { subnets: [...c.sousReseaux], securityGroups: [s.groupe], assignPublicIp: 'DISABLED' as const } }
      const connexion = {
        enabled: true,
        namespace: s.espaceNoms,
        services: s.publie !== undefined ? [{ portName: s.brique, discoveryName: s.publie.alias, clientAliases: [{ port: s.publie.port, dnsName: s.publie.alias }] }] : [],
      }
      const equilibreurs = s.cible !== undefined ? [{ targetGroupArn: s.cible.arn, containerName: s.brique, containerPort: s.cible.port }] : []
      const existant = (await servicesDuClient(code)).find((x) => x.serviceName === serviceName)
      if (existant !== undefined) {
        await ecs.send(
          new UpdateServiceCommand({ cluster: c.cluster, service: serviceName, taskDefinition: s.definition, desiredCount: s.nombre, networkConfiguration: reseau, serviceConnectConfiguration: connexion, loadBalancers: equilibreurs }),
        )
        return
      }
      // ECS renvoie parfois « The conditional request failed » (condition interne, transitoire) juste après la création de l'espace
      // de noms ou de la définition : on réessaie quelques fois avant d'abandonner.
      for (let essai = 1; ; essai++) {
        try {
          await ecs.send(
        new CreateServiceCommand({
          cluster: c.cluster,
          serviceName,
          taskDefinition: s.definition,
          desiredCount: s.nombre,
          launchType: 'FARGATE',
          platformVersion: 'LATEST',
          networkConfiguration: reseau,
          serviceConnectConfiguration: connexion,
          loadBalancers: equilibreurs,
          ...(s.cible !== undefined ? { healthCheckGracePeriodSeconds: 120 } : {}),
          deploymentConfiguration: { deploymentCircuitBreaker: { enable: true, rollback: true }, minimumHealthyPercent: 100, maximumPercent: 200 },
          enableECSManagedTags: true,
          propagateTags: 'SERVICE',
          tags: [{ key: ETIQUETTE_CLIENT, value: code }],
        }),
          )
          return
        } catch (e) {
          const transitoire = nomErreur(e) === 'InvalidParameterException' && e instanceof Error && e.message.includes('conditional request failed')
          if (!transitoire || essai >= 5) throw e
          await attendre(5000 * essai)
        }
      }
    },
    mettreAEchelle: async (code, nombre) => {
      for (const s of await servicesDuClient(code)) await ecs.send(new UpdateServiceCommand({ cluster: c.cluster, service: s.serviceName, desiredCount: nombre }))
    },
    supprimerServices: async (code) => {
      const services = await servicesDuClient(code)
      for (const s of services) await ecs.send(new DeleteServiceCommand({ cluster: c.cluster, service: s.serviceName, force: true }))
      const noms = services.map((s) => s.serviceName).filter((n): n is string => n !== undefined)
      if (noms.length > 0) await waitUntilServicesInactive({ client: ecs, maxWaitTime: 600 }, { cluster: c.cluster, services: noms })
    },
    etatServices: async (code) => {
      let services: readonly Service[]
      try {
        services = await servicesDuClient(code)
      } catch {
        return undefined
      }
      const sortie = new Map<NomBriqueEcs, EtatService>()
      for (const s of services) {
        const brique = BRIQUES.find((b) => s.serviceName === nomService(code, b))
        if (brique === undefined) continue
        const primaire = s.deployments?.find((d) => d.status === 'PRIMARY')
        const deploiement = primaire?.rolloutState === 'FAILED' ? 'echec' : primaire?.rolloutState === 'IN_PROGRESS' ? 'en_cours' : 'termine'
        // Cause lisible : raison du déploiement, derniers événements du service (placement, circuit breaker, santé ALB).
        const morceaux: string[] = []
        if (primaire?.rolloutStateReason !== undefined && deploiement !== 'termine') morceaux.push(primaire.rolloutStateReason)
        for (const ev of (s.events ?? []).slice(0, 2)) if (ev.message !== undefined) morceaux.push(ev.message.replace(/^\(service [^)]*\) /, ''))
        // Pourquoi des tâches s'arrêtent : raison d'arrêt et code de sortie des dernières tâches arrêtées du service.
        if (deploiement !== 'termine' || (s.runningCount ?? 0) < (s.desiredCount ?? 0)) {
          try {
            const arrets = (await ecs.send(new ListTasksCommand({ cluster: c.cluster, serviceName: s.serviceName ?? '', desiredStatus: 'STOPPED', maxResults: 3 }))).taskArns ?? []
            if (arrets.length > 0) {
              const taches = (await ecs.send(new DescribeTasksCommand({ cluster: c.cluster, tasks: arrets }))).tasks ?? []
              for (const t of taches.slice(0, 2)) {
                const conteneurs = (t.containers ?? []).filter((x) => x.exitCode !== undefined || x.reason !== undefined).map((x) => `${x.name ?? '?'} sortie ${x.exitCode !== undefined ? String(x.exitCode) : '?'}${x.reason !== undefined ? ` ${x.reason.slice(0, 120)}` : ''}`)
                morceaux.unshift(`tâche arrêtée : ${(t.stoppedReason ?? 'raison inconnue').slice(0, 160)}${conteneurs.length > 0 ? ` [${conteneurs.join(', ')}]` : ''}`)
              }
            }
          } catch (e) {
            morceaux.unshift(`tâches arrêtées illisibles (${e instanceof Error ? e.name : 'erreur'})`)
          }
        }
        // Santé vue par l'ALB, seulement pour les briques exposées et dont les tâches tournent.
        let sain: boolean | undefined
        const groupeCible = s.loadBalancers?.[0]?.targetGroupArn
        if (groupeCible !== undefined && (s.runningCount ?? 0) > 0) {
          try {
            const cibles = (await elb.send(new DescribeTargetHealthCommand({ TargetGroupArn: groupeCible }))).TargetHealthDescriptions ?? []
            sain = cibles.length > 0 && cibles.every((t) => t.TargetHealth?.State === 'healthy')
            if (!sain) morceaux.push(`ALB : ${cibles.length === 0 ? 'aucune cible enregistrée' : cibles.map((t) => `${t.TargetHealth?.State ?? '?'}${t.TargetHealth?.Reason !== undefined ? ` (${t.TargetHealth.Reason})` : ''}`).join(', ')}`)
          } catch (e) {
            morceaux.push(`ALB : santé illisible (${e instanceof Error ? e.name : 'erreur'})`)
          }
        }
        const detail = morceaux.join(' ; ').slice(0, 395)
        sortie.set(brique, { voulu: s.desiredCount ?? 0, enCours: s.runningCount ?? 0, deploiement, ...(sain !== undefined ? { sain } : {}), ...(detail !== '' ? { detail } : {}) })
      }
      return sortie
    },
  }
}

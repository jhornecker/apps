import type { RegisterTaskDefinitionCommandInput } from '@aws-sdk/client-ecs'
import type { NomBriqueEcs, RegleSg, VolumeEcs } from '../rendu-ecs.ts'

/**
 * Port AWS du pilote ECS : des opérations de haut niveau, IDEMPOTENTES, toutes bornées à UN client et repérées par
 * l'étiquette `cadre-client = <code>`. Le pilote (`commandes-ecs.ts`) ne connaît que ce port ; l'adaptateur réel
 * (`aws/sdk.ts`) parle au SDK AWS, l'adaptateur mémoire (`aws/memoire.ts`) sert aux tests. Aucun secret n'est rendu
 * par une lecture : le secret du client est écrit, jamais relu.
 */

export const ETIQUETTE_CLIENT = 'cadre-client'

/** Réglages partagés posés par Terraform (variables d'environnement du spawner). */
export type ConfigEcs = {
  readonly region: string
  readonly cluster: string
  /** Préfixe des images ECR (sans `/cadre-<brique>`). */
  readonly registre: string
  readonly groupeJournaux: string
  /** Rôle d'exécution commun (tirer les images, lire les secrets `cadre/clients/*`, écrire les journaux). */
  readonly roleExecution: string
  /** Limite de permissions imposée aux rôles de tâche créés par client. */
  readonly limiteRoles: string
  readonly efs: string
  readonly vpc: string
  readonly sousReseaux: readonly string[]
  /** Groupes de sécurité communs : ALB (entrée de CloudFront) et cibles de montage EFS. */
  readonly sgAlb: string
  readonly sgEfs: string
  /** Groupe des points de terminaison VPC (ECR, journaux, Secrets Manager) et liste de préfixes S3 de la région. */
  readonly sgPoints: string
  readonly prefixeS3: string
  /** Écouteur HTTPS de l'ALB interne. */
  readonly ecouteur: string
  readonly architecture: 'ARM64' | 'X86_64'
}

export type GroupeVoulu = { readonly brique: NomBriqueEcs; readonly entrees: readonly RegleSg[]; readonly sorties: readonly RegleSg[] }

export type RouteVoulue = {
  readonly brique: NomBriqueEcs
  readonly port: number
  readonly sante: string
  readonly hote: string
  readonly chemins?: readonly string[]
  /** 1 passe avant 2 (le MCP avant le front sur le même hôte). */
  readonly ordre: number
}

export type ServiceVoulu = {
  readonly brique: NomBriqueEcs
  readonly definition: string
  readonly groupe: string
  readonly nombre: 0 | 1
  readonly espaceNoms: string
  readonly publie?: { readonly alias: string; readonly port: number }
  /** Groupe cible de l'ALB (front, mcp) et port du conteneur. */
  readonly cible?: { readonly arn: string; readonly port: number }
}

export type EtatService = {
  readonly voulu: number
  readonly enCours: number
  readonly deploiement: 'termine' | 'en_cours' | 'echec'
  /** Santé vue par l'ALB (cibles saines) ; absent : brique sans cible ALB. */
  readonly sain?: boolean
  /** Cause lisible (derniers événements du service, raison du déploiement, état des cibles ALB) ; jamais de secret. */
  readonly detail?: string
}

export type PortAws = {
  /** Crée ou remplace la valeur JSON du secret ; retourne son ARN. */
  readonly ecrireSecret: (code: string, nom: string, valeurs: Readonly<Record<string, string>>) => Promise<string>
  readonly supprimerSecret: (nom: string) => Promise<void>
  /** Espace de noms Service Connect (Cloud Map, HTTP) du client ; retourne son ARN. */
  readonly assurerEspaceNoms: (code: string, nom: string) => Promise<string>
  readonly supprimerEspaceNoms: (nom: string) => Promise<void>
  /** Point d'accès EFS (uid/gid 1000, 0700) ; retourne son ID et son ARN. */
  readonly assurerPointAcces: (code: string, volume: VolumeEcs) => Promise<{ readonly id: string; readonly arn: string }>
  readonly supprimerPointsAcces: (code: string) => Promise<void>
  /** Rôle de tâche du client : monter SES points d'accès, rien d'autre ; retourne son ARN. */
  readonly assurerRoleTache: (code: string, pointsAcces: readonly string[]) => Promise<string>
  readonly supprimerRoleTache: (code: string) => Promise<void>
  /** Groupes de sécurité du client, un par brique, règles remplacées à l'identique ; retourne brique → ID. */
  readonly assurerGroupes: (code: string, groupes: readonly GroupeVoulu[]) => Promise<ReadonlyMap<NomBriqueEcs, string>>
  readonly supprimerGroupes: (code: string) => Promise<void>
  /** Désinscrit toutes les révisions des définitions de tâche du client (`cadre-<code>-<brique>`), puis les supprime. */
  readonly supprimerDefinitions: (code: string) => Promise<void>
  readonly enregistrerDefinition: (definition: RegisterTaskDefinitionCommandInput) => Promise<string>
  /** Groupes cibles et règles de l'écouteur (hôte, chemins, en-tête d'origine) ; retourne brique → ARN du groupe cible. */
  readonly assurerEntree: (code: string, routes: readonly RouteVoulue[], entete?: { readonly nom: string; readonly valeur: string }) => Promise<ReadonlyMap<NomBriqueEcs, string>>
  readonly supprimerEntree: (code: string) => Promise<void>
  readonly assurerService: (code: string, service: ServiceVoulu) => Promise<void>
  readonly mettreAEchelle: (code: string, nombre: 0 | 1) => Promise<void>
  /** Supprime les services et attend l'arrêt des tâches (les groupes de sécurité ne se suppriment qu'ensuite). */
  readonly supprimerServices: (code: string) => Promise<void>
  /** `undefined` : AWS injoignable. */
  readonly etatServices: (code: string) => Promise<ReadonlyMap<NomBriqueEcs, EtatService> | undefined>
}

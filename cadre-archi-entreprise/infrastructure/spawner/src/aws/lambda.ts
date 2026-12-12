/**
 * Hub et spawner en AWS Lambda (mode Terraform « lambda-ecs ») : mêmes images Docker que sur la VM, servies par le
 * Lambda Web Adapter. Deux aides seulement, sans effet hors Lambda :
 * - `chargerSecretsAws` : au démarrage, lit le secret JSON nommé par `CADRE_SECRETS_ARN` (Secrets Manager) et pose
 *   chaque clé absente de l'environnement. Aucune valeur n'est écrite dans un journal.
 * - `reveillerSpawner` : appel asynchrone (InvocationType « Event ») de la fonction du spawner, nommée par
 *   `CADRE_HUB_SPAWNER_LAMBDA`, juste après le dépôt d'une demande. Un échec n'empêche rien : le planificateur
 *   EventBridge relance le spawner toutes les 5 minutes.
 * Le SDK est chargé à la demande : la VM et Kubernetes ne le chargent jamais.
 */

const MOTIF_CLE = /^[A-Z][A-Z0-9_]{0,127}$/

export class ErreurSecretsAws extends Error {}

export const chargerSecretsAws = async (env: NodeJS.ProcessEnv = process.env): Promise<number> => {
  const arn = env['CADRE_SECRETS_ARN']
  if (arn === undefined || arn.trim() === '') return 0
  const { SecretsManagerClient, GetSecretValueCommand } = await import('@aws-sdk/client-secrets-manager')
  const client = new SecretsManagerClient({})
  let texte: string | undefined
  try {
    texte = (await client.send(new GetSecretValueCommand({ SecretId: arn.trim() }))).SecretString
  } catch (e) {
    throw new ErreurSecretsAws(`Secret de démarrage illisible (${e instanceof Error ? e.name : 'erreur'})`)
  }
  let valeurs: unknown
  try {
    valeurs = JSON.parse(texte ?? '')
  } catch {
    throw new ErreurSecretsAws('Secret de démarrage : objet JSON attendu')
  }
  if (typeof valeurs !== 'object' || valeurs === null || Array.isArray(valeurs)) throw new ErreurSecretsAws('Secret de démarrage : objet JSON attendu')
  let poses = 0
  for (const [cle, valeur] of Object.entries(valeurs)) {
    if (!MOTIF_CLE.test(cle) || typeof valeur !== 'string') throw new ErreurSecretsAws(`Secret de démarrage : clé ou valeur invalide (${MOTIF_CLE.test(cle) ? cle : 'clé'})`)
    if (env[cle] === undefined || env[cle] === '') {
      env[cle] = valeur
      poses += 1
    }
  }
  return poses
}

export const reveillerSpawner = async (fonction: string): Promise<void> => {
  const { LambdaClient, InvokeCommand } = await import('@aws-sdk/client-lambda')
  await new LambdaClient({}).send(new InvokeCommand({ FunctionName: fonction, InvocationType: 'Event', Payload: new TextEncoder().encode('{"source":"cadre-hub"}') }))
}

/**
 * Façade sur le spawner : le hub réutilise le schéma du descripteur, les règles de domaines, le registre, les secrets,
 * l'exécuteur et les formats d'échange (demandes, état) par chemin relatif. UNE source de vérité : rien n'est recopié.
 */
export {
  domainesDejaPris,
  domainesOperateur,
  ErreurDescripteur,
  lireDescripteur,
  MOTIF_CODE_CLIENT,
  normaliserDomaine,
  schemaDescripteur,
  type Descripteur,
} from '../../spawner/src/descripteur.ts'
export { estDomainePublic } from '../../spawner/src/domaines-publics.ts'
export {
  ACTIONS_DEMANDE,
  BRIQUES,
  nomFichierDemande,
  schemaDemande,
  schemaEtat,
  type ActionDemande,
  type Demande,
  type Etat,
  type EtatBrique,
  type NomBrique,
} from '../../spawner/src/echanges.ts'
export { chargerSecretsAws, ErreurSecretsAws, reveillerSpawner } from '../../spawner/src/aws/lambda.ts'
export { executeurReel, type Executeur, type OptionsCommande } from '../../spawner/src/executeur.ts'
export {
  creerDossier,
  dossierClient,
  dossierSauvegardes,
  ecrireFichier,
  existe,
  FICHIERS,
  lireAutresDescripteurs,
  lireDescripteurClient,
  listerCodes,
  supprimerDossier,
  verifierCode,
} from '../../spawner/src/registre.ts'
export { chiffrerSecrets, SECRETS_GENERES, secretsManquants, secretsRequis, type NomSecret, type Secrets } from '../../spawner/src/secrets.ts'

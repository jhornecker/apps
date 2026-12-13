import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse, stringify } from 'yaml'
import type { Descripteur } from './descripteur.ts'
import type { Executeur } from './executeur.ts'

/**
 * Secrets d'un client (LLD § 1 et § 4, décision Q2) : générés par le spawner ou fournis par le client, stockés chiffrés
 * par SOPS (clé age de la VM) dans `secrets.enc.yaml`, rendus dans le `.env` (0600). Aucune valeur n'entre jamais dans un
 * message d'erreur ni dans un journal : seuls les NOMS sont cités.
 */

export const SECRETS_GENERES = ['CADRE_SESSION_CLE', 'CADRE_HUB_JETON'] as const
export const SECRETS_FOURNIS = [
  'CADRE_OIDC_CLIENT_SECRET',
  'CADRE_ASSISTANT_CLE',
  'CADRE_GRAPH_CLIENT_SECRET',
  'CADRE_TEAMS_CLIENT_SECRET',
  'CADRE_SMTP_MOT_DE_PASSE',
  'CADRE_PLAUD_MCP_JETON',
] as const

export type NomSecretGenere = (typeof SECRETS_GENERES)[number]
export type NomSecretFourni = (typeof SECRETS_FOURNIS)[number]
export type NomSecret = NomSecretGenere | NomSecretFourni
export const NOMS_SECRETS: readonly NomSecret[] = [...SECRETS_GENERES, ...SECRETS_FOURNIS]

export type Secrets = Readonly<Partial<Record<NomSecret, string>>>

export class ErreurSecrets extends Error {}

const estNomSecret = (nom: string): nom is NomSecret => (NOMS_SECRETS as readonly string[]).includes(nom)

/** Générateur d'aléa injectable (tests déterministes). */
export type Aleatoire = (octets: number) => Buffer

/** CADRE_SESSION_CLE : 48 octets aléatoires, base64url (64 caractères). */
export const genererCleSession = (aleatoire: Aleatoire = randomBytes): string => aleatoire(48).toString('base64url')

/** CADRE_HUB_JETON : 32 octets aléatoires (UX-E15-F06), base64url. Le hub n'en garde que l'empreinte SHA-256. */
export const genererJetonHub = (aleatoire: Aleatoire = randomBytes): string => aleatoire(32).toString('base64url')

/** Empreinte SHA-256 (hexadécimal) du jeton, seule trace que le hub en conserve (`clients/<code>/jeton-hub.sha256`). */
export const empreinteJeton = (jeton: string): string => createHash('sha256').update(jeton, 'utf8').digest('hex')

/** Ajoute les secrets générés manquants. Ne remplace jamais un secret existant (la rotation fait perdre les sessions). */
export const completerSecretsGeneres = (secrets: Secrets, aleatoire: Aleatoire = randomBytes): { readonly secrets: Secrets; readonly generes: readonly NomSecretGenere[] } => {
  const sortie: Partial<Record<NomSecret, string>> = { ...secrets }
  const generes: NomSecretGenere[] = []
  if (sortie.CADRE_SESSION_CLE === undefined || sortie.CADRE_SESSION_CLE === '') {
    sortie.CADRE_SESSION_CLE = genererCleSession(aleatoire)
    generes.push('CADRE_SESSION_CLE')
  }
  if (sortie.CADRE_HUB_JETON === undefined || sortie.CADRE_HUB_JETON === '') {
    sortie.CADRE_HUB_JETON = genererJetonHub(aleatoire)
    generes.push('CADRE_HUB_JETON')
  }
  return { secrets: sortie, generes }
}

/** Secrets indispensables selon l'offre du client (noms seulement). */
export const secretsRequis = (d: Descripteur): readonly NomSecret[] => {
  const requis: NomSecret[] = ['CADRE_SESSION_CLE', 'CADRE_OIDC_CLIENT_SECRET']
  const { assistant, notifications: n, transcriptions: t } = d.offre
  if (assistant.fournisseur !== 'aucun') requis.push('CADRE_ASSISTANT_CLE')
  if (n.mode === 'graph') requis.push('CADRE_GRAPH_CLIENT_SECRET')
  if (n.mode === 'smtp' && n.smtp_utilisateur !== undefined) requis.push('CADRE_SMTP_MOT_DE_PASSE')
  if (t.teams_tenant !== undefined) requis.push('CADRE_TEAMS_CLIENT_SECRET')
  if (t.plaud_url !== undefined) requis.push('CADRE_PLAUD_MCP_JETON')
  return requis
}

/** Noms des secrets requis mais absents ou vides. */
export const secretsManquants = (d: Descripteur, secrets: Secrets): readonly NomSecret[] =>
  secretsRequis(d).filter((nom) => (secrets[nom] ?? '') === '')

/** Valide le contenu déchiffré : une table nom → texte, noms connus, valeurs sans retour à la ligne. Citer les noms, jamais les valeurs. */
export const validerSecrets = (brut: unknown): Secrets => {
  if (brut === null || brut === undefined) return {}
  if (typeof brut !== 'object' || Array.isArray(brut)) throw new ErreurSecrets('Fichier de secrets invalide : une table nom → valeur est attendue')
  const sortie: Partial<Record<NomSecret, string>> = {}
  const inconnus: string[] = []
  const invalides: string[] = []
  for (const [nom, valeur] of Object.entries(brut)) {
    if (!estNomSecret(nom)) {
      inconnus.push(nom)
      continue
    }
    if (valeur === null || valeur === undefined || valeur === '') continue
    if (typeof valeur !== 'string' || /[\r\n\0]/.test(valeur)) {
      invalides.push(nom)
      continue
    }
    sortie[nom] = valeur
  }
  if (inconnus.length > 0) throw new ErreurSecrets(`Secrets inconnus : ${inconnus.join(', ')}`)
  if (invalides.length > 0) throw new ErreurSecrets(`Valeur invalide (texte d'une seule ligne attendu) pour : ${invalides.join(', ')}`)
  return sortie
}

/** Lit un fichier chiffré SOPS via `sops -d`. La sortie du binaire (en clair) n'est jamais recopiée dans une erreur. */
export const lireSecretsChiffres = async (chemin: string, executeur: Executeur): Promise<Secrets> => {
  const r = await executeur('sops', ['-d', '--output-type', 'yaml', chemin])
  if (r.code !== 0) throw new ErreurSecrets(`Déchiffrement SOPS impossible pour ${chemin} (code ${String(r.code)}) : vérifier la clé age (SOPS_AGE_KEY_FILE) et le fichier`)
  let brut: unknown
  try {
    brut = parse(r.sortie)
  } catch {
    throw new ErreurSecrets(`Fichier de secrets illisible après déchiffrement : ${chemin}`)
  }
  return validerSecrets(brut)
}

/**
 * Chiffre des secrets avec `sops -e`. Le clair passe par un fichier temporaire (dossier 0700, fichier 0600, effacé aussitôt
 * après), jamais en argument : `/dev/stdin` n'est pas ouvrable partout (AWS Lambda : « no such device or address »).
 * Les destinataires age viennent de `.sops.yaml` (par `--filename-override`) ou de SOPS_AGE_RECIPIENTS.
 */
export const chiffrerSecrets = async (secrets: Secrets, cheminSortie: string, executeur: Executeur, cwd?: string): Promise<string> => {
  const clair = stringify(secrets)
  const dossier = await mkdtemp(join(tmpdir(), 'cadre-sops-'))
  try {
    const fichier = join(dossier, 'clair.yaml')
    await writeFile(fichier, clair, { mode: 0o600 })
    const r = await executeur('sops', ['-e', '--input-type', 'yaml', '--output-type', 'yaml', '--filename-override', cheminSortie, fichier], {
      ...(cwd !== undefined ? { cwd } : {}),
    })
    if (r.code !== 0 || r.sortie.trim() === '') {
      throw new ErreurSecrets(`Chiffrement SOPS impossible pour ${cheminSortie} (code ${String(r.code)}) : vérifier .sops.yaml ou SOPS_AGE_RECIPIENTS${r.erreur.trim() === '' ? '' : ` — ${r.erreur.trim().replace(/\s+/g, ' ').slice(0, 300)}`}`)
    }
    return r.sortie
  } finally {
    await rm(dossier, { recursive: true, force: true })
  }
}

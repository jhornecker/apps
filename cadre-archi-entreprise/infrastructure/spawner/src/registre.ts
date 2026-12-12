import { chmod, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { lireDescripteur, MOTIF_CODE_CLIENT, type Descripteur } from './descripteur.ts'

/**
 * Registre des clients sur la VM (LLD § 4). Arborescence :
 *   <racine>/clients/<code>/{client.yaml, secrets.enc.yaml, compose.yml, .env (0600), gabarits/}
 *   <racine>/proxy/compose.yml        <racine>/jeux/<nom>/        <racine>/sauvegardes/<code>/
 * Le code client, validé par son motif, est le seul fragment de chemin issu d'une saisie.
 */

export class ErreurSpawner extends Error {}

export const verifierCode = (code: string): string => {
  if (!MOTIF_CODE_CLIENT.test(code)) throw new ErreurSpawner('Code client invalide : 2 à 30 caractères parmi a-z, 0-9 et -')
  return code
}

export const racineAbsolue = (racine: string): string => resolve(racine)

export const dossierClients = (racine: string): string => join(racine, 'clients')
export const dossierClient = (racine: string, code: string): string => join(dossierClients(racine), verifierCode(code))
export const dossierSauvegardes = (racine: string, code: string): string => join(racine, 'sauvegardes', verifierCode(code))
export const dossierProxy = (racine: string): string => join(racine, 'proxy')

export const FICHIERS = { descripteur: 'client.yaml', secrets: 'secrets.enc.yaml', compose: 'compose.yml', env: '.env', values: 'values.yaml', ecs: 'ecs.json', jetonHub: 'jeton-hub.sha256', etat: 'etat.json' } as const

export const existe = async (chemin: string): Promise<boolean> => {
  try {
    await readFile(chemin)
    return true
  } catch {
    return false
  }
}

/** Écriture atomique (fichier temporaire puis renommage) avec droits explicites, indépendants du umask. */
export const ecrireFichier = async (chemin: string, contenu: string | Uint8Array, mode: number): Promise<void> => {
  const temporaire = `${chemin}.tmp-${String(process.pid)}`
  await writeFile(temporaire, contenu, { mode })
  await chmod(temporaire, mode)
  await rename(temporaire, chemin)
}

export const creerDossier = async (chemin: string, mode = 0o700): Promise<void> => {
  await mkdir(chemin, { recursive: true, mode })
}

export const supprimerFichier = async (chemin: string): Promise<void> => {
  await rm(chemin, { force: true })
}

export const supprimerDossier = async (chemin: string): Promise<void> => {
  await rm(chemin, { recursive: true, force: true })
}

/** Codes présents dans le registre (dossiers dont le nom est un code valide). */
export const listerCodes = async (racine: string): Promise<readonly string[]> => {
  try {
    const entrees = await readdir(dossierClients(racine), { withFileTypes: true })
    return entrees.filter((e) => e.isDirectory() && MOTIF_CODE_CLIENT.test(e.name)).map((e) => e.name).sort()
  } catch {
    return []
  }
}

export const lireDescripteurClient = async (racine: string, code: string): Promise<Descripteur> => {
  const chemin = join(dossierClient(racine, code), FICHIERS.descripteur)
  let texte: string
  try {
    texte = await readFile(chemin, 'utf8')
  } catch {
    throw new ErreurSpawner(`Client inconnu : ${code}`)
  }
  const d = lireDescripteur(texte)
  if (d.code !== code) throw new ErreurSpawner(`Le code du descripteur (${d.code}) ne correspond pas au dossier (${code})`)
  return d
}

/** Descripteurs des autres clients (pour le contrôle d'unicité des domaines). Les fichiers illisibles sont signalés, pas ignorés en silence. */
export const lireAutresDescripteurs = async (racine: string, codeExclu: string, avertir: (message: string) => void): Promise<readonly Descripteur[]> => {
  const sortie: Descripteur[] = []
  for (const code of await listerCodes(racine)) {
    if (code === codeExclu) continue
    try {
      sortie.push(await lireDescripteurClient(racine, code))
    } catch {
      avertir(`Avertissement : descripteur du client ${code} illisible, ses domaines ne sont pas contrôlés`)
    }
  }
  return sortie
}

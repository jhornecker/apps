import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { parseDocument, stringify } from 'yaml'
import { z } from 'zod'
import {
  creerDossier,
  dossierClient,
  dossierSauvegardes,
  ecrireFichier,
  existe,
  FICHIERS,
  lireDescripteurClient,
  listerCodes,
  nomFichierDemande,
  schemaEtat,
  supprimerDossier,
  verifierCode,
  type Demande,
  type Descripteur,
  type Etat,
} from './spawner.ts'

/**
 * Le hub et le registre : il ÉCRIT l'état voulu (`client.yaml`, secrets chiffrés, demandes) et LIT l'état remonté
 * (`etat.json`). Il n'appelle ni Docker ni le cluster.
 */

export type VueClient = {
  readonly code: string
  /** Absent si la fiche est illisible. */
  readonly d: Descripteur | undefined
  readonly etat: Etat | undefined
}

export const lireEtat = async (racine: string, code: string): Promise<Etat | undefined> => {
  try {
    const r = schemaEtat.safeParse(JSON.parse(await readFile(join(dossierClient(racine, code), FICHIERS.etat), 'utf8')))
    return r.success ? r.data : undefined
  } catch {
    return undefined
  }
}

export const lireClient = async (racine: string, code: string): Promise<VueClient | undefined> => {
  try {
    verifierCode(code)
  } catch {
    return undefined
  }
  if (!(await existe(join(dossierClient(racine, code), FICHIERS.descripteur)))) return undefined
  let d: Descripteur | undefined
  try {
    d = await lireDescripteurClient(racine, code)
  } catch {
    d = undefined
  }
  return { code, d, etat: await lireEtat(racine, code) }
}

export const listerClients = async (racine: string): Promise<readonly VueClient[]> => {
  const sortie: VueClient[] = []
  for (const code of await listerCodes(racine)) {
    const c = await lireClient(racine, code)
    if (c !== undefined) sortie.push(c)
  }
  return sortie
}

/** Écrit `clients/<code>/client.yaml` (0640) : la fiche voulue, sans aucun secret. */
export const ecrireFiche = async (racine: string, code: string, fiche: Record<string, unknown>): Promise<void> => {
  const dossier = dossierClient(racine, code)
  await creerDossier(dossier, 0o750)
  const entete = `# Fiche du client ${code} : écrite par le hub (état voulu). Aucun secret : ils sont dans secrets.enc.yaml (chiffré SOPS).\n`
  await ecrireFichier(join(dossier, FICHIERS.descripteur), entete + stringify(fiche, { lineWidth: 0 }), 0o640)
}

export const ecrireSecretsChiffres = async (racine: string, code: string, chiffre: string): Promise<void> => {
  await ecrireFichier(join(dossierClient(racine, code), FICHIERS.secrets), chiffre, 0o600)
}

export const retirerFiche = async (racine: string, code: string): Promise<void> => {
  await supprimerDossier(dossierClient(racine, code))
}

/** Remplace `domaines_autorises` dans client.yaml en conservant le reste du fichier (commentaires compris). */
export const ecrireDomaines = async (racine: string, code: string, domaines: readonly string[]): Promise<void> => {
  const chemin = join(dossierClient(racine, code), FICHIERS.descripteur)
  const doc = parseDocument(await readFile(chemin, 'utf8'))
  doc.set('domaines_autorises', [...domaines])
  await ecrireFichier(chemin, String(doc), 0o640)
}

/** Dépose une demande pour le spawner (écriture atomique : le spawner ne lit jamais un fichier à moitié écrit). */
export const deposerDemande = async (racine: string, d: Demande, maintenant: Date): Promise<string> => {
  const dossier = join(racine, 'demandes')
  await creerDossier(dossier, 0o770)
  const nom = nomFichierDemande(d, maintenant)
  await ecrireFichier(join(dossier, nom), `${JSON.stringify(d, null, 2)}\n`, 0o640)
  return nom
}

/** Empreinte SHA-256 (hex) du jeton du client, posée par le spawner ; `undefined` si le client n'en a pas encore. */
export const lireEmpreinteJeton = async (racine: string, code: string): Promise<string | undefined> => {
  try {
    const t = (await readFile(join(dossierClient(racine, code), FICHIERS.jetonHub), 'utf8')).trim()
    return /^[0-9a-f]{64}$/.test(t) ? t : undefined
  } catch {
    return undefined
  }
}

export type Sauvegarde = { readonly fichier: string; readonly octets: number; readonly quand: Date | undefined }

export const listerSauvegardes = async (racine: string, code: string): Promise<readonly Sauvegarde[]> => {
  const dossier = dossierSauvegardes(racine, code)
  let noms: string[]
  try {
    noms = await readdir(dossier)
  } catch {
    return []
  }
  const motif = /^referentiel-[a-z0-9-]+-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z\.tar\.gz$/
  const sortie: Sauvegarde[] = []
  for (const fichier of noms.sort().reverse()) {
    const m = motif.exec(fichier)
    if (m === null) continue
    const t = await stat(join(dossier, fichier)).catch(() => undefined)
    sortie.push({ fichier, octets: t?.size ?? 0, quand: new Date(`${m[1] ?? ''}-${m[2] ?? ''}-${m[3] ?? ''}T${m[4] ?? ''}:${m[5] ?? ''}:${m[6] ?? ''}Z`) })
  }
  return sortie
}

/** `clients/<code>/appli-entra.json` : ce que le hub sait de l'application Entra qu'il a créée. JAMAIS de secret. */
export const FICHIER_APPLI_ENTRA = 'appli-entra.json'

export const schemaAppliEntra = z.strictObject({
  appId: z.string().regex(/^[A-Za-z0-9._-]{1,100}$/),
  objectId: z.string().regex(/^[A-Za-z0-9._-]{1,100}$/),
  nom: z.string().max(400),
  creeeLe: z.iso.datetime(),
  secretExpire: z.iso.datetime(),
  premierArchitecte: z.string().max(254),
  creeeParHub: z.boolean(),
  /** Consentement administrateur déclaré donné par l'opérateur (le hub ne peut pas le lire dans Entra). */
  consentementLe: z.iso.datetime().optional(),
})
export type AppliEntra = z.output<typeof schemaAppliEntra>

export const ecrireAppliEntra = async (racine: string, code: string, a: AppliEntra): Promise<void> => {
  const dossier = dossierClient(racine, code)
  await creerDossier(dossier, 0o750)
  await ecrireFichier(join(dossier, FICHIER_APPLI_ENTRA), `${JSON.stringify(schemaAppliEntra.parse(a), null, 2)}\n`, 0o640)
}

export const lireAppliEntra = async (racine: string, code: string): Promise<AppliEntra | undefined> => {
  try {
    verifierCode(code)
    const r = schemaAppliEntra.safeParse(JSON.parse(await readFile(join(dossierClient(racine, code), FICHIER_APPLI_ENTRA), 'utf8')))
    return r.success ? r.data : undefined
  } catch {
    return undefined
  }
}

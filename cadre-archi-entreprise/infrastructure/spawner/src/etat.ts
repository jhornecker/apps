import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Descripteur } from './descripteur.ts'
import { BRIQUES, schemaEtat, type Etat, type EtatBrique, type EtatBriqueValeur, type NomBrique } from './echanges.ts'
import type { Contexte } from './commandes.ts'
import { dossierSauvegardes, ecrireFichier, FICHIERS, dossierClient, lireDescripteurClient } from './registre.ts'

/**
 * État remonté au hub (`clients/<code>/etat.json`) : état global, santé de chaque brique, version, dernière sauvegarde,
 * dernière erreur (sans secret). Écrit par le spawner (`etat --ecrire`, `veiller`), lu par le hub.
 */

export type Pilote = 'compose' | 'kubernetes' | 'ecs'

/** Valeur d'une brique, avec sa cause lisible quand elle ne répond pas. */
export type BriqueObservee = EtatBriqueValeur | { readonly valeur: EtatBriqueValeur; readonly detail?: string }

const valeurDe = (b: BriqueObservee | undefined): EtatBriqueValeur | undefined => (b === undefined ? undefined : typeof b === 'string' ? b : b.valeur)
const detailDe = (b: BriqueObservee | undefined): string | undefined => (b === undefined || typeof b === 'string' ? undefined : b.detail)

/** Ce que chaque pilote sait dire d'un client : brique par brique (absent : hébergement injoignable). */
export type Pilotage = {
  readonly briques: (ctx: Contexte, d: Descripteur) => Promise<ReadonlyMap<NomBrique, BriqueObservee> | undefined>
  readonly appliquee: (ctx: Contexte, code: string) => Promise<boolean>
}

export const lireEtat = async (racine: string, code: string): Promise<Etat | undefined> => {
  try {
    const r = schemaEtat.safeParse(JSON.parse(await readFile(join(dossierClient(racine, code), FICHIERS.etat), 'utf8')))
    return r.success ? r.data : undefined
  } catch {
    return undefined
  }
}

/** Sauvegarde la plus récente : `referentiel-<code>-<horodatage>.tar.gz` (le nom trie dans l'ordre chronologique). */
export const derniereSauvegarde = async (racine: string, code: string): Promise<Etat['derniere_sauvegarde']> => {
  let noms: string[]
  try {
    noms = await readdir(dossierSauvegardes(racine, code))
  } catch {
    return undefined
  }
  const motif = new RegExp(`^referentiel-${code}-(\\d{4})(\\d{2})(\\d{2})T(\\d{2})(\\d{2})(\\d{2})Z\\.tar\\.gz$`)
  const dernier = noms.filter((n) => motif.test(n)).sort().at(-1)
  const m = dernier === undefined ? null : motif.exec(dernier)
  if (dernier === undefined || m === null) return undefined
  return { quand: `${m[1] ?? ''}-${m[2] ?? ''}-${m[3] ?? ''}T${m[4] ?? ''}:${m[5] ?? ''}:${m[6] ?? ''}.000Z`, fichier: dernier }
}

export type EntreesEtat = {
  readonly d: Descripteur
  readonly pilote: Pilote
  readonly appliquee: boolean
  readonly briques: ReadonlyMap<NomBrique, BriqueObservee> | undefined
  readonly precedent: Etat | undefined
  readonly sauvegarde: Etat['derniere_sauvegarde']
  readonly maintenant: Date
  /** Message d'une demande en échec (sans secret) ; `null` : une demande réussie efface l'erreur ; `undefined` : on garde l'ancienne. */
  readonly erreur: string | null | undefined
}

/** Fonction pure : assemble l'état remonté. */
export const construireEtat = (e: EntreesEtat): Etat => {
  const quand = e.maintenant.toISOString()
  const briques: EtatBrique[] = []
  if (e.appliquee) {
    for (const nom of BRIQUES) {
      const valeur: EtatBriqueValeur = nom === 'mcp' && !e.d.offre.mcp.actif ? 'desactivee' : (valeurDe(e.briques?.get(nom)) ?? (e.briques === undefined ? 'inconnu' : e.d.etat === 'arrete' ? 'arretee' : 'ne-repond-pas'))
      const avant = e.precedent?.briques.find((b) => b.nom === nom)
      const detail = valeur === 'repond' || valeur === 'desactivee' ? undefined : detailDe(e.briques?.get(nom))
      briques.push({ nom, etat: valeur, depuis: avant?.etat === valeur && avant.depuis !== undefined ? avant.depuis : quand, controle: quand, ...(detail !== undefined ? { detail: detail.slice(0, 400) } : {}) })
    }
  }
  const erreurAvant = e.precedent?.derniere_erreur
  const derniereErreur = e.erreur === null ? undefined : e.erreur !== undefined ? { quand, message: e.erreur } : erreurAvant
  let etat: Etat['etat']
  if (!e.appliquee) etat = derniereErreur !== undefined ? 'en-erreur' : 'en-attente'
  else if (e.d.etat === 'arrete') etat = 'arrete'
  else etat = briques.some((b) => b.etat === 'ne-repond-pas' || b.etat === 'inconnu') ? 'en-erreur' : 'actif'
  return {
    version: 1,
    code: e.d.code,
    etat,
    pilote: e.pilote,
    version_installee: e.d.version,
    mis_a_jour: quand,
    briques,
    ...(e.sauvegarde !== undefined ? { derniere_sauvegarde: e.sauvegarde } : {}),
    ...(derniereErreur !== undefined ? { derniere_erreur: derniereErreur } : {}),
    ...(e.precedent?.disque_referentiel_octets !== undefined ? { disque_referentiel_octets: e.precedent.disque_referentiel_octets } : {}),
  }
}

/** Interroge l'hébergement et réécrit `etat.json` (0644, atomique). Retourne l'état écrit. */
export const rafraichirEtat = async (ctx: Contexte, code: string, pilotage: Pilotage, pilote: Pilote, erreur?: string | null): Promise<Etat> => {
  const d = await lireDescripteurClient(ctx.racine, code)
  const appliquee = await pilotage.appliquee(ctx, code)
  const briques = appliquee ? await pilotage.briques(ctx, d) : undefined
  const etat = construireEtat({
    d,
    pilote,
    appliquee,
    briques,
    precedent: await lireEtat(ctx.racine, code),
    sauvegarde: await derniereSauvegarde(ctx.racine, code),
    maintenant: ctx.maintenant(),
    erreur,
  })
  await ecrireFichier(join(dossierClient(ctx.racine, code), FICHIERS.etat), `${JSON.stringify(etat, null, 2)}\n`, 0o644)
  return etat
}

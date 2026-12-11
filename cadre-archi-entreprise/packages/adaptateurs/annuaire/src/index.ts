import { lireDomainesMessagerie } from '@cadre/domaine'
import { AnnuairePersonnesAucun, type AnnuairePersonnes, type Configuration } from '@cadre/application'
import { creerAnnuaireHub, MOTIF_CLIENT, MOTIF_JETON, urlHubValide, type FetchHub } from './hub.ts'

export * from './hub.ts'

/** Domaines de messagerie autorisés (`CADRE_DOMAINES_AUTORISES`) : liste normalisée ; absente ou vide, aucun filtre. Valeur invalide : le démarrage échoue. */
export const lireDomainesAutorises = async (source: Configuration): Promise<readonly string[]> => {
  const brut = await source.lire('CADRE_DOMAINES_AUTORISES')
  const liste = lireDomainesMessagerie(brut)
  if (liste === undefined) throw new Error('CADRE_DOMAINES_AUTORISES : liste de domaines séparés par des virgules attendue (par exemple acme.fr,it.acme.fr)')
  return liste
}

/**
 * Choix de l'annuaire par la configuration : `CADRE_ANNUAIRE=aucun` (défaut) ou `hub` ; `hub` exige `CADRE_HUB_URL` et `CADRE_HUB_JETON`.
 * Le code client est `CADRE_RENDU_CLIENT` (le code du descripteur, rendu par le spawner). Les messages d'erreur ne portent jamais de valeur.
 * L'adaptateur `ciam` direct (installation sans hub) n'est pas réalisé.
 */
export const creerAnnuairePersonnes = async (
  source: Configuration,
  options: { readonly fetch?: FetchHub; readonly journaliser?: (evenement: string, champs: Readonly<Record<string, string | number>>) => void } = {},
): Promise<AnnuairePersonnes> => {
  const mode = (await source.lire('CADRE_ANNUAIRE')) ?? 'aucun'
  if (mode === 'aucun') return new AnnuairePersonnesAucun()
  if (mode !== 'hub') throw new Error('CADRE_ANNUAIRE : aucun ou hub attendu')
  const url = await source.lire('CADRE_HUB_URL')
  const jeton = await source.lire('CADRE_HUB_JETON')
  if (url === undefined) throw new Error('CADRE_HUB_URL est requise avec CADRE_ANNUAIRE=hub')
  if (jeton === undefined) throw new Error('CADRE_HUB_JETON est requise avec CADRE_ANNUAIRE=hub')
  const httpDev = (await source.lire('CADRE_HUB_HTTP_DEV')) === 'oui'
  if (!urlHubValide(url, httpDev)) throw new Error('CADRE_HUB_URL : URL https attendue (http sur localhost seulement, ou host.docker.internal avec CADRE_HUB_HTTP_DEV=oui), sans identifiants')
  if (!MOTIF_JETON.test(jeton)) throw new Error('CADRE_HUB_JETON : jeton invalide')
  const client = (await source.lire('CADRE_RENDU_CLIENT')) ?? 'defaut'
  if (!MOTIF_CLIENT.test(client)) throw new Error('CADRE_RENDU_CLIENT : code client attendu')
  return creerAnnuaireHub({ url, jeton, client, domaines: await lireDomainesAutorises(source), httpDev, ...options })
}

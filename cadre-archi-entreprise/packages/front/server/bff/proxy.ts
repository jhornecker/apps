/** En-têtes relayés vers l'API : liste blanche. Cookie, Authorization, Origin et CSRF entrants ne passent jamais. */
const RELAYES = ['accept', 'accept-language', 'content-type', 'x-request-id'] as const

export const construireEntetesAmont = (entrants: (nom: string) => string | undefined, jeton: string): Headers => {
  const h = new Headers()
  for (const nom of RELAYES) {
    const v = entrants(nom)
    if (v !== undefined) h.set(nom, v)
  }
  h.set('authorization', `Bearer ${jeton}`)
  return h
}

/** Chemin amont dérivé du chemin demandé : pas de `..`, pas d'hôte, rien d'autre que le chemin et la requête. */
export const urlAmont = (apiUrl: string, chemin: string, recherche: string): URL | undefined => {
  const segments = chemin.split('/').filter((s) => s !== '')
  if (segments.some((s) => s === '.' || s === '..' || s.includes('\\') || /%2e|%2f|%5c/i.test(s))) return undefined
  const base = apiUrl.replace(/\/+$/, '')
  return new URL(`${base}/${segments.join('/')}${recherche}`)
}

export const LIMITE_CORPS = 1_048_576
/** Commandes qui portent un fichier : base64 dans du JSON. */
export const CHEMIN_DEPOT_DOCUMENT = 'commandes/joindreDocument'
/** Dossier présenté d'une décision (UX-E35, pptx en base64) : même enveloppe et même plafond que `joindreDocument` (20 Mo), cette route seulement. */
export const CHEMIN_DEPOT_DOSSIER_PRESENTE = 'commandes/deposerDossierPresente'
/** Document de gouvernance déposé en fichier (UX-E40) : même enveloppe et même plafond que `joindreDocument`. */
export const CHEMIN_DEPOT_DOCUMENT_GOUVERNANCE = 'commandes/deposerDocumentGouvernance'
export const CHEMIN_DEPOT_IMPORT = 'commandes/importerDocuments'
/** Extraction par l'assistant : jusqu'à 5 documents (base64) dans un seul corps, de taille totale plafonnée comme un classeur. */
export const CHEMIN_EXTRACTION_DOCUMENTS = 'commandes/extraireDepuisDocuments'
/** Dépôt d'une transcription (fichier de 5 Mo au plus, base64 dans du JSON) : même plafond que l'API. */
/** Fichier déposé dans le chat : même plafond qu'un classeur d'import. */
export const CHEMIN_DEPOT_CHAT = 'commandes/deposerFichierChat'
export const CHEMIN_DEPOT_TRANSCRIPTION = 'commandes/importerTranscription'
const TAILLE_MAX_TRANSCRIPTION = 5 * 1024 * 1024
/** Idéation (UX-E17) : document joint et visuel d'une idée, même enveloppe que `joindreDocument` côté API (`routes-idees.ts`, `corpsFichier`). */
export const CHEMINS_FICHIER_IDEE: ReadonlySet<string> = new Set(['commandes/joindreDocumentIdee', 'commandes/deposerIdee', 'commandes/modifierIdee'])

/**
 * Chargement d'un jeu de données (UX-E19) : zip de 48 Mio en base64 dans du JSON, même plafond que l'API (`bodyLimit` de 66 Mio). Ces deux routes seulement.
 * Le délai est celui des commandes (`delaiCommandesMs`, 300 s) : il couvre les 180 s attendus (aperçu, sauvegarde, échange, reconstruction de l'index).
 */
export const CHEMINS_JEU_DONNEES: ReadonlySet<string> = new Set(['commandes/analyserJeuDonnees', 'commandes/chargerJeuDonnees'])
export const LIMITE_CORPS_JEU_DONNEES = 66 * 1024 * 1024
/**
 * Import d'une image ou d'une diapositive pour refaire un schéma (UX-E22-F07) : pptx de 20 Mo en base64, même plafond que la route de l'API (30 Mo).
 * Le transport du front envoie la commande sur son chemin par ressource (`initiatives/{initiative}/schemas/{niveau}/rebuild-from-file`).
 */
export const CHEMIN_IMPORT_SCHEMA = 'commandes/reconstruireSchemaDepuisFichier'
const MOTIF_IMPORT_SCHEMA = /^initiatives\/[^/]+\/schemas\/[^/]+\/rebuild-from-file$/
export const LIMITE_CORPS_IMPORT_SCHEMA = 30 * 1024 * 1024
/** Même import pour le graphe de circulation d'une donnée maître (UX-E23) : même plafond, mêmes deux formes de chemin. */
export const CHEMIN_IMPORT_CIRCULATION = 'commandes/reconstruireCirculationDepuisFichier'
const MOTIF_IMPORT_CIRCULATION = /^master-data\/[^/]+\/circulation\/import$/
/** Même import pour le schéma propre à une application (UX-E22-F08) : même plafond, mêmes deux formes de chemin. */
export const CHEMIN_IMPORT_SCHEMA_APPLICATION = 'commandes/reconstruireSchemaApplicationDepuisFichier'
const MOTIF_IMPORT_SCHEMA_APPLICATION = /^applications\/[^/]+\/schemas\/[^/]+\/rebuild-from-file$/

/** Taille maximale du corps relayé : 1 Mo, sauf le dépôt d'un document (taille du fichier en base64 + enveloppe JSON, comme l'API). */
export const limiteCorps = (chemin: string, tailleMaxDocument: number, tailleMaxImport: number = tailleMaxDocument): number => {
  const normalise = chemin.split('/').filter((s) => s !== '').join('/')
  if (CHEMINS_JEU_DONNEES.has(normalise)) return LIMITE_CORPS_JEU_DONNEES
  if (normalise === CHEMIN_IMPORT_SCHEMA || MOTIF_IMPORT_SCHEMA.test(normalise) || normalise === CHEMIN_IMPORT_CIRCULATION || MOTIF_IMPORT_CIRCULATION.test(normalise)
    || normalise === CHEMIN_IMPORT_SCHEMA_APPLICATION || MOTIF_IMPORT_SCHEMA_APPLICATION.test(normalise)) return LIMITE_CORPS_IMPORT_SCHEMA
  if (normalise === CHEMIN_DEPOT_DOCUMENT || normalise === CHEMIN_DEPOT_DOSSIER_PRESENTE || normalise === CHEMIN_DEPOT_DOCUMENT_GOUVERNANCE || CHEMINS_FICHIER_IDEE.has(normalise)) return Math.ceil(tailleMaxDocument * 1.4) + 4096
  // Dépôt d'un classeur d'import : même enveloppe base64 que les pièces jointes, avec sa propre taille maximale.
  if (normalise === CHEMIN_EXTRACTION_DOCUMENTS) return Math.ceil(tailleMaxImport * 1.4) + 4096 * 5
  if (normalise === CHEMIN_DEPOT_CHAT) return Math.ceil(tailleMaxImport * 1.4) + 4096
  if (normalise === CHEMIN_DEPOT_TRANSCRIPTION) return Math.ceil(TAILLE_MAX_TRANSCRIPTION * 1.4) + 4096
  return normalise === CHEMIN_DEPOT_IMPORT ? Math.ceil(tailleMaxImport * 1.4) + 4096 : LIMITE_CORPS
}

/** `Content-Disposition` de l'API, relayé seulement s'il force le téléchargement : le navigateur n'affiche jamais une pièce jointe. */
export const enteteTelechargement = (valeur: string | null): string | undefined =>
  valeur !== null && /^attachment(;|$)/i.test(valeur) ? valeur : undefined

/**
 * Échec du `fetch` vers l'API : 504 sur délai dépassé, 502 sinon (API arrêtée, mauvais port, réseau). Le journal ne garde
 * qu'un code (`ECONNREFUSED`, `TimeoutError`…), jamais l'URL ni le message.
 */
export const erreurAmont = (e: unknown): { statut: 502 | 504; code: 'api_indisponible' | 'api_delai'; cause: string } => {
  const nom = typeof e === 'object' && e !== null ? (e as { name?: unknown }).name : undefined
  const interne = typeof e === 'object' && e !== null ? (e as { cause?: unknown }).cause : undefined
  const brut = typeof interne === 'object' && interne !== null ? (interne as { code?: unknown }).code : undefined
  let cause = 'inconnue'
  if (typeof brut === 'string' && /^[A-Z0-9_]{1,64}$/.test(brut)) cause = brut
  else if (typeof nom === 'string' && /^[A-Za-z]{1,64}$/.test(nom)) cause = nom
  return cause === 'TimeoutError' || cause === 'AbortError' ? { statut: 504, code: 'api_delai', cause } : { statut: 502, code: 'api_indisponible', cause }
}

/**
 * Chemin du chat qui répond en **flux** (Server-Sent Events) : `POST /api/chat/messages`. C'est le seul relayé sans mise en
 * mémoire tampon de la réponse ; tout le reste du BFF garde la réponse entière (contrôles de session, de CSRF et de taille inchangés).
 */
export const CHEMIN_CHAT_FLUX = 'chat/messages'

export const estFlux = (methode: string, chemin: string): boolean =>
  methode === 'POST' && chemin.split('/').filter((s) => s !== '').join('/') === CHEMIN_CHAT_FLUX

/** La réponse amont est bien un flux d'événements : seulement alors elle est relayée par morceaux, sinon c'est une réponse JSON classique (erreur). */
export const reponseEstFlux = (statut: number, type: string | null): boolean => statut === 200 && type !== null && /^text\/event-stream(;|$)/i.test(type)

/** Délais de la configuration du BFF (ms), tels que lus dans `runtimeConfig`. */
export type DelaisAmont = { readonly delaiApiMs: unknown; readonly delaiCommandesMs: unknown; readonly delaiChatMs: unknown }

/** Délai de l'appel amont : le flux du chat a le sien, une commande (toute écriture) le sien, toute autre requête le délai de l'API. */
export const delaiAmont = (delais: DelaisAmont, methode: string, chemin: string, flux: boolean): number => {
  if (flux) return Number(delais.delaiChatMs)
  // Une commande : ancien chemin `commandes/<nom>` ou chemin par ressource (PATCH, DELETE, POST d'un geste) ; seule une lecture garde le délai de l'API.
  if (methode !== 'GET' && methode !== 'HEAD') return Number(delais.delaiCommandesMs)
  return Number(delais.delaiApiMs)
}

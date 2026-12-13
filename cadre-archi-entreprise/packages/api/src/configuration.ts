import { decrireErreurConfiguration, lireParametres, type Configuration } from '@cadre/application'
import { urlSourceValide } from '@cadre/adaptateur-cycle-de-vie'
import { fuseauValide, FUSEAU_PAR_DEFAUT } from './horloge.ts'
import { lireDomainesMessagerie, EXTENSIONS, EXTENSIONS_PAR_DEFAUT, lirePaliers, PALIERS_LICENCE_PAR_DEFAUT, ROLES, type Extension, type Role } from '@cadre/domaine'

export type ConfigurationApi = {
  readonly hote: string
  readonly port: number
  readonly racineReferentiel: string
  /** Fichier de l'index SQLite (dérivé, jetable, hors du référentiel). */
  readonly fichierIndex: string
  /** Dossier de la zone de préparation de l'import (hors du référentiel). */
  readonly dossierPreparation: string
  /** Traces JSONL des appels IA (hors du référentiel). */
  readonly fichierTracesIa: string
  /** Conversations du chat assistant, par utilisateur (hors du référentiel). */
  readonly dossierConversations: string
  /** Lots d'écriture (UX-E14) : dossier hors du référentiel. */
  readonly dossierLots: string
  /** Chat : budget de contexte (jetons) et conservation des conversations (jours). */
  readonly chat: { readonly contexteJetons: number; readonly conservationJours: number }
  /** Taille maximale d'un classeur d'import, en octets. */
  readonly tailleMaxImport: number
  /** Taille maximale d'une pièce jointe, en octets. */
  readonly tailleMaxDocument: number
  /** Alertes par mail : URL publique de Cadre (liens des mails), langue des gabarits, passage du planificateur. */
  readonly notifications: { readonly lienBase: string; readonly langue: string; readonly intervalleMin: number }
  /** Service de rendu pptx (réseau interne). */
  readonly rendu: { readonly url: string; readonly delaiMs: number; readonly langue: string; readonly client: string }
  readonly oidc: { readonly emetteur: string; readonly audience: string; readonly claimGroupes: string }
  /** Identifiants de groupes de l'IdP, par rôle. */
  readonly groupes: Readonly<Record<Role, readonly string[]>>
  readonly debit: { readonly max: number; readonly fenetreMs: number }
  /** Extensions actives (RG-DEC-02) : `architecture` par défaut. Une extension inactive ne laisse aucune trace à l'écran. */
  readonly extensions: readonly Extension[]
  /** Fuseau de l'organisation (nom IANA) : il fixe le « jour » du serveur (échéances, dates d'écriture). `Europe/Paris` par défaut. */
  readonly fuseauHoraire: string
  /** Niveau minimal des journaux structurés (L5-E02) : `info` par défaut. */
  readonly niveauJournal: 'erreur' | 'avertissement' | 'info'
  /** Plafonds des paliers de licence (L6-E01), croissants. */
  readonly paliersLicence: readonly number[]
  /** Synchronisation endoflife.date (UX-E10-F05) : active par défaut ; `inactif` quand l'outil ne sort pas sur Internet. API publique, aucun secret. */
  readonly endoflife: { readonly etat: 'actif' | 'inactif'; readonly url: string; readonly delaiMs: number }
  /** Chargement d'un jeu de données (UX-E19) : actif par défaut ; `inactif` en production (les use cases répondent `chargement_refuse/indisponible`). */
  readonly chargement: { readonly etat: 'actif' | 'inactif' }
  /** Domaines de messagerie autorisés à la connexion (UX-E15-F08), normalisés ; vide = aucun filtre. Rendus par le spawner depuis le descripteur du client. */
  readonly domainesAutorises: readonly string[]
  /** Annuaire des personnes (UX-E15-F07) : `aucun` (défaut, écran Utilisateurs masqué) ou `hub` (exige `CADRE_HUB_URL` et `CADRE_HUB_JETON`, lus par l'adaptateur). Nom d'affichage du client, facultatif. */
  readonly annuaire: { readonly mode: 'aucun' | 'hub'; readonly nomClient: string | undefined }
}

/** Erreur de démarrage : message lisible, aucune valeur de paramètre. */
export class ErreurDemarrage extends Error {}

const entierEntre = (min: number, max: number) => (v: string) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min && n <= max ? undefined : `entier entre ${String(min)} et ${String(max)} attendu`
}

/** `http://host.docker.internal[:port]` : le hub d'un poste de développement vu depuis un conteneur (voir CADRE_HUB_HTTP_DEV). */
const estHubDevDocker = (v: string): boolean => {
  try {
    const u = new URL(v)
    return u.protocol === 'http:' && u.hostname === 'host.docker.internal' && u.username === '' && u.password === ''
  } catch {
    return false
  }
}

const urlSure = (v: string): string | undefined => {
  try {
    const u = new URL(v)
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
    return u.protocol === 'https:' || (local && u.protocol === 'http:') ? undefined : 'URL https attendue'
  } catch {
    return 'URL attendue'
  }
}

const liste = (v: string | undefined): readonly string[] =>
  (v ?? '').split(',').map((g) => g.trim()).filter((g) => g !== '')

/** Lit la configuration via le port ; refuse le démarrage (exception) si un paramètre manque ou est invalide. */
export const lireConfiguration = async (source: Configuration): Promise<ConfigurationApi> => {
  const r = await lireParametres(source, [
    { nom: 'CADRE_API_HOTE', defaut: '127.0.0.1' },
    { nom: 'CADRE_API_PORT', defaut: '4000', valider: entierEntre(1, 65535) },
    { nom: 'CADRE_REFERENTIEL', defaut: './referentiel-local' },
    { nom: 'CADRE_INDEX', defaut: './index-local/index.db' },
    { nom: 'CADRE_PREPARATION', defaut: './preparation-local' },
    { nom: 'CADRE_TRACES_IA', defaut: './traces-local/ia.jsonl' },
    { nom: 'CADRE_CONVERSATIONS', defaut: './conversations-local' },
    { nom: 'CADRE_LOTS', defaut: './lots-local' },
    { nom: 'CADRE_CHAT_CONTEXTE_JETONS', defaut: '24000', valider: entierEntre(2000, 200000) },
    { nom: 'CADRE_CHAT_CONSERVATION_JOURS', defaut: '30', valider: entierEntre(1, 3650) },
    { nom: 'CADRE_IMPORT_TAILLE_MAX', defaut: String(10 * 1024 * 1024), valider: entierEntre(1, 50 * 1024 * 1024) },
    { nom: 'CADRE_DOCUMENTS_TAILLE_MAX', defaut: String(20 * 1024 * 1024), valider: entierEntre(1, 200 * 1024 * 1024) },
    { nom: 'CADRE_URL_PUBLIQUE', defaut: 'http://localhost:3000', valider: urlSure },
    { nom: 'CADRE_NOTIFICATIONS_LANGUE', defaut: 'fr', valider: (v: string) => (/^[a-z]{2}$/.test(v) ? undefined : 'code de langue attendu') },
    // 0 : pas de planificateur (l'envoi reste possible à la demande)
    { nom: 'CADRE_NOTIFICATIONS_INTERVALLE_MIN', defaut: '60', valider: entierEntre(0, 1440) },
    // Réseau interne : http est permis, mais jamais d'identifiants dans l'URL.
    {
      nom: 'CADRE_RENDU_URL',
      defaut: 'http://127.0.0.1:8000',
      valider: (v: string) => {
        try {
          const u = new URL(v)
          return (u.protocol === 'http:' || u.protocol === 'https:') && u.username === '' && u.password === '' ? undefined : 'URL http(s) sans identifiants attendue'
        } catch {
          return 'URL attendue'
        }
      },
    },
    { nom: 'CADRE_RENDU_DELAI_MS', defaut: '30000', valider: entierEntre(1000, 300000) },
    { nom: 'CADRE_RENDU_LANGUE', defaut: 'fr', valider: (v: string) => (/^[a-z0-9_-]{1,32}$/.test(v) ? undefined : 'code attendu') },
    { nom: 'CADRE_RENDU_CLIENT', defaut: 'defaut', valider: (v: string) => (/^[a-z0-9_-]{1,32}$/.test(v) ? undefined : 'code attendu') },
    { nom: 'CADRE_OIDC_ISSUER', obligatoire: true, valider: urlSure },
    { nom: 'CADRE_OIDC_AUDIENCE', obligatoire: true },
    { nom: 'CADRE_OIDC_CLAIM_GROUPES', defaut: 'groups' },
    ...ROLES.map((role) => ({ nom: `CADRE_GROUPES_${role.toUpperCase()}` })),
    {
      nom: 'CADRE_EXTENSIONS',
      defaut: EXTENSIONS_PAR_DEFAUT.join(','),
      valider: (v: string) => (liste(v).every((e) => e === 'aucune' || (EXTENSIONS as readonly string[]).includes(e)) ? undefined : `extensions connues : ${EXTENSIONS.join(', ')} ; aucune : le cœur seul`),
    },
    { nom: 'CADRE_FUSEAU_HORAIRE', defaut: FUSEAU_PAR_DEFAUT, valider: (v: string) => (fuseauValide(v) ? undefined : 'fuseau IANA attendu (ex. Europe/Paris)') },
    { nom: 'CADRE_JOURNAL_NIVEAU', defaut: 'info', valider: (v: string) => (['erreur', 'avertissement', 'info'].includes(v) ? undefined : 'erreur, avertissement ou info attendu') },
    // Licence (L6-E01) : plafonds des paliers, croissants (la spec ne donne pas les bornes)
    { nom: 'CADRE_LICENCE_PALIERS', defaut: PALIERS_LICENCE_PAR_DEFAUT.join(','), valider: (v: string) => (lirePaliers(v).ok ? undefined : 'plafonds entiers strictement croissants (1 à 100 000, 10 au plus), séparés par des virgules') },
    { nom: 'CADRE_DEBIT_MAX', defaut: '300', valider: entierEntre(1, 100000) },
    { nom: 'CADRE_DEBIT_FENETRE_S', defaut: '60', valider: entierEntre(1, 3600) },
    // endoflife.date (UX-E10-F05) : https, ou http sur localhost pour un miroir de test ; jamais d'identifiants dans l'URL.
    { nom: 'CADRE_ENDOFLIFE', defaut: 'actif', valider: (v: string) => (v === 'actif' || v === 'inactif' ? undefined : 'actif ou inactif attendu') },
    { nom: 'CADRE_ENDOFLIFE_URL', defaut: 'https://endoflife.date', valider: (v: string) => (urlSourceValide(v) ? undefined : 'URL https (ou http sur localhost) sans identifiants attendue') },
    { nom: 'CADRE_ENDOFLIFE_DELAI_MS', defaut: '10000', valider: entierEntre(1000, 60000) },
    // UX-E19 : chargement d'un jeu de données (remplacement complet du référentiel) ; `inactif` pour la production.
    { nom: 'CADRE_CHARGEMENT', defaut: 'actif', valider: (v: string) => (v === 'actif' || v === 'inactif' ? undefined : 'actif ou inactif attendu') },
    // UX-E15-F08 : filtre des adresses à la connexion (absente ou vide : aucun filtre).
    { nom: 'CADRE_DOMAINES_AUTORISES', valider: (v: string) => (lireDomainesMessagerie(v) === undefined ? 'domaines de messagerie séparés par des virgules attendus (par exemple acme.fr,it.acme.fr)' : undefined) },
    // UX-E15-F07 : annuaire des personnes. `hub` : l'URL (https hors localhost) et le jeton propre au client sont rendus par le spawner.
    { nom: 'CADRE_ANNUAIRE', defaut: 'aucun', valider: (v: string) => (v === 'aucun' || v === 'hub' ? undefined : 'aucun ou hub attendu') },
    { nom: 'CADRE_HUB_URL', valider: (v: string) => (urlSure(v) === undefined || estHubDevDocker(v) ? undefined : 'URL https attendue') },
    // Essai sur un poste (hub sur le poste, stack dans Docker Desktop) : admet http://host.docker.internal pour CADRE_HUB_URL. Jamais en production.
    { nom: 'CADRE_HUB_HTTP_DEV', defaut: 'non', valider: (v: string) => (v === 'oui' || v === 'non' ? undefined : 'oui ou non attendu') },
    { nom: 'CADRE_HUB_JETON' },
    { nom: 'CADRE_CLIENT_NOM', valider: (v: string) => (v.length <= 100 && !/[\r\n]/.test(v) ? undefined : 'nom de 100 caractères au plus, sur une ligne') },
  ])
  if (!r.ok) throw new ErreurDemarrage(decrireErreurConfiguration(r.erreur))
  const p = r.valeur
  const niveau = p.texte('CADRE_JOURNAL_NIVEAU')
  const paliers = lirePaliers(p.texte('CADRE_LICENCE_PALIERS'))
  const modeAnnuaire = p.texte('CADRE_ANNUAIRE') === 'hub' ? 'hub' : 'aucun'
  const urlHub = p.optionnel('CADRE_HUB_URL')
  if (urlHub !== undefined && urlSure(urlHub) !== undefined && p.texte('CADRE_HUB_HTTP_DEV') !== 'oui') throw new ErreurDemarrage('CADRE_HUB_URL en http vers host.docker.internal exige CADRE_HUB_HTTP_DEV=oui (essai sur un poste seulement)')
  if (modeAnnuaire === 'hub' && (p.optionnel('CADRE_HUB_URL') === undefined || p.optionnel('CADRE_HUB_JETON') === undefined)) throw new ErreurDemarrage('CADRE_ANNUAIRE=hub exige CADRE_HUB_URL et CADRE_HUB_JETON')
  return {
    hote: p.texte('CADRE_API_HOTE'),
    port: Number(p.texte('CADRE_API_PORT')),
    racineReferentiel: p.texte('CADRE_REFERENTIEL'),
    fichierIndex: p.texte('CADRE_INDEX'),
    dossierPreparation: p.texte('CADRE_PREPARATION'),
    fichierTracesIa: p.texte('CADRE_TRACES_IA'),
    dossierConversations: p.texte('CADRE_CONVERSATIONS'),
    dossierLots: p.texte('CADRE_LOTS'),
    chat: { contexteJetons: Number(p.texte('CADRE_CHAT_CONTEXTE_JETONS')), conservationJours: Number(p.texte('CADRE_CHAT_CONSERVATION_JOURS')) },
    tailleMaxImport: Number(p.texte('CADRE_IMPORT_TAILLE_MAX')),
    tailleMaxDocument: Number(p.texte('CADRE_DOCUMENTS_TAILLE_MAX')),
    notifications: {
      lienBase: p.texte('CADRE_URL_PUBLIQUE').replace(/\/+$/, ''),
      langue: p.texte('CADRE_NOTIFICATIONS_LANGUE'),
      intervalleMin: Number(p.texte('CADRE_NOTIFICATIONS_INTERVALLE_MIN')),
    },
    rendu: { url: p.texte('CADRE_RENDU_URL'), delaiMs: Number(p.texte('CADRE_RENDU_DELAI_MS')), langue: p.texte('CADRE_RENDU_LANGUE'), client: p.texte('CADRE_RENDU_CLIENT') },
    oidc: {
      emetteur: p.texte('CADRE_OIDC_ISSUER'),
      audience: p.texte('CADRE_OIDC_AUDIENCE'),
      claimGroupes: p.texte('CADRE_OIDC_CLAIM_GROUPES'),
    },
    groupes: {
      architecte: liste(p.optionnel('CADRE_GROUPES_ARCHITECTE')),
      decideur: liste(p.optionnel('CADRE_GROUPES_DECIDEUR')),
      porteur: liste(p.optionnel('CADRE_GROUPES_PORTEUR')),
      lecteur: liste(p.optionnel('CADRE_GROUPES_LECTEUR')),
      responsable_production: liste(p.optionnel('CADRE_GROUPES_RESPONSABLE_PRODUCTION')),
    },
    debit: { max: Number(p.texte('CADRE_DEBIT_MAX')), fenetreMs: Number(p.texte('CADRE_DEBIT_FENETRE_S')) * 1000 },
    fuseauHoraire: p.texte('CADRE_FUSEAU_HORAIRE'),
    niveauJournal: niveau === 'erreur' || niveau === 'avertissement' ? niveau : 'info',
    paliersLicence: paliers.ok ? paliers.valeur : PALIERS_LICENCE_PAR_DEFAUT,
    extensions: liste(p.texte('CADRE_EXTENSIONS')).filter((e): e is Extension => e !== 'aucune'),
    endoflife: { etat: p.texte('CADRE_ENDOFLIFE') === 'inactif' ? 'inactif' : 'actif', url: p.texte('CADRE_ENDOFLIFE_URL'), delaiMs: Number(p.texte('CADRE_ENDOFLIFE_DELAI_MS')) },
    chargement: { etat: p.texte('CADRE_CHARGEMENT') === 'inactif' ? 'inactif' : 'actif' },
    domainesAutorises: lireDomainesMessagerie(p.optionnel('CADRE_DOMAINES_AUTORISES')) ?? [],
    annuaire: { mode: modeAnnuaire, nomClient: p.optionnel('CADRE_CLIENT_NOM') },
  }
}

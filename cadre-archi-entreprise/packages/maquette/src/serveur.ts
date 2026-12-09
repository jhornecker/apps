import { ROLES, type Role } from '@cadre/domaine'
import { AdaptateurAbsent, composer } from './composition.ts'
import { NOMS_PAR_ROLE, UTILISATEURS_MAQUETTE } from './donnees.ts'
import { ORDRE_CONSTRUCTION_STATIQUE } from './ordre-construction-statique.ts'
import { installerTampon } from './tampon.ts'
import { ajouterOperationnel, ajouterResultatCle, ajouterStrategique, construireArbre, modifierResultatCle } from './enjeux-okr.ts'

installerTampon()

type Options = { method?: string; body?: unknown; headers?: Record<string, string> }

/** Erreur au format de `$fetch` : le front lit `statusCode` et `data.erreur`. */
const erreurHttp = (statusCode: number, erreur: unknown): Error =>
  Object.assign(new Error(`maquette_${statusCode}`), { statusCode, data: { erreur } })

/**
 * Écritures dont l'adaptateur est facultatif dans les use cases (export du référentiel, synchronisation endoflife.date, transcriptions) : sans lui, le vrai use case répond
 * lui-même « indisponible » au lieu de lever, après avoir contrôlé le rôle et l'entrée. Seule cette réponse, reconnue par commande, est annoncée « non disponible en maquette » ;
 * une autre réponse (403, 400 de validation...) passe telle quelle. Les autres écritures sans adaptateur passent par `AdaptateurAbsent` (composition).
 */
const REPONSES_PORT_ABSENT: Readonly<Record<string, (erreur: { code?: string; raison?: string; detail?: string }) => boolean>> = {
  exporterReferentiel: (e) => e.code === 'export_refuse' && e.raison === 'indisponible',
  synchroniserTechnologies: (e) => e.code === 'validation' && e.detail === 'desactive',
  importerTranscription: (e) => e.code === 'transcription_indisponible',
}

/**
 * Faux serveur du navigateur : les chemins du BFF (`/auth/*`) et de l'API (`/api/*`). L'API est le vrai code de `@cadre/api` (routes, entrées strictes,
 * sorties validées) et de `@cadre/application` (use cases, rôles, règles), sur les adaptateurs en mémoire du jeu fictif ; l'état vit dans le navigateur.
 */
export const creerFauxServeur = (roleInitial: Role = 'architecte') => {
  let etat = composer()
  let role: Role = roleInitial
  const utilisateur = () => ({ id: UTILISATEURS_MAQUETTE[role], roles: [role] as const })
  /**
   * Routes que le vrai serveur de l'API ne porte pas (BFF du front : session, déconnexion) ou que la maquette court-circuite (identité, assistant absent).
   * Toutes les autres routes `/api/*` sont celles de `@cadre/api`, enregistrées telles quelles : le test de concordance valide celles-ci contre le vrai serveur.
   */
  /** Écritures simulées des enjeux en OKR : réservées à l'architecte, les refus de la simulation deviennent des erreurs HTTP comme celles du vrai serveur. */
  const ecritureEnjeux = async <T>(action: () => T | Promise<T>): Promise<T> => {
    if (role !== 'architecte') throw erreurHttp(403, { code: 'acces_refuse' })
    try {
      return await action()
    } catch (e) {
      const { statut, corps } = e as { statut?: number; corps?: { erreur?: unknown } }
      if (statut !== undefined) throw erreurHttp(statut, corps?.erreur ?? { code: (e as Error).message })
      throw e
    }
  }
  const manuelles: Record<string, (options: Options) => unknown> = {
    'GET /auth/session': () => ({ connecte: true, csrf: 'maquette', utilisateur: { nom: NOMS_PAR_ROLE[role] } }),
    'POST /auth/deconnexion': () => ({ redirection: '/' }),
    // Vue « ordre de construction » : route prévue, pas encore servie par le vrai serveur ; exemple statique (voir le fichier), exclu de la concordance.
    'GET /api/adherences/ordre': () => ORDRE_CONSTRUCTION_STATIQUE,
    // Enjeux en OKR : hiérarchie, résultats clés et échéance simulés (voir `enjeux-okr.ts`), À REMONTER CÔTÉ SERVEUR ; les enjeux et les gaps eux-mêmes sont réels.
    'GET /api/enjeux/arbre': async () => {
      const { routeur, enjeuxOkr } = await etat
      return construireArbre(routeur, { utilisateur }, enjeuxOkr)
    },
    'POST /api/enjeux/operationnel': async (options) => {
      const { routeur, enjeuxOkr } = await etat
      const corps = (options.body ?? {}) as { strategique?: unknown; titre?: unknown; porteur?: unknown }
      const titre = typeof corps.titre === 'string' ? corps.titre.trim() : ''
      if (typeof corps.strategique !== 'string' || titre === '' || titre.length > 200) throw erreurHttp(400, { code: 'validation', champ: 'titre' })
      return ecritureEnjeux(() => ajouterOperationnel(routeur, { utilisateur }, enjeuxOkr, { strategique: corps.strategique as string, titre, ...(typeof corps.porteur === 'string' && corps.porteur.trim() !== '' ? { porteur: corps.porteur.trim() } : {}) }))
    },
    'POST /api/enjeux/strategique': async (options) => {
      const { enjeuxOkr } = await etat
      return ecritureEnjeux(() => ajouterStrategique(enjeuxOkr, (options.body ?? {}) as Record<string, unknown>))
    },
    'POST /api/enjeux/resultat-cle': async (options) => {
      const { enjeuxOkr } = await etat
      return ecritureEnjeux(() => ajouterResultatCle(enjeuxOkr, (options.body ?? {}) as Record<string, unknown>))
    },
    'POST /api/enjeux/resultat-cle/modifier': async (options) => {
      const { enjeuxOkr } = await etat
      return ecritureEnjeux(() => modifierResultatCle(enjeuxOkr, (options.body ?? {}) as Record<string, unknown>))
    },
    'GET /api/moi': () => ({ roles: [role] }),
    'GET /api/chat/etat': () => ({ actif: false, limites: { messageCaracteres: 4000, messagesUtilisateur: 60, fichiers: 3, conversations: 50 } }),
  }
  /** Toutes les routes servies : les routes manuelles, puis celles du vrai serveur. */
  const routes = async (): Promise<{ manuelles: string[]; reelles: string[] }> => ({
    manuelles: Object.keys(manuelles),
    reelles: (await etat).routeur.liste().map((r) => r.replace(' /', ' /api/')),
  })

  /** Équivalent de `$fetch` : les chemins `/auth/*` sont ceux du BFF, `/api/*` ceux de l'API. */
  const fetcher = async <T>(url: string, options: Options = {}): Promise<T> => {
    const methode = (options.method ?? 'GET').toUpperCase()
    const chemin = url.split('?')[0] ?? url
    await Promise.resolve()
    const manuelle = manuelles[`${methode} ${chemin}`]
    if (manuelle !== undefined) return (await manuelle(options)) as T
    if (!chemin.startsWith('/api/')) throw erreurHttp(404, { code: 'maquette_non_disponible' })
    const { routeur } = await etat
    try {
      const r = await routeur.appeler(methode, url.slice('/api'.length), options.body === undefined ? undefined : JSON.parse(JSON.stringify(options.body)), { utilisateur }, options.headers)
      if (r === undefined) throw erreurHttp(404, { code: 'maquette_non_disponible' })
      if (r.statut >= 400) {
        const erreur = (r.corps as { erreur?: { code?: string; raison?: string; detail?: string } } | undefined)?.erreur
        const nom = methode === 'POST' && chemin.startsWith('/api/commandes/') ? chemin.slice('/api/commandes/'.length) : ''
        if (erreur !== undefined && REPONSES_PORT_ABSENT[nom]?.(erreur) === true) throw erreurHttp(404, { code: 'maquette_non_disponible' })
      }
      if (r.statut >= 400) throw erreurHttp(r.statut, (r.corps as { erreur?: unknown } | undefined)?.erreur ?? r.corps)
      return (r.corps === undefined ? undefined : JSON.parse(JSON.stringify(r.corps))) as T
    } catch (e) {
      if ((e as { statusCode?: number }).statusCode !== undefined) throw e
      // Seul un adaptateur délibérément absent du navigateur (liste explicite de la composition) est annoncé « non disponible » ; toute autre panne reste visible.
      if (e instanceof AdaptateurAbsent) throw erreurHttp(404, { code: 'maquette_non_disponible' })
      console.error('maquette_erreur_interne', url, e)
      throw erreurHttp(500, { code: 'maquette_erreur_interne', detail: e instanceof Error ? e.message : String(e) })
    }
  }

  /**
   * Réponses brutes : le téléchargement d'une pièce jointe (octets du faux serveur) ; les flux (SSE) de l'assistant n'existent pas en maquette.
   */
  const brut = async (url: string, init?: { method?: string }): Promise<Response> => {
    if ((init?.method ?? 'GET').toUpperCase() === 'GET' && url.startsWith('/api/objets/')) {
      const { routeur } = await etat
      const r = await routeur.appeler('GET', url.slice('/api'.length), undefined, { utilisateur })
      if (r !== undefined) {
        const corps = r.statut < 400 && r.corps instanceof Uint8Array ? (r.corps as Uint8Array<ArrayBuffer>) : JSON.stringify(r.corps)
        return new Response(corps, { status: r.statut, headers: r.entetes })
      }
    }
    return new Response(JSON.stringify({ erreur: { code: 'non_configure' } }), { status: 503, headers: { 'content-type': 'application/json' } })
  }

  /** Remet le jeu fictif d'origine et le rôle d'architecte. */
  const reinitialiser = (): void => {
    etat = composer()
    role = 'architecte'
  }
  const definirRole = (r: string): void => {
    if ((ROLES as readonly string[]).includes(r)) role = r as Role
  }
  const roleCourant = (): Role => role
  return { fetcher, brut, reinitialiser, definirRole, roleCourant, routes }
}

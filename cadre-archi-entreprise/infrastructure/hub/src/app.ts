import { createHash, timingSafeEqual } from 'node:crypto'
import fastifyCookie from '@fastify/cookie'
import fastifyFormbody from '@fastify/formbody'
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify'
import type { Annuaire } from './annuaire/port.ts'
import { refus, RefusAnnuaire, serviceAnnuaire, type ClientAnnuaire } from './annuaire/service.ts'
import type { Config } from './config.ts'
import { chiffrer, lireSaisie, valider } from './creation.ts'
import { h, type Brut } from './html.ts'
import type { Journal } from './journal.ts'
import { estOperateur, nomAffichable, nouvellesVerifications, type FournisseurOidc } from './oidc.ts'
import {
  deposerDemande,
  ecrireDomaines,
  ecrireFiche,
  ecrireSecretsChiffres,
  lireClient,
  lireEmpreinteJeton,
  listerClients,
  listerSauvegardes,
  retirerFiche,
} from './registre.ts'
import { egalTempsConstant, nouveauJetonCsrf, ouvrir, ouvrirSession, sceller, type Session } from './session.ts'
import {
  domainesDejaPris,
  estDomainePublic,
  lireAutresDescripteurs,
  lireDescripteurClient,
  listerCodes,
  normaliserDomaine,
  type ActionDemande,
  type Demande,
  type Executeur,
} from './spawner.ts'
import { schemaDemandeValide } from './demande.ts'
import { CSS } from './vues/css.ts'
import { page, type Operateur } from './vues/commun.ts'
import {
  vueDomaines,
  vueJournal,
  vueJournalGeneral,
  vuePersonnes,
  vueResume,
  vueSauvegardes,
  vueSuppression,
  type ClientComplet,
  type Commun,
} from './vues/fiche.ts'
import { SANS_ERREUR, valeursParDefaut, vueFormulaire } from './vues/formulaire.ts'
import { filtreDe, vueListe } from './vues/liste.ts'

/**
 * Le hub : pages rendues côté serveur, authentification des opérateurs (OIDC), jeton anti-CSRF sur chaque POST, écriture de
 * l'état voulu dans le registre, API de l'annuaire pour les stacks des clients. Aucun accès à Docker ni au cluster.
 */

export type Dependances = {
  readonly config: Config
  readonly executeur: Executeur
  readonly annuaire: Annuaire
  readonly journal: Journal
  /** Absent en mode `dev` (opérateur fictif). */
  readonly oidc?: FournisseurOidc
  readonly maintenant: () => Date
  /** Journaux Fastify (désactivés dans les tests). */
  readonly logger?: boolean
}

declare module 'fastify' {
  interface FastifyRequest {
    operateur?: Session
  }
}

const COOKIE_SESSION = (c: Config): string => (c.auth === 'dev' ? 'cadre_hub' : '__Host-cadre-hub')
const COOKIE_OIDC = '__Host-cadre-hub-oidc'

const CSP = "default-src 'self'; style-src 'self'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"

const MOTIF_ID_PERSONNE = /^[A-Za-z0-9._-]{1,100}$/

const html = (reponse: FastifyReply, contenu: Brut, statut = 200): FastifyReply => reponse.code(statut).type('text/html; charset=utf-8').send(contenu.texte)

const corpsDe = (req: FastifyRequest): Readonly<Record<string, unknown>> => (typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : {})
const requete = (req: FastifyRequest): Readonly<Record<string, unknown>> => (typeof req.query === 'object' && req.query !== null ? (req.query as Record<string, unknown>) : {})
const texteDe = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)

export const construireApp = async (deps: Dependances): Promise<FastifyInstance> => {
  const { config, executeur, annuaire, journal, maintenant } = deps
  const app = Fastify({ logger: deps.logger === true, bodyLimit: 64 * 1024, trustProxy: false })
  await app.register(fastifyCookie)
  await app.register(fastifyFormbody)
  const annuaireService = serviceAnnuaire(annuaire, journal)
  const dev = config.auth === 'dev'
  const nomCookie = COOKIE_SESSION(config)

  // ---- En-têtes de sécurité sur toutes les réponses ----
  app.addHook('onSend', (_req, reponse, charge, fait) => {
    reponse.header('content-security-policy', CSP)
    reponse.header('x-content-type-options', 'nosniff')
    reponse.header('referrer-policy', 'no-referrer')
    reponse.header('cross-origin-opener-policy', 'same-origin')
    reponse.header('x-frame-options', 'DENY')
    if (!dev) reponse.header('strict-transport-security', 'max-age=31536000; includeSubDomains')
    if (reponse.getHeader('cache-control') === undefined) reponse.header('cache-control', 'no-store')
    fait(null, charge)
  })

  const poserSession = (reponse: FastifyReply, s: Session): void => {
    reponse.setCookie(nomCookie, sceller(s, config.cleSession), { httpOnly: true, secure: !dev, sameSite: 'lax', path: '/', maxAge: Math.max(1, s.exp - Math.floor(maintenant().getTime() / 1000)) })
  }

  const nouvelleSession = (sub: string, nom: string, groupe: string): Session => ({
    sub,
    nom,
    groupe,
    exp: Math.floor(maintenant().getTime() / 1000) + config.sessionDureeS,
    csrf: nouveauJetonCsrf(),
  })

  const erreurPage = (req: FastifyRequest, reponse: FastifyReply, statut: number, titre: string, message: string): FastifyReply => {
    const s = req.operateur
    if (s === undefined) return html(reponse, page({ titre, operateur: { nom: '—', groupe: '—' }, csrf: '', dev, contenu: h`<div class="card boite"><h1>${titre}</h1><p>${message}</p></div>` }), statut)
    return html(reponse, page({ titre, operateur: { nom: s.nom, groupe: s.groupe }, csrf: s.csrf, dev, contenu: h`<div class="card boite"><h1>${titre}</h1><p>${message}</p><p><a href="/">Retour à la liste des clients</a></p></div>` }), statut)
  }

  // ---- Routes publiques ----
  app.get('/hub.css', (_req, reponse) => reponse.header('cache-control', 'public, max-age=300').type('text/css; charset=utf-8').send(CSS))
  app.get('/sante', (_req, reponse) => reponse.type('application/json').send({ ok: true }))

  // ---- Authentification des opérateurs (OIDC, code + PKCE) ----
  app.get('/connexion', async (_req, reponse) => {
    if (deps.oidc === undefined) return reponse.redirect('/')
    const v = await nouvellesVerifications()
    const url = await deps.oidc.urlAutorisation({ state: v.state, nonce: v.nonce, verificateur: v.verificateur })
    reponse.setCookie(COOKIE_OIDC, sceller({ state: v.state, nonce: v.nonce, verificateur: v.verificateur, exp: Math.floor(maintenant().getTime() / 1000) + 600 }, config.cleSession), {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 600,
    })
    return reponse.redirect(url.toString())
  })

  app.get('/connexion/retour', async (req, reponse) => {
    const refuse = (statut: number, titre: string, message: string): FastifyReply => html(reponse, page({ titre, operateur: { nom: '—', groupe: '—' }, csrf: '', dev, contenu: h`<div class="card boite"><h1>${titre}</h1><p>${message}</p><p><a href="/connexion">Se reconnecter</a></p></div>` }), statut)
    if (deps.oidc === undefined || config.oidc === undefined) return reponse.redirect('/')
    const pre = ouvrir(req.cookies[COOKIE_OIDC], config.cleSession) as { state?: string; nonce?: string; verificateur?: string; exp?: number } | undefined
    reponse.clearCookie(COOKIE_OIDC, { path: '/', secure: true, httpOnly: true, sameSite: 'lax' })
    if (pre?.state === undefined || pre.nonce === undefined || pre.verificateur === undefined || (pre.exp ?? 0) < Math.floor(maintenant().getTime() / 1000)) {
      return refuse(400, 'Connexion expirée', 'La connexion a expiré ou n\'a pas été commencée ici. Recommencez.')
    }
    let claims
    try {
      claims = await deps.oidc.echanger({ urlRetour: new URL(`${config.urlPublique.replace(/\/+$/, '')}${req.url}`), state: pre.state, nonce: pre.nonce, verificateur: pre.verificateur })
    } catch {
      return refuse(400, 'Connexion impossible', 'Le fournisseur d\'identité n\'a pas validé la connexion.')
    }
    if (!estOperateur(claims, config.oidc)) {
      await journal.ajouter({ qui: { type: 'hub', id: typeof claims['sub'] === 'string' ? claims['sub'].slice(0, 100) : 'inconnu' }, client: '-', action: 'connexion.refusee', detail: 'compte hors du groupe des opérateurs' })
      return refuse(403, 'Accès refusé', `Ce hub est réservé aux opérateurs (${config.oidc.role}).`)
    }
    const sub = typeof claims['sub'] === 'string' ? claims['sub'] : ''
    if (sub === '') return refuse(400, 'Connexion impossible', 'Identité incomplète.')
    poserSession(reponse, nouvelleSession(sub, nomAffichable(claims), config.oidc.role))
    return reponse.redirect('/')
  })

  // ---- Garde : tout le reste exige une session d'opérateur ----
  app.addHook('onRequest', async (req, reponse) => {
    const chemin = req.url.split('?')[0] ?? ''
    if (chemin === '/hub.css' || chemin === '/sante' || chemin.startsWith('/connexion') || chemin.startsWith('/api/')) return
    let s = ouvrirSession(req.cookies[nomCookie], config.cleSession, Math.floor(maintenant().getTime() / 1000))
    if (s === undefined && dev) {
      // Mode développement seulement (refusé en production par lireConfig) : opérateur fictif.
      s = nouvelleSession('operateur-dev', 'Camille Durand', config.oidc?.role ?? 'cadre-operateurs')
      poserSession(reponse, s)
    }
    if (s === undefined) {
      if (req.method === 'GET') return reponse.redirect('/connexion')
      return html(reponse, page({ titre: 'Session expirée', operateur: { nom: '—', groupe: '—' }, csrf: '', dev, contenu: h`<div class="card boite"><h1>Session expirée</h1><p>Reconnectez-vous.</p><p><a href="/connexion">Se connecter</a></p></div>` }), 401)
    }
    req.operateur = s
  })

  // ---- CSRF : chaque POST d'opérateur porte le jeton de sa session ----
  app.addHook('preHandler', async (req, reponse) => {
    if (req.method !== 'POST' || req.operateur === undefined) return
    const fourni = texteDe(corpsDe(req)['_csrf'])
    if (fourni === undefined || !egalTempsConstant(fourni, req.operateur.csrf)) {
      return erreurPage(req, reponse, 403, 'Jeton de sécurité invalide', 'La page a expiré ou la demande ne vient pas de ce hub. Rechargez la page et recommencez.')
    }
  })

  const session = (req: FastifyRequest): Session => {
    if (req.operateur === undefined) throw new Error('session absente')
    return req.operateur
  }
  const operateurDe = (s: Session): Operateur => ({ nom: s.nom, groupe: s.groupe })

  app.post('/deconnexion', (_req, reponse) => {
    reponse.clearCookie(nomCookie, { path: '/', secure: !dev, httpOnly: true, sameSite: 'lax' })
    return reponse.redirect(deps.oidc !== undefined ? '/connexion' : '/')
  })

  const tracer = (s: Session, client: string, action: string, detail: string): Promise<void> => journal.ajouter({ qui: { type: 'operateur', id: s.sub, nom: s.nom }, client, action, detail })

  const demander = async (s: Session, code: string, action: ActionDemande, parametres: Demande['parametres'] = {}): Promise<void> => {
    const d = schemaDemandeValide({ version: 1, quand: maintenant().toISOString(), code, action, par: s.sub, parametres })
    await deposerDemande(config.racine, d, maintenant())
  }

  const charger = async (code: string): Promise<ClientComplet | undefined> => {
    const c = await lireClient(config.racine, code)
    return c?.d === undefined ? undefined : ({ ...c, d: c.d })
  }

  const commun = (req: FastifyRequest, c: ClientComplet): Commun => {
    const s = session(req)
    return { c, operateur: operateurDe(s), csrf: s.csrf, dev, maintenant: maintenant() }
  }

  // ---- Liste ----
  app.get('/', async (req, reponse) => {
    const s = session(req)
    const q = requete(req)
    return html(reponse, vueListe({ clients: await listerClients(config.racine), filtre: filtreDe(q['etat']), operateur: operateurDe(s), csrf: s.csrf, dev, demande: texteDe(q['demande']) }))
  })

  // ---- Création ----
  const formulaire = (req: FastifyRequest, reponse: FastifyReply, saisie: ReturnType<typeof lireSaisie>, erreurs = SANS_ERREUR, statut = 200): FastifyReply => {
    const s = session(req)
    return html(reponse, vueFormulaire({ valeurs: saisie.valeurs, erreurs, operateur: operateurDe(s), csrf: s.csrf, dev, domaineBase: config.domaineBase }), statut)
  }

  app.get('/clients/nouveau', (req, reponse) => formulaire(req, reponse, { valeurs: valeursParDefaut(), act: '', secretOidc: '', secretAssistant: '' }))

  app.post('/clients', async (req, reponse) => {
    const s = session(req)
    const saisie = lireSaisie(corpsDe(req))
    // Boutons des puces : on ré-affiche le formulaire sans rien enregistrer.
    if (saisie.act.startsWith('retirer:')) {
      const retire = saisie.act.slice('retirer:'.length).toLowerCase()
      saisie.valeurs.domaines = saisie.valeurs.domaines.filter((d) => d !== retire)
      return formulaire(req, reponse, saisie)
    }
    if (saisie.act === 'ajouter') return formulaire(req, reponse, saisie)
    const verdict = await valider(config, saisie)
    if (!verdict.ok) return formulaire(req, reponse, saisie, verdict.erreurs, 422)
    const { d, fiche, secrets } = verdict
    let chiffre: string
    try {
      chiffre = await chiffrer(config.racine, d.code, secrets, executeur)
    } catch {
      return formulaire(req, reponse, saisie, { champs: {}, domaines: {}, general: ['Chiffrement des secrets impossible (sops ou .sops.yaml) : rien n\'a été écrit.'] }, 500)
    }
    try {
      await ecrireFiche(config.racine, d.code, fiche)
      await ecrireSecretsChiffres(config.racine, d.code, chiffre)
      await demander(s, d.code, 'creer')
    } catch {
      await retirerFiche(config.racine, d.code).catch(() => undefined)
      return formulaire(req, reponse, saisie, { champs: {}, domaines: {}, general: ['Écriture dans le registre impossible : rien n\'a été créé.'] }, 500)
    }
    await tracer(s, d.code, 'creation', `Version ${d.version}, ${d.pilote === 'kubernetes' ? 'Kubernetes' : 'VM compose'}, données de départ : ${d.donnees_depart}`)
    return reponse.redirect(`/clients/${d.code}?demande=creer`)
  })

  // ---- Fiche ----
  const introuvable = (req: FastifyRequest, reponse: FastifyReply): FastifyReply => erreurPage(req, reponse, 404, 'Client introuvable', 'Ce client n\'existe pas (ou plus) dans le registre.')

  app.get<{ Params: { code: string } }>('/clients/:code', async (req, reponse) => {
    const c = await charger(req.params.code)
    if (c === undefined) return introuvable(req, reponse)
    return html(reponse, vueResume({ ...commun(req, c), versionCible: config.versionCible, demande: texteDe(requete(req)['demande']) }))
  })

  app.get<{ Params: { code: string } }>('/clients/:code/domaines', async (req, reponse) => {
    const c = await charger(req.params.code)
    if (c === undefined) return introuvable(req, reponse)
    return html(reponse, vueDomaines({ ...commun(req, c), erreurs: [], demande: texteDe(requete(req)['demande']) }))
  })

  app.get<{ Params: { code: string } }>('/clients/:code/personnes', async (req, reponse) => {
    const c = await charger(req.params.code)
    if (c === undefined) return introuvable(req, reponse)
    const cible: ClientAnnuaire = { code: c.code, appId: c.d.idp.client_id, domaines: c.d.domaines_autorises }
    try {
      return html(reponse, vuePersonnes({ ...commun(req, c), personnes: await annuaireService.lister(cible) }))
    } catch (e) {
      return html(reponse, vuePersonnes({ ...commun(req, c), personnes: undefined, erreur: e instanceof RefusAnnuaire ? e.message : 'Erreur inattendue.' }), 502)
    }
  })

  app.get<{ Params: { code: string } }>('/clients/:code/sauvegardes', async (req, reponse) => {
    const c = await charger(req.params.code)
    if (c === undefined) return introuvable(req, reponse)
    return html(reponse, vueSauvegardes({ ...commun(req, c), sauvegardes: await listerSauvegardes(config.racine, c.code), demande: texteDe(requete(req)['demande']) }))
  })

  app.get<{ Params: { code: string } }>('/clients/:code/journal', async (req, reponse) => {
    const c = await charger(req.params.code)
    if (c === undefined) return introuvable(req, reponse)
    const entrees = (await journal.lire()).filter((e) => e.client === c.code).reverse()
    return html(reponse, vueJournal({ ...commun(req, c), entrees }))
  })

  app.get('/journal', async (req, reponse) => {
    const s = session(req)
    return html(reponse, vueJournalGeneral({ operateur: operateurDe(s), csrf: s.csrf, dev, entrees: [...(await journal.lire())].reverse() }))
  })

  // ---- Actions : le hub écrit une demande, le spawner l'applique ----
  const action = (chemin: string, a: ActionDemande, journalAction: string, detail: string): void => {
    app.post<{ Params: { code: string } }>(`/clients/:code/${chemin}`, async (req, reponse) => {
      const s = session(req)
      const c = await charger(req.params.code)
      if (c === undefined) return introuvable(req, reponse)
      await demander(s, c.code, a)
      await tracer(s, c.code, journalAction, detail)
      return reponse.redirect(`/clients/${c.code}?demande=${a}`)
    })
  }
  action('arreter', 'arreter', 'arret', 'Demande déposée')
  action('demarrer', 'demarrer', 'demarrage', 'Demande déposée')
  action('sauvegarder', 'sauvegarder', 'sauvegarde', 'Demande déposée (sauvegarde du référentiel)')

  app.post<{ Params: { code: string } }>('/clients/:code/mettre-a-jour', async (req, reponse) => {
    const s = session(req)
    const c = await charger(req.params.code)
    if (c === undefined) return introuvable(req, reponse)
    const version = texteDe(corpsDe(req)['version'])?.trim() ?? ''
    try {
      await demander(s, c.code, 'mettre-a-jour', { version })
    } catch {
      return erreurPage(req, reponse, 400, 'Version invalide', 'Un tag d\'image est attendu : lettres, chiffres, point, tiret ou souligné.')
    }
    await tracer(s, c.code, 'mise-a-jour', `${c.etat?.version_installee ?? c.d.version} → ${version} (sauvegarde faite avant)`)
    return reponse.redirect(`/clients/${c.code}?demande=mettre-a-jour`)
  })

  // ---- Suppression : page de confirmation dédiée (sans JavaScript), code à retaper ----
  app.get<{ Params: { code: string } }>('/clients/:code/supprimer', async (req, reponse) => {
    const c = await charger(req.params.code)
    if (c === undefined) return introuvable(req, reponse)
    return html(reponse, vueSuppression({ ...commun(req, c), versionCible: config.versionCible }))
  })

  app.post<{ Params: { code: string } }>('/clients/:code/supprimer', async (req, reponse) => {
    const s = session(req)
    const c = await charger(req.params.code)
    if (c === undefined) return introuvable(req, reponse)
    const saisi = texteDe(corpsDe(req)['confirmation'])?.trim() ?? ''
    if (saisi !== c.code) {
      return html(reponse, vueSuppression({ ...commun(req, c), versionCible: config.versionCible, erreur: 'Le code saisi ne correspond pas : rien n\'a été supprimé.' }), 400)
    }
    await demander(s, c.code, 'supprimer', { confirmation: saisi })
    await tracer(s, c.code, 'suppression', 'Demande déposée (sauvegarde forcée, puis suppression irréversible)')
    return reponse.redirect('/?demande=supprimer')
  })

  // ---- Domaines autorisés : réglés ici, par l'opérateur seulement ----
  app.post<{ Params: { code: string } }>('/clients/:code/domaines', async (req, reponse) => {
    const s = session(req)
    const c = await charger(req.params.code)
    if (c === undefined) return introuvable(req, reponse)
    const corps = corpsDe(req)
    const act = texteDe(corps['action'])
    const brut = texteDe(corps['domaine'])?.trim() ?? ''
    const actuels = c.d.domaines_autorises
    const echec = (erreurs: string[]): FastifyReply => html(reponse, vueDomaines({ ...commun(req, c), erreurs, saisie: brut }), 422)
    const d = normaliserDomaine(brut)
    if (act === 'ajouter') {
      if (d === undefined) return echec([`${brut} : domaine invalide`])
      if (estDomainePublic(d)) return echec([`${d} : messagerie grand public refusée`])
      const autres = await lireAutresDescripteurs(config.racine, c.code, () => undefined)
      const conflits = domainesDejaPris({ code: c.code, domaines_autorises: [d] }, autres)
      if (conflits.length > 0) return echec(conflits.map((x) => `${x.domaine} : domaine déjà pris par le client ${x.autreClient}`))
      if (actuels.includes(d)) return echec([`${d} : déjà dans la liste`])
      await ecrireDomaines(config.racine, c.code, [...actuels, d])
      await tracer(s, c.code, 'domaines', `Ajout de ${d}`)
    } else if (act === 'retirer') {
      if (d === undefined || !actuels.includes(d)) return echec([`${brut} : ce domaine n'est pas dans la liste`])
      if (actuels.length <= 1) return echec(['Au moins un domaine de messagerie est exigé.'])
      await ecrireDomaines(config.racine, c.code, actuels.filter((x) => x !== d))
      await tracer(s, c.code, 'domaines', `Retrait de ${d}`)
    } else {
      return erreurPage(req, reponse, 400, 'Demande invalide', 'Action inconnue.')
    }
    // La stack du client reçoit la nouvelle liste (CADRE_DOMAINES_AUTORISES) à la prochaine application.
    await demander(s, c.code, 'appliquer')
    return reponse.redirect(`/clients/${c.code}/domaines?demande=domaines`)
  })

  // ---- API de l'annuaire : appelée par la stack d'un client, avec le jeton PROPRE à ce client ----
  const json = (reponse: FastifyReply, statut: number, corps: unknown): FastifyReply => reponse.code(statut).type('application/json; charset=utf-8').send(corps)
  const erreurJson = (reponse: FastifyReply, statut: number, code: string, message: string): FastifyReply => json(reponse, statut, { erreur: code, message })

  /** Code du client dont le jeton est présenté ; comparaison en temps constant, sans sortie anticipée. */
  const clientDuJeton = async (req: FastifyRequest): Promise<string | undefined> => {
    const entete = req.headers.authorization
    const m = typeof entete === 'string' ? /^Bearer ([A-Za-z0-9_-]{20,200})$/.exec(entete) : null
    if (m === null) return undefined
    const empreinte = createHash('sha256').update(m[1] ?? '', 'utf8').digest()
    let trouve: string | undefined
    for (const code of await listerCodes(config.racine)) {
      const stocke = await lireEmpreinteJeton(config.racine, code)
      if (stocke === undefined) continue
      if (timingSafeEqual(empreinte, Buffer.from(stocke, 'hex'))) trouve = code
    }
    return trouve
  }

  const routeAnnuaire = async (req: FastifyRequest<{ Params: { code: string; id?: string } }>, reponse: FastifyReply): Promise<ClientAnnuaire | undefined> => {
    const porteur = await clientDuJeton(req)
    if (porteur === undefined) {
      reponse.header('www-authenticate', 'Bearer')
      erreurJson(reponse, 401, 'jeton_invalide', 'Jeton absent ou inconnu.')
      return undefined
    }
    // Le jeton DÉTERMINE le client : un jeton valide pour acme ne sert à rien sur helianthe.
    if (porteur !== req.params.code) {
      erreurJson(reponse, 403, 'client_interdit', 'Ce jeton n\'ouvre pas ce client.')
      return undefined
    }
    try {
      const d = await lireDescripteurClient(config.racine, porteur)
      if (d.etat === 'supprime') throw new Error('supprimé')
      return { code: porteur, appId: d.idp.client_id, domaines: d.domaines_autorises }
    } catch {
      erreurJson(reponse, 404, 'client_inconnu', 'Client inconnu.')
      return undefined
    }
  }

  const refusJson = (reponse: FastifyReply, e: unknown): FastifyReply => {
    if (e instanceof RefusAnnuaire) return erreurJson(reponse, e.statut, e.code, e.message)
    return erreurJson(reponse, 500, 'erreur_interne', 'Erreur interne.')
  }

  const objet = (v: unknown): Readonly<Record<string, unknown>> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
  const parDe = (req: FastifyRequest): string | undefined => texteDe(objet(req.body)['par']) ?? texteDe(requete(req)['par'])

  app.get<{ Params: { code: string } }>('/api/clients/:code/personnes', async (req, reponse) => {
    const c = await routeAnnuaire(req, reponse)
    if (c === undefined) return reponse
    try {
      return json(reponse, 200, { personnes: await annuaireService.lister(c) })
    } catch (e) {
      return refusJson(reponse, e)
    }
  })

  app.post<{ Params: { code: string } }>('/api/clients/:code/personnes', async (req, reponse) => {
    const c = await routeAnnuaire(req, reponse)
    if (c === undefined) return reponse
    const b = objet(req.body)
    try {
      return json(reponse, 201, { personne: await annuaireService.inviter(c, { adresse: b['adresse'], nom: b['nom'], role: b['role'], par: parDe(req) }) })
    } catch (e) {
      return refusJson(reponse, e)
    }
  })

  app.patch<{ Params: { code: string; id: string } }>('/api/clients/:code/personnes/:id', async (req, reponse) => {
    const c = await routeAnnuaire(req, reponse)
    if (c === undefined) return reponse
    try {
      if (!MOTIF_ID_PERSONNE.test(req.params.id)) throw refus('personne_inconnue')
      return json(reponse, 200, { personne: await annuaireService.changerRole(c, req.params.id, { role: objet(req.body)['role'], par: parDe(req) }) })
    } catch (e) {
      return refusJson(reponse, e)
    }
  })

  app.delete<{ Params: { code: string; id: string } }>('/api/clients/:code/personnes/:id', async (req, reponse) => {
    const c = await routeAnnuaire(req, reponse)
    if (c === undefined) return reponse
    try {
      if (!MOTIF_ID_PERSONNE.test(req.params.id)) throw refus('personne_inconnue')
      await annuaireService.retirer(c, req.params.id, { par: parDe(req) })
      return reponse.code(204).send()
    } catch (e) {
      return refusJson(reponse, e)
    }
  })

  app.setNotFoundHandler((req, reponse) => {
    if (req.url.startsWith('/api/')) return erreurJson(reponse, 404, 'introuvable', 'Route inconnue.')
    if (req.operateur === undefined) return html(reponse, page({ titre: 'Introuvable', operateur: { nom: '—', groupe: '—' }, csrf: '', dev, contenu: h`<div class="card boite"><h1>Page introuvable</h1></div>` }), 404)
    return erreurPage(req, reponse, 404, 'Page introuvable', 'Cette page n\'existe pas.')
  })

  app.setErrorHandler((erreur: Error & { statusCode?: number }, req, reponse) => {
    const statut = typeof erreur.statusCode === 'number' && erreur.statusCode >= 400 && erreur.statusCode < 500 ? erreur.statusCode : 500
    if (req.url.startsWith('/api/')) return erreurJson(reponse, statut, statut === 500 ? 'erreur_interne' : 'requete_invalide', statut === 500 ? 'Erreur interne.' : 'Requête invalide.')
    req.log.error({ err: { type: erreur.name, statut } }, 'erreur de traitement')
    return erreurPage(req, reponse, statut, statut === 500 ? 'Erreur interne' : 'Requête invalide', statut === 500 ? 'Une erreur est survenue ; rien de sensible n\'est affiché ici.' : 'La requête n\'a pas pu être lue.')
  })

  return app
}

import { computed, ref } from 'vue'
import type { ApiChat } from '~/api/chat'
import { base64 } from '~/utils/base64'
import { sujetDeContexte } from '~/utils/contexte-page'
import {
  creerAnalyseurSse, ecrireEtatPanneau, lireEtatPanneau,
  type BlocChat, type ChoixCorrespondanceApi, type ContextePageApi, type ReponseQuestionApi, type ConversationVueApi, type EtatChatApi, type EvenementFlux, type MessageVueApi, type PropositionVueApi, type ResumeConversationApi,
} from '~/utils/chat'

/** Ce dont la session a besoin : le client d'API du chat (lectures, commandes, flux SSE) et le stockage du navigateur. Injectés : testable sans Nuxt. */
export type OutilsChat = {
  api: ApiChat
  /** Contexte de la page affichée, envoyé avec chaque message (UX-E13-L1, F01) ; absent : `autre`. */
  contexte?: () => ContextePageApi
  /** Chemin de la page affichée (sans la requête) : distingue les pages sans objet ni liste, qui ont toutes le contexte `autre`. */
  chemin?: () => string
  /** Appelé avec l'ID d'un objet que l'assistant vient d'enregistrer : la page qui l'affiche se relit. */
  signaler?: (objet: string) => void
  stockage?: Storage | undefined
  /** Pause entre deux relectures lors d'une reprise (remplaçable en test). */
  pause?: (ms: number) => Promise<void>
}

/** Relecture d'une application en cours : toutes les 2 s, au plus 30 minutes (la durée de validité d'une proposition). */
const INTERVALLE_MASSE_MS = 2000
const PASSAGES_MASSE_MAX = 900

const CODES_CONNUS = new Set([
  'plafond_atteint', 'connexion_perdue', 'erreur_interne', 'tour_en_cours', 'trop_de_messages', 'trop_de_conversations', 'vide', 'trop_long', 'non_autorise', 'non_authentifie',
  'objet_introuvable', 'assistant_erreur', 'format', 'taille', 'illisible', 'trop_de_documents', 'trop_long_fichier', 'jeton_invalide', 'valeur_invalide', 'etat_incompatible', 'fichier_refuse', 'trop_de_requetes', 'non_configure', 'reponse_coupee', 'api_indisponible', 'api_delai', 'conflit_modification', 'correspondance_invalide', 'creation_non_modifiable', 'masse_interrompue', 'masse_arretee', 'segment_incertain', 'segment_trop_grand', 'reponse_exclusive', 'question_inconnue', 'deja_repondue', 'choix_invalide', 'fichier_retire', 'non_implemente',
])

/** Refus d'une source tableau (UX-E13-L5) : le texte est `chat.question.refus_source.<code>` (les nombres du refus viennent en `parametres`). */
export const CODES_REFUS_SOURCE = [
  'types_melanges', 'source_illisible', 'source_vide', 'trop_de_lignes', 'aucune_colonne_utilisable', 'type_inconnu', 'en_tetes_introuvables', 'trop_de_lectures', 'fichier_retire',
] as const
const REFUS_SOURCE = new Set<string>(CODES_REFUS_SOURCE)

/** Clé de traduction d'un code d'erreur du serveur ou du flux (`assistant_erreur_http_401` devient `assistant_erreur`). */
export const cleErreurChat = (code: string): string => {
  if (REFUS_SOURCE.has(code)) return `chat.question.refus_source.${code}`
  const base = code.startsWith('assistant_erreur') ? 'assistant_erreur' : code
  return `chat.erreur.${CODES_CONNUS.has(base) ? base : 'inconnue'}`
}

/** Code d'erreur d'un statut HTTP sans corps lisible : un délai dépassé ou un serveur arrêté se disent comme tels, jamais « erreur interne ». */
const codeDeStatut = (statut: unknown): string => {
  if (statut === 429) return 'trop_de_requetes'
  if (statut === 504) return 'api_delai'
  return statut === 502 || statut === 503 ? 'api_indisponible' : 'erreur_interne'
}

/** Délai dépassé côté navigateur (`TimeoutError`) : le nom est sur l'erreur ou sur sa cause. */
const estDelaiDepasse = (e: unknown): boolean => {
  const nom = (x: unknown): unknown => (typeof x === 'object' && x !== null ? (x as { name?: unknown }).name : undefined)
  const cause = typeof e === 'object' && e !== null ? (e as { cause?: unknown }).cause : undefined
  return nom(e) === 'TimeoutError' || nom(cause) === 'TimeoutError'
}

/** Code lisible d'une erreur de `$fetch` (corps JSON de l'API dans `data`) : la raison d'un fichier refusé, le détail d'une validation, sinon le code. */
export const codeDeErreurFetch = (e: unknown): string => {
  const corps = (e as { data?: { erreur?: unknown } } | null)?.data?.erreur
  const statut = (e as { statusCode?: unknown; status?: unknown } | null)?.statusCode ?? (e as { status?: unknown } | null)?.status
  if (typeof corps === 'string') return corps === 'trop_de_requetes' ? 'trop_de_requetes' : codeDeStatut(statut)
  const x = (corps ?? {}) as { code?: unknown; raison?: unknown; detail?: unknown }
  if (x.code === 'import_refuse' && typeof x.raison === 'string') return x.raison === 'trop_long' ? 'trop_long_fichier' : x.raison
  if (x.code === 'validation' && typeof x.detail === 'string') return x.detail
  if (typeof x.code === 'string') return x.code
  return estDelaiDepasse(e) ? 'api_delai' : codeDeStatut(statut)
}

/** Code lisible d'une réponse d'erreur de l'API (corps JSON `{ erreur: … }`) ; `erreur_interne` si le corps est illisible. */
export const codeDeReponse = async (r: Response): Promise<string> => {
  try {
    const c = (await r.json()) as { erreur?: unknown }
    if (typeof c.erreur === 'string') return c.erreur === 'trop_de_requetes' ? 'trop_de_requetes' : codeDeStatut(r.status)
    const e = (c.erreur ?? {}) as { code?: unknown; detail?: unknown; statut?: unknown }
    if (e.code === 'etat_incompatible' && e.statut === 'tour_en_cours') return 'tour_en_cours'
    if (e.code === 'validation' && typeof e.detail === 'string') return e.detail
    return typeof e.code === 'string' ? e.code : codeDeStatut(r.status)
  } catch {
    return codeDeStatut(r.status)
  }
}

/** Le bloc que porte un événement du flux (question, action, proposition…) ; `undefined` pour tout autre événement. */
const blocDeEvenement = (e: EvenementFlux): BlocChat | undefined => {
  switch (e.type) {
    case 'question': return { type: 'question', question: e.question, choix: e.choix, ...(e.extrait === undefined ? {} : { extrait: e.extrait }), ...(e.groupes === undefined ? {} : { groupes: e.groupes }) }
    case 'question_tableau': return { type: 'question_tableau', lecture: e.lecture, question: e.question }
    case 'action': return { type: 'action', code: e.code, objet: e.objet }
    case 'correspondance': return { type: 'correspondance', correspondance: e.correspondance }
    case 'proposition': case 'resultat': return { type: e.type, proposition: e.proposition }
    default: return undefined
  }
}

/**
 * Session du chat : état partagé du panneau (ouvert ou réduit, conversations, tour en cours) et ses actions. Le serveur est la
 * source de vérité : à la fin d'un tour, la conversation est relue ; les messages « locaux » ne servent qu'à montrer le flux.
 */
export const creerSessionChat = (outils: OutilsChat) => {
  const pause = outils.pause ?? ((ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)))
  const etat = ref<EtatChatApi | null>(null)
  const ouvert = ref(false)
  const vue = ref<'conversation' | 'historique'>('conversation')
  const conversations = ref<readonly ResumeConversationApi[]>([])
  const courante = ref<ConversationVueApi | null>(null)
  /** Messages du tour en cours, pas encore relus du serveur. */
  const locaux = ref<readonly MessageVueApi[]>([])
  const enCours = ref(false)
  const outil = ref<string | null>(null)
  const erreur = ref<string | null>(null)
  /** Paramètres du texte de l'erreur du flux (ex. `segment_trop_grand { nombre, plafond }`), tels que le serveur les rend : valables pour le code qu'ils accompagnent. */
  const detailErreur = ref<{ code: string; parametres: Readonly<Record<string, string | number>> } | null>(null)
  const parametresErreur = computed<Readonly<Record<string, string | number>>>(() => (detailErreur.value !== null && detailErreur.value.code === erreur.value ? detailErreur.value.parametres : {}))
  const degrade = ref(false)
  const chargement = ref(false)
  let controleur: AbortController | undefined

  const messages = computed<readonly MessageVueApi[]>(() => [...(courante.value?.messages ?? []), ...locaux.value])
  const actif = computed(() => etat.value?.actif === true)

  /** Sujet de la conversation courante (`sujetDeContexte` de la page où elle a été posée) ; nul : inconnu ou aucune conversation. */
  const sujet = ref<string | null>(null)
  /** Conversation mise de côté parce que la page a changé : le panneau le dit et propose de la reprendre. */
  const precedente = ref<{ id: string; titre: string; sujet: string | null } | null>(null)
  const sujetPage = (): string => sujetDeContexte(outils.contexte?.() ?? { page: 'autre' }, outils.chemin?.())

  const memoriser = (): void => {
    const id = courante.value?.id ?? precedente.value?.id ?? null
    const s = courante.value === null ? precedente.value?.sujet : sujet.value
    ecrireEtatPanneau(outils.stockage, { ouvert: ouvert.value, conversation: id, ...(s === null || s === undefined ? {} : { sujet: s }) })
  }

  const chargerEtat = async (): Promise<void> => {
    try {
      etat.value = await outils.api.lireEtatChat()
    } catch {
      etat.value = { actif: false, limites: { messageCaracteres: 4000, messagesUtilisateur: 60, fichiers: 3, conversations: 50 } }
    }
  }
  const listerConversations = async (): Promise<void> => {
    try {
      conversations.value = await outils.api.listerConversations()
    } catch {
      conversations.value = []
    }
  }
  /** Propositions saisies dont l'enregistrement a déjà été signalé (une fois chacune ; celles d'une conversation qu'on ouvre sont connues d'avance). */
  const signalees = new Set<string>()
  /** Objets écrits par une proposition : la cible d'une modification enregistrée (au moins une étape appliquée), les objets créés d'une création (même partielle). */
  const objetsEcrits = (p: PropositionVueApi): readonly string[] => {
    if (p.modification !== null) return p.statut === 'executee' || (p.statut === 'echec' && p.modification.bilan.some((b) => b.statut === 'appliquee')) ? [p.modification.cible] : []
    return p.creation !== null ? p.resultat.map((r) => r.id) : []
  }
  /**
   * Une mise à jour en masse signale la liste à chaque paquet traité (`traitees`) et à la fin : la liste ouverte se relit sur place, quel que soit l'objet
   * signalé (un seul suffit). Rien tant qu'aucune ligne n'est traitée.
   */
  const signalMasse = (p: PropositionVueApi): { cle: string; objet: string } | null => {
    const m = p.masse
    if (m === null || (m.traitees === 0 && p.statut !== 'executee')) return null
    const objet = m.lignes.find((l) => l.bilan?.statut === 'appliquee')?.cible ?? m.lignes[0]?.cible
    return objet === undefined ? null : { cle: `${p.id}:${p.statut}:${m.traitees}`, objet }
  }
  const suivreEnregistrements = (signaler: boolean): void => {
    for (const p of courante.value?.propositions ?? []) {
      const masse = signalMasse(p)
      if (masse !== null && !signalees.has(masse.cle)) {
        signalees.add(masse.cle)
        if (signaler) outils.signaler?.(masse.objet)
      }
      const objets = objetsEcrits(p)
      if (objets.length === 0 || signalees.has(p.id)) continue
      signalees.add(p.id)
      if (signaler) for (const o of objets) outils.signaler?.(o)
    }
  }
  const recharger = async (): Promise<void> => {
    if (courante.value === null) return
    try {
      courante.value = await outils.api.lireConversation({ id: courante.value.id })
      suivreEnregistrements(true)
    } catch (e) {
      erreur.value = codeDeErreurFetch(e)
    }
  }

  /** Une proposition en cours de traitement côté client (confirmation, annulation, enregistrement), pour désactiver ses boutons. */
  const occupees = ref<readonly string[]>([])
  /** Une mise à jour en masse tourne côté serveur : la conversation est relue toutes les 2 s tant que sa proposition est `en_cours` (progression, bilan). */
  const masseEnCours = (): boolean => courante.value?.propositions.some((p) => p.masse !== null && p.statut === 'en_cours') ?? false
  let suivi = false
  const suivreMasse = async (jusquA: () => boolean = () => false): Promise<void> => {
    if (suivi) return
    suivi = true
    try {
      for (let i = 0; i < PASSAGES_MASSE_MAX && (masseEnCours() || jusquA()); i++) {
        await pause(INTERVALLE_MASSE_MS)
        await recharger()
      }
    } finally {
      suivi = false
    }
  }

  const choisir = async (id: string, sujetConnu?: string): Promise<void> => {
    chargement.value = true
    erreur.value = null
    locaux.value = []
    try {
      signalees.clear()
      courante.value = await outils.api.lireConversation({ id })
      sujet.value = sujetConnu ?? sujetPage()
      precedente.value = null
      suivreEnregistrements(false)
      vue.value = 'conversation'
      if (masseEnCours()) void suivreMasse()
    } catch (e) {
      courante.value = null
      // Un délai dépassé ou un serveur arrêté se disent comme tels ; toute autre raison de ne pas ouvrir : la conversation est introuvable.
      const code = codeDeErreurFetch(e)
      erreur.value = code === 'api_delai' || code === 'api_indisponible' ? code : 'objet_introuvable'
    } finally {
      chargement.value = false
      memoriser()
    }
  }

  const nouvelle = async (): Promise<void> => {
    erreur.value = null
    locaux.value = []
    degrade.value = false
    try {
      const c = await outils.api.creerConversation()
      await choisir(c.id)
      await listerConversations()
    } catch (e) {
      erreur.value = codeDeErreurFetch(e)
    }
  }

  const supprimer = async (id: string): Promise<void> => {
    try {
      await outils.api.supprimerConversation({ id })
      if (precedente.value?.id === id) precedente.value = null
      if (courante.value?.id === id) {
        courante.value = null
        sujet.value = null
        memoriser()
      }
      await listerConversations()
    } catch (e) {
      erreur.value = codeDeErreurFetch(e)
    }
  }

  /** Reprise : le navigateur a perdu le flux, le serveur mène le tour à son terme ; on relit jusqu'à ce qu'il soit fini. */
  const reprendre = async (): Promise<void> => {
    for (let i = 0; i < 60; i++) {
      await recharger()
      if (courante.value?.enCours !== true) return
      await pause(3000)
    }
  }

  /** Ajoute un bloc à la dernière réponse locale de l'assistant, ou en ouvre une. */
  const ajouterBloc = (bloc: BlocChat, vus: readonly string[]): void => {
    const dernier = locaux.value.at(-1)
    if (dernier?.role === 'assistant') locaux.value = [...locaux.value.slice(0, -1), { ...dernier, blocs: [...dernier.blocs, bloc] }]
    else locaux.value = [...locaux.value, { role: 'assistant', date: new Date().toISOString(), texte: '', outils: [...vus], blocs: [bloc], coupee: false }]
  }

  const appliquer = (e: EvenementFlux, vus: string[]): void => {
    if (e.type === 'outil') {
      if (e.statut === 'en_cours') outil.value = e.nom
      else {
        outil.value = null
        if (!vus.includes(e.nom)) vus.push(e.nom)
      }
    } else if (e.type === 'texte') {
      locaux.value = [...locaux.value, { role: 'assistant', date: new Date().toISOString(), texte: e.fragment, outils: [...vus], blocs: [], coupee: false }]
      vus.length = 0
    } else if (e.type === 'erreur') {
      erreur.value = e.code
      detailErreur.value = e.parametres === undefined ? null : { code: e.code, parametres: e.parametres }
    } else if (e.type === 'fin') degrade.value = e.degrade
    else {
      const bloc = blocDeEvenement(e)
      if (bloc !== undefined) ajouterBloc(bloc, vus)
    }
  }

  /** Lit la réponse du serveur (flux ou texte d'un bloc) et applique chaque événement. */
  const consommer = async (r: Response, vus: string[]): Promise<void> => {
    const analyse = creerAnalyseurSse()
    if (r.body === null) {
      for (const e of analyse(await r.text() + '\n\n')) appliquer(e, vus)
      return
    }
    const lecteur = r.body.getReader()
    const decodeur = new TextDecoder()
    for (;;) {
      const lu = await lecteur.read()
      if (lu.done) break
      for (const e of analyse(decodeur.decode(lu.value, { stream: true }))) appliquer(e, vus)
    }
  }

  /**
   * La page (ou l'objet) a changé : une conversation commencée sur un autre sujet n'est pas reprise sans le dire. Elle est mise de côté
   * (`precedente`) et la prochaine question en crée une nouvelle. Inchangé : tour ou masse en cours, conversation sans message, même sujet, sujet inconnu.
   */
  const surChangementDePage = (): void => {
    const c = courante.value
    if (c === null || enCours.value || masseEnCours()) return
    const page = sujetPage()
    if (sujet.value === null || sujet.value === page) return
    if (c.messages.length === 0) {
      sujet.value = page
      return
    }
    precedente.value = { id: c.id, titre: c.titre, sujet: sujet.value }
    courante.value = null
    sujet.value = null
    locaux.value = []
    memoriser()
  }

  const envoyer = async (texte: string, reponse?: { correspondance: string; choix: ChoixCorrespondanceApi }, reponseQuestion?: ReponseQuestionApi): Promise<void> => {
    const t = texte.trim()
    if (t === '' || enCours.value || !actif.value) return
    erreur.value = null
    detailErreur.value = null
    degrade.value = false
    surChangementDePage()
    if (courante.value === null) await nouvelle()
    const conversation = courante.value
    if (conversation === null) return
    sujet.value = sujetPage()
    precedente.value = null
    enCours.value = true
    locaux.value = [{ role: 'utilisateur', date: new Date().toISOString(), texte: t, fichiers: [], tableauMasque: false }]
    controleur = new AbortController()
    const vus: string[] = []
    try {
      const r = await outils.api.envoyerMessage({ conversation: conversation.id, texte: t, contexte: outils.contexte?.() ?? { page: 'autre' }, ...(reponse === undefined ? {} : { reponse }), ...(reponseQuestion === undefined ? {} : { reponseQuestion }) }, controleur.signal)
      if (!r.ok) {
        erreur.value = await codeDeReponse(r)
        locaux.value = []
        return
      }
      await consommer(r, vus)
    } catch (e) {
      if (controleur.signal.aborted) return
      erreur.value = estDelaiDepasse(e) ? 'api_delai' : 'connexion_perdue'
      enCours.value = false
      await reprendre()
    } finally {
      enCours.value = false
      outil.value = null
    }
    locaux.value = []
    await recharger()
    await listerConversations()
    memoriser()
  }

  /** Réponse cliquée à une question de correspondance : le serveur reçoit le choix (`reponse`), le fil montre `texte` ; le front n'interprète jamais un texte tapé. */
  const repondre = (correspondance: string, choix: ChoixCorrespondanceApi, texte: string): Promise<void> => envoyer(texte, { correspondance, choix })

  /** Réponse cliquée à une question directe sur un tableau (UX-E13-L5) : le serveur reçoit `reponseQuestion` (une clé qu'il a posée), le fil montre `texte`. */
  const repondreQuestion = (reponse: ReponseQuestionApi, texte: string): Promise<void> => envoyer(texte, undefined, reponse)

  const annuler = (): void => controleur?.abort()

  /** Fichiers déposés : un par un (le serveur plafonne le nombre et la taille) ; la conversation est relue après chaque dépôt. */
  const deposant = ref(false)
  const deposer = async (fichiers: readonly File[]): Promise<void> => {
    erreur.value = null
    if (courante.value === null) await nouvelle()
    const id = courante.value?.id
    if (id === undefined) return
    deposant.value = true
    try {
      for (const f of fichiers) {
        try {
          await outils.api.deposerFichierChat({ conversation: id, nom: f.name, contenuBase64: base64(new Uint8Array(await f.arrayBuffer())) })
        } catch (e) {
          erreur.value = codeDeErreurFetch(e)
          break
        }
      }
    } finally {
      deposant.value = false
      await recharger()
    }
  }

  /** § 22 : retire un fichier de la conversation (le serveur efface les octets et annule ce qui en vient) ; relit la conversation pour afficher « fichier retiré ». */
  const retirer = async (fichier: string): Promise<boolean> => {
    if (courante.value === null) return false
    erreur.value = null
    try {
      await outils.api.retirerFichierChat({ conversation: courante.value.id, fichier })
      await recharger()
      return true
    } catch (e) {
      erreur.value = codeDeErreurFetch(e)
      return false
    }
  }

  const agirSurProposition = async (id: string, agir: (e: { conversation: string; proposition: string }) => Promise<unknown>, suivre = false): Promise<boolean> => {
    if (courante.value === null || occupees.value.includes(id)) return false
    erreur.value = null
    occupees.value = [...occupees.value, id]
    if (suivre) void suivreMasse(() => occupees.value.includes(id))
    try {
      await agir({ conversation: courante.value.id, proposition: id })
      return true
    } catch (e) {
      erreur.value = codeDeErreurFetch(e)
      return false
    } finally {
      occupees.value = occupees.value.filter((x) => x !== id)
      await recharger()
    }
  }
  const confirmer = (id: string, jeton: string): Promise<boolean> => agirSurProposition(id, (e) => outils.api.confirmerProposition({ ...e, jeton }))
  /** « Oui, enregistrer » d'une modification : même jeton, même route que le « oui » tapé (le serveur reconnaît le mot ; le front ne l'interprète pas). */
  const confirmerModification = (id: string, jeton: string): Promise<boolean> => agirSurProposition(id, (e) => outils.api.confirmerModification({ ...e, jeton }))
  /** « Oui, appliquer les n lignes » : même jeton que le « oui » tapé ; le serveur applique par paquets, la session relit la progression. */
  const confirmerCommande = (id: string, jeton: string): Promise<boolean> => agirSurProposition(id, (e) => outils.api.confirmerCommande({ ...e, jeton }))
  const confirmerMasse = (id: string, jeton: string): Promise<boolean> => agirSurProposition(id, (e) => outils.api.confirmerMasse({ ...e, jeton }), true)
  /** « Reprendre » une application interrompue : le serveur rejoue les lignes non tentées (les mêmes lignes, les mêmes valeurs). */
  const reprendreMasse = (id: string): Promise<boolean> => agirSurProposition(id, (e) => outils.api.reprendreMasse(e), true)
  /** « Arrêter » une application en cours : le serveur s'arrête à la fin du paquet en cours (`arretDemande`), les lignes faites restent faites. Le geste est servi (`gestes.arreter`). */
  const arreterMasse = (id: string): Promise<boolean> => agirSurProposition(id, (e) => outils.api.arreterMasse(e), true)
  const annulerProposition = (id: string): Promise<boolean> => agirSurProposition(id, (e) => outils.api.annulerProposition(e))

  /**
   * Conversation à rouvrir d'office : la mémorisée si elle est vide ou si son sujet est celui de la page ; sinon panneau vide, la mémorisée devient
   * `precedente` (annoncée par le panneau). Sans mémo (autre onglet, première ouverture, stockage d'onglet présent), panneau vide : on ne reprend jamais la conversation d'un autre onglet.
   */
  const rouvrirOuVider = async (memo: { conversation: string | null; sujet?: string }): Promise<void> => {
    const memorisee = memo.conversation === null ? undefined : conversations.value.find((c) => c.id === memo.conversation)
    if (memorisee !== undefined) {
      if (memo.sujet !== undefined && memo.sujet !== sujetPage() && memorisee.messages > 0) {
        precedente.value = { id: memorisee.id, titre: memorisee.titre, sujet: memo.sujet }
        return
      }
      await choisir(memorisee.id, memo.sujet)
    } else if (outils.stockage === undefined && conversations.value[0] !== undefined) await choisir(conversations.value[0].id) // sans stockage d'onglet, on ne sait rien de l'onglet : comme avant
  }

  const ouvrir = async (): Promise<void> => {
    const memo = lireEtatPanneau(outils.stockage)
    ouvert.value = true
    memoriser()
    if (etat.value === null) await chargerEtat()
    await listerConversations()
    if (courante.value !== null) return
    if (precedente.value !== null && conversations.value.some((c) => c.id === precedente.value?.id)) return
    await rouvrirOuVider(memo)
  }
  /** « Reprendre la conversation précédente » du bandeau : rouvre celle qu'on avait mise de côté. */
  const reprendrePrecedente = async (): Promise<void> => {
    if (precedente.value !== null) await choisir(precedente.value.id)
  }
  const fermer = (): void => {
    ouvert.value = false
    memoriser()
  }
  const basculer = async (): Promise<void> => (ouvert.value ? fermer() : ouvrir())

  /** Texte de la saisie du panneau (partagé : un bouton de page peut le préparer) et demande de focus (compteur, lu par le panneau). */
  const brouillon = ref('')
  const preparee = ref(false)
  const demandeFocus = ref(0)
  /**
   * Prépare une demande **sans l'envoyer** (UX-E13-L3, F07) : ouvre le panneau, place le texte dans la saisie et demande le focus. L'utilisateur relit,
   * modifie, puis envoie : aucun appel au modèle ne part d'ici.
   */
  const preparer = async (texte: string): Promise<void> => {
    brouillon.value = texte
    preparee.value = true
    if (!ouvert.value) await ouvrir()
    vue.value = 'conversation'
    demandeFocus.value += 1
  }

  /** À appeler une fois côté navigateur : relit l'état mémorisé (ouvert, dernière conversation) et le serveur. */
  const initialiser = async (): Promise<void> => {
    const memo = lireEtatPanneau(outils.stockage)
    await chargerEtat()
    if (memo.ouvert) {
      ouvert.value = true
      await listerConversations()
      await rouvrirOuVider(memo)
      if (courante.value?.enCours === true) void reprendre()
    }
  }

  return {
    etat, actif, ouvert, vue, conversations, courante, messages, enCours, outil, erreur, parametresErreur, degrade, chargement,
    deposant, deposer, retirer, occupees, confirmer, confirmerModification, confirmerCommande, confirmerMasse, reprendreMasse, arreterMasse, annulerProposition,
    sujet, precedente, surChangementDePage, reprendrePrecedente,
    brouillon, preparee, demandeFocus, preparer, initialiser, ouvrir, fermer, basculer, nouvelle, choisir, supprimer, envoyer, repondre, repondreQuestion, annuler, recharger, reprendre, listerConversations,
  }
}

export type SessionChat = ReturnType<typeof creerSessionChat>

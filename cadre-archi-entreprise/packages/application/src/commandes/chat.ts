import { ConvId, err, ok, type AppelOutil, type BlocChat, type CodeActionChat, type ContextePage, type Conversation, type ExtraitAppui, type Instant, type MessageChat, type Proposition, type Result, type Role } from '@cadre/domaine'
import { estAcquiescement, propositionAConfirmer } from '../chat/acquiescement.ts'
import { construireContexte } from '../chat/contexte.ts'
import { blocPage, pageCourante, revaliderContexte, type ContextePageEntree } from '../chat/contexte-page.ts'
import { resumeTypesCreables } from '../chat/creation.ts'
import type { DepsChat } from '../chat/deps.ts'
import { LIMITES_CHAT } from '../chat/limites.ts'
import type { ReponseQuestion } from '../chat/tableau/schemas.ts'
import { correspondancePosee, retenirReponse, reponseTapee, type ReponseCorrespondance } from '../chat/correspondance.ts'
import { carteModele, decrireModele, lireParametre, visibiliteModele } from '../chat/modele/decrire-modele.ts'
import { libelleValeur } from '../chat/modele/libelles-modele.ts'
import { definitionModele, plafonnerResultat, type CasOutils, type Registre } from '../chat/registre.ts'
import type { OutilChat, SortieOutilChat } from '../chat/outils-chat.ts'
import type { ResultatOutilModele } from '../ports/conversation.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { tableauDepuisTexte } from '../chat/tableau/texte.ts'
import { ouvreDegrade, suffixeHttp } from './appel-assistant.ts'
import { appelerTour } from './appel-conversation.ts'
import { validation, type ErreurCommande } from './commun.ts'
import { avecVerrou } from './verrou.ts'

export type { DepsChat } from '../chat/deps.ts'

const indisponible = (): ErreurCommande => validation('chat', 'non_configure')

const cleVerrou = (id: string): string => `chat:${id}`

/** Un message qui porte un tableau est marqué (`tableau` non nul) : il est masqué dans la copie du modèle (A9) et le client affiche « non transmis à l'assistant ». La lecture (`TAB-n`) n'existe pas encore : `TAB-0` dit seulement « un tableau collé ». */
const TABLEAU_COLLE = 'TAB-0'

/** Relit la conversation sous le verrou de conversation, applique `f`, écrit : aucune écriture ne se perd entre le tour en cours, un dépôt ou une confirmation. */
export const majConversation = async (
  deps: DepsChat, proprietaire: string, id: string, f: (c: Conversation) => Result<Conversation, ErreurCommande>,
): Promise<Result<Conversation, ErreurCommande>> => {
  const depot = deps.conversations
  if (depot === undefined) return err(indisponible())
  return avecVerrou(cleVerrou(id), async () => {
    const lue = await depot.lire(proprietaire, id)
    if (lue === undefined) return err({ code: 'objet_introuvable', id })
    const suite = f(lue)
    if (!suite.ok) return suite
    await depot.ecrire(suite.valeur)
    return suite
  })
}

/** Un tour est « en cours » tant que son début est récent : au-delà, il est considéré comme mort (reprise). */
export const tourEnCours = (c: Conversation, maintenant: Instant): boolean =>
  c.enCours !== null && Date.parse(maintenant) - Date.parse(c.enCours) < LIMITES_CHAT.tourPerimeMin * 60_000

const instantMoinsJours = (maintenant: Instant, jours: number): Instant => new Date(Date.parse(maintenant) - jours * 86_400_000).toISOString()

/** Crée une conversation vide pour l'utilisateur ; purge au passage les conversations expirées. */
export const creerConversation =
  (deps: DepsChat) =>
  async (): Promise<Result<Conversation, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerConversation')
    if (!acces.ok) return acces
    const depot = deps.conversations
    if (depot === undefined) return err(indisponible())
    const maintenant = deps.horloge.maintenant()
    await depot.purger(instantMoinsJours(maintenant, deps.chat?.conservationJours ?? LIMITES_CHAT.conservationJours))
    // Plafond atteint : la plus ancienne conversation de la personne cède la place (décision du 15 décembre, remplace le refus `trop_de_conversations`).
    const existantes = await depot.lister(acces.valeur.id)
    if (existantes.length >= LIMITES_CHAT.conversations) {
      const aSupprimer = [...existantes].sort((a, b) => a.creeLe.localeCompare(b.creeLe) || a.id.localeCompare(b.id)).slice(0, existantes.length - LIMITES_CHAT.conversations + 1)
      for (const ancienne of aSupprimer) await avecVerrou(cleVerrou(ancienne.id), () => depot.supprimer(acces.valeur.id, ancienne.id))
    }
    return ok(await depot.creer(acces.valeur.id, maintenant))
  }

/** Supprime la conversation de l'utilisateur et ses fichiers ; celle d'un autre est « introuvable ». */
export const supprimerConversation =
  (deps: DepsChat) =>
  async (entree: { id: string }): Promise<Result<null, ErreurCommande>> => {
    const acces = autoriser(deps, 'supprimerConversation', entree.id)
    if (!acces.ok) return acces
    const id = ConvId.safeParse(entree.id)
    if (!id.success) return err(validation('id', 'id_invalide'))
    const depot = deps.conversations
    if (depot === undefined) return err(indisponible())
    const supprimee = await avecVerrou(cleVerrou(id.data), () => depot.supprimer(acces.valeur.id, id.data))
    return supprimee ? ok(null) : err({ code: 'objet_introuvable', id: entree.id })
  }

// --- Envoyer un message -----------------------------------------------------------------------------------------

/** Événements du flux de réponse : jamais le contenu d'un outil, seulement son nom et son état. */
export type EvenementChat =
  | { readonly type: 'debut'; readonly conversation: string }
  | { readonly type: 'outil'; readonly nom: string; readonly statut: 'en_cours' | 'ok' | 'erreur' | 'refuse' }
  | { readonly type: 'texte'; readonly fragment: string }
  /** `extrait` et `groupes` (UX-E13-L3) : l'extrait de la source qui motive la question, les choix regroupés ; nuls ou vides sans source. */
  | { readonly type: 'question'; readonly question: string; readonly choix: readonly string[]; readonly extrait: ExtraitAppui | null; readonly groupes: readonly { readonly libelle: string; readonly choix: readonly string[] }[] }
  | { readonly type: 'proposition'; readonly proposition: string }
  /** Une saisie confirmée a été exécutée : le bloc `resultat` est rangé, la fiche ouverte sur l'objet se relit (UX-E13-L1). */
  | { readonly type: 'resultat'; readonly proposition: string }
  /** Une valeur inconnue a ouvert une question de correspondance (`COR-n`) : le bloc est rangé, le tour s'arrête (UX-E13-L2). */
  | { readonly type: 'correspondance'; readonly correspondance: string }
  /** Un geste proposé par le code (UX-E13-L3) : `ouvrir_qualification` sur l'initiative `objet`. */
  | { readonly type: 'action'; readonly code: CodeActionChat; readonly objet: string }
  /** Une question directe a été posée sur un tableau (UX-E13-L5) : `question` est un `QST-n` de `ConversationVue.questions`, le bloc est rangé, le tour s'arrête. */
  | { readonly type: 'question_tableau'; readonly lecture: string; readonly question: string }
  /** UX-E13-L6 : progression de la lecture d'un tableau (« Lecture du tableau : 300 / 2 000 lignes ») ; le flux reste vivant, la conversation se relit si le BFF coupe. */
  | { readonly type: 'progression'; readonly lecture: string; readonly lues: number; readonly total: number }
  /** UX-E13-L6 (§ 22) : le fichier d'une lecture en cours a été retiré ; la lecture est arrêtée, plus aucun paquet n'est lancé et aucune proposition n'est rangée. */
  | { readonly type: 'fichier_retire'; readonly fichier: string }
  | { readonly type: 'fin'; readonly degrade: boolean }
  /** `parametres` : paramètres du texte de l'erreur (ex. `segment_trop_grand { nombre, plafond }`), absents le plus souvent. */
  | { readonly type: 'erreur'; readonly code: string; readonly parametres?: Readonly<Record<string, string | number>> }
export type Emetteur = (evenement: EvenementChat) => void

/** Journal d'exploitation d'une réponse de correspondance : des faits, jamais le brut, le code ni le libellé (sécurité). */
const journaliserCorrespondance = (deps: DepsChat, r: { famille: string; statut: string }, canal: 'bouton' | 'saisie'): void => {
  try {
    deps.diagnostic?.({ evenement: 'chat_correspondance', famille: r.famille, statut: r.statut, canal })
  } catch {
    // Le diagnostic ne coupe jamais un tour.
  }
}

/** La réponse tapée par l'utilisateur à la dernière question de correspondance, si le **code** la reconnaît ; les libellés viennent du paramétrage. */
const reponseTapeeDe = async (deps: DepsChat, utilisateur: { id: string; roles: readonly Role[] }, conversation: Conversation, texte: string): Promise<ReponseCorrespondance | undefined> => {
  const posee = correspondancePosee(conversation)
  if (posee === undefined) return undefined
  const liste = posee.parametre === null ? [] : await lireParametre({ ...deps, visibilite: visibiliteModele(deps, utilisateur) }, posee.parametre)
  return reponseTapee(texte, conversation, (_champ, code) => liste.find((v) => v.code === code)?.libelle ?? libelleValeur(code))
}

/** Genre d'une proposition (la collecte et la création alignée suivent la création, comme avant L4). */
export type GenreProposition = 'creation' | 'modification' | 'masse' | 'commande'
export const genreDe = (p: Pick<Proposition, 'modification' | 'masse' | 'commande'>): GenreProposition => (p.commande !== null ? 'commande' : p.masse !== null ? 'masse' : p.modification !== null ? 'modification' : 'creation')

/**
 * Confirmation d'une proposition en attente par le **code** (le « oui » tapé, `estAcquiescement`) : le modèle n'est pas appelé. La
 * composition fournit la confirmation de la création ou de la modification, selon le genre de la proposition.
 */
export type ConfirmerEnAttente = (entree: { conversation: string; proposition: string; jeton: string; genre: GenreProposition }) => Promise<Result<{ readonly statut: Proposition['statut'] }, ErreurCommande>>

/** Ressources d'un tour : registre d'outils de lecture, outils propres au chat (`extras`) et confirmation par le « oui » tapé. */
export type RessourcesChat = {
  registre: Registre
  extras?: readonly OutilChat[]
  confirmer?: ConfirmerEnAttente
  /** Use cases de lecture composés pour l'identité de la requête : revalidation du contexte de page (F01). Sans eux, tout contexte envoyé est ignoré. */
  contexte?: Pick<CasOutils, 'lireFiche' | 'listerObjets'>
}

export type TourPret = { executer(emettre: Emetteur): Promise<{ degrade: boolean }> }

const titreDe = (texte: string): string => texte.replaceAll(/\s+/g, ' ').trim().slice(0, 60)

/** Arguments d'un appel gardés dans la conversation : plafonnés (ils viennent du modèle). */
const appelStocke = (a: { id: string; nom: string; entree: unknown }): AppelOutil => {
  let brut = ''
  try {
    brut = JSON.stringify(a.entree) ?? ''
  } catch {
    brut = ''
  }
  return { id: a.id.slice(0, 80), nom: a.nom.slice(0, 64), entree: brut.length > 4000 ? { tronque: true } : (a.entree ?? null) }
}

const erreurOutil = (code: string): SortieOutilChat => ({ contenu: JSON.stringify({ ok: false, erreur: { code } }), erreur: true })

type EntreeEnvoi = { conversation: string; texte: string; reponse?: ReponseCorrespondance | undefined; reponseQuestion?: ReponseQuestion | undefined }

/** Valide l'identifiant, le texte (non vide, borné) et l'exclusivité des deux sortes de réponse. */
const validerEnvoi = (entree: EntreeEnvoi): Result<{ id: ConvId; texte: string }, ErreurCommande> => {
  const id = ConvId.safeParse(entree.conversation)
  if (!id.success) return err(validation('conversation', 'id_invalide'))
  const texte = entree.texte.trim()
  if (texte === '') return err(validation('texte', 'vide'))
  if (texte.length > LIMITES_CHAT.messageCaracteres) return err(validation('texte', 'trop_long'))
  // UX-E13-L5 : la réponse à une question de tableau (`reponseQuestion`) est exclusive de la réponse de correspondance (`reponse`). Elle est
  // retenue avec le message, sous le verrou (comme `retenirReponse`), et toute clé qui n'est pas un choix de la question est refusée (`choix_invalide`).
  if (entree.reponseQuestion !== undefined && entree.reponse !== undefined) return err(validation('reponseQuestion', 'reponse_exclusive'))
  return ok({ id: id.data, texte })
}

/** Retient la réponse à une question de correspondance ; un clic invalide est refusé, une saisie reconnue à tort est ignorée. */
const retenirCorrespondance = (
  c: Conversation, reponse: ReponseCorrespondance | undefined, cliquee: boolean,
): Result<{ correspondances: Conversation['correspondances']; retenue: { famille: string; statut: string } | undefined }, ErreurCommande> => {
  const inchangee = ok({ correspondances: c.correspondances, retenue: undefined })
  if (reponse === undefined) return inchangee
  const cible = c.correspondances.find((x) => x.id === reponse.correspondance)
  const r = cible === undefined ? err(validation('reponse', 'correspondance_invalide')) : retenirReponse(cible, reponse.choix)
  if (r.ok) return ok({ correspondances: c.correspondances.map((x) => (x.id === r.valeur.id ? r.valeur : x)), retenue: { famille: r.valeur.famille, statut: r.valeur.statut } })
  return cliquee ? r : inchangee
}

/** Retient la clé choisie pour une question de tableau : question connue, pas encore répondue, choix proposé. */
const retenirReponseTableau = (c: Conversation, rq: ReponseQuestion | undefined): Result<Conversation['tableaux'], ErreurCommande> => {
  if (rq === undefined) return ok(c.tableaux)
  const { lecture, question, choix } = rq
  const t = c.tableaux.find((x) => x.id === lecture)
  const q = t?.questions.find((x) => x.id === question)
  if (t === undefined || q === undefined) return err(validation('reponseQuestion', 'question_inconnue'))
  if (q.reponse !== null) return err(validation('reponseQuestion', 'deja_repondue'))
  if (!q.choix.some((x) => x.cle === choix)) return err(validation('reponseQuestion', 'choix_invalide'))
  return ok(c.tableaux.map((x) => (x.id === t.id ? { ...x, questions: x.questions.map((y) => (y.id === q.id ? { ...y, reponse: choix } : y)) } : x)))
}

/**
 * Envoie un message de l'utilisateur et mène le tour de l'assistant : appels du modèle et exécution des outils, jusqu'à une réponse
 * finale. **En deux temps** : `envoyerMessage` contrôle tout (rôle, propriétaire, plafonds, verrou de tour) et enregistre le message ;
 * `executer` mène le tour en émettant des événements. L'appelant peut ainsi répondre en JSON classique à une erreur avant le flux.
 * Le tour va toujours à son terme et est enregistré à chaque étape, même si plus personne n'écoute (reprise).
 */
export const envoyerMessage =
  (deps: DepsChat, ressources: RessourcesChat) =>
  async (entree: { conversation: string; texte: string; contexte?: ContextePageEntree | undefined; reponse?: ReponseCorrespondance | undefined; reponseQuestion?: ReponseQuestion | undefined }): Promise<Result<TourPret, ErreurCommande>> => {
    const acces = autoriser(deps, 'envoyerMessage', entree.conversation)
    if (!acces.ok) return acces
    const utilisateur = acces.valeur
    const depot = deps.conversations
    if (depot === undefined) return err(indisponible())
    const valide = validerEnvoi(entree)
    if (!valide.ok) return valide
    const { id, texte } = valide.valeur
    const lue = await depot.lire(utilisateur.id, id)
    if (lue === undefined) return err({ code: 'objet_introuvable', id: entree.conversation })

    if (deps.conversationnel?.actif !== true) {
      return ok({ executer: async (emettre) => { emettre({ type: 'fin', degrade: true }); return { degrade: true } } })
    }
    const maintenant = deps.horloge.maintenant()
    // Réponse à une question de correspondance (F04) : cliquée (`reponse`, refusée si invalide) ou tapée et reconnue par le **code** (liste fermée).
    const cliquee = entree.reponse !== undefined
    const reponse = entree.reponse ?? await reponseTapeeDe(deps, utilisateur, lue, texte)
    let retenue: { famille: string; statut: string } | undefined
    // Le contexte envoyé par la page est revalidé par le serveur avec l'identité de l'utilisateur ; un contexte invalide n'est jamais une erreur.
    const contexte: ContextePage | null = ressources.contexte === undefined
      ? (entree.contexte === undefined ? null : { page: 'ignore' })
      : await revaliderContexte(ressources.contexte, deps, entree.contexte)
    const posee = await majConversation(deps, utilisateur.id, id, (c) => {
      if (tourEnCours(c, maintenant)) return err({ code: 'etat_incompatible', id: c.id, statut: 'tour_en_cours' })
      if (c.messages.filter((m) => m.role === 'utilisateur').length >= LIMITES_CHAT.messagesUtilisateur) return err(validation('conversation', 'trop_de_messages'))
      // Le choix est retenu par le code, avec le message, sous le verrou : la question ne peut pas être retenue deux fois.
      const choix = retenirCorrespondance(c, reponse, cliquee)
      if (!choix.ok) return choix
      if (choix.valeur.retenue !== undefined) retenue = choix.valeur.retenue
      // UX-E13-L5 : la réponse à une question de tableau est une **clé** posée par le code ; retenue sous le verrou, une seule fois.
      const tableaux = retenirReponseTableau(c, entree.reponseQuestion)
      if (!tableaux.ok) return tableaux
      return ok({
        ...c, tableaux: tableaux.valeur, enCours: maintenant, modifieLe: maintenant, titre: c.titre === '' ? titreDe(texte) : c.titre, correspondances: choix.valeur.correspondances,
        messages: [...c.messages, { role: 'utilisateur', date: maintenant, texte, fichiers: [], contexte, tableau: tableauDepuisTexte(texte) === null ? null : TABLEAU_COLLE }],
      })
    })
    if (!posee.ok) return posee
    if (retenue !== undefined) journaliserCorrespondance(deps, retenue, cliquee ? 'bouton' : 'saisie')

    return ok({
      executer: async (emettre) => {
        const dire: Emetteur = (e) => {
          try {
            emettre(e)
          } catch {
            // Le client est parti : le tour continue, son résultat est enregistré.
          }
        }
        // Réponse cliquée à une question de tableau : le code relance lui-même la préparation (aucun appel au modèle).
        if (entree.reponseQuestion !== undefined) return relancerTableau(deps, ressources, utilisateur, posee.valeur, entree.reponseQuestion.lecture, dire)
        // Un mot qui répond à la question posée n'est pas un « oui » à une proposition.
        const aConfirmer = ressources.confirmer !== undefined && retenue === undefined && estAcquiescement(texte) ? propositionAConfirmer(posee.valeur) : undefined
        if (aConfirmer !== undefined && ressources.confirmer !== undefined) return confirmerParLeCode(deps, ressources.confirmer, utilisateur, posee.valeur, aConfirmer, dire)
        return mener(deps, ressources, utilisateur, posee.valeur, dire)
      },
    })
  }

/**
 * Le « oui » tapé confirme la proposition par le **code** : le modèle n'est pas appelé. Le résultat est un bloc `resultat` posé par le code
 * (RG-CNF-02) ; une confirmation refusée sans changer l'état de la proposition (jeton, rôle, expiration) est une erreur du flux.
 */
const confirmerParLeCode = async (
  deps: DepsChat, confirmer: ConfirmerEnAttente, utilisateur: { id: string }, conv: Conversation, p: Proposition, dire: Emetteur,
): Promise<{ degrade: boolean }> => {
  dire({ type: 'debut', conversation: conv.id })
  try {
    const r = await confirmer({ conversation: conv.id, proposition: p.id, jeton: p.jeton, genre: genreDe(p) })
    if (r.ok) {
      const date = deps.horloge.maintenant()
      await majConversation(deps, utilisateur.id, conv.id, (c) => ok({ ...c, messages: [...c.messages, { role: 'assistant', date, texte: '', appels: [], blocs: [{ type: 'resultat', proposition: p.id }], coupee: false }] }))
      dire({ type: 'resultat', proposition: p.id })
    } else dire({ type: 'erreur', code: r.erreur.code })
  } catch {
    dire({ type: 'erreur', code: 'erreur_interne' })
  } finally {
    await majConversation(deps, utilisateur.id, conv.id, (c) => ok({ ...c, enCours: null, modifieLe: deps.horloge.maintenant() }))
    dire({ type: 'fin', degrade: false })
  }
  return { degrade: false }
}

/** Relance `preparer_masse_source` sur la lecture dont une question vient d'être répondue : même calcul, réponses retenues, sans modèle. */
const relancerTableau = async (
  deps: DepsChat, ressources: RessourcesChat, utilisateur: { id: string; roles: readonly Role[] }, conv: Conversation, lecture: string, dire: Emetteur,
): Promise<{ degrade: boolean }> => {
  dire({ type: 'debut', conversation: conv.id })
  try {
    const outil = (ressources.extras ?? []).find((o) => o.nom === 'preparer_masse_source' && PERMISSIONS[o.action].some((r) => utilisateur.roles.includes(r)))
    if (outil === undefined) {
      dire({ type: 'erreur', code: 'outil_indisponible' })
      return { degrade: false }
    }
    const sortie = await outil.executer({ deps, utilisateur: utilisateur as never, conversation: conv, donneesLues: conv.fichiers.length > 0 }, { source: { genre: 'texte_colle', message: 0 }, lecture })
    const date = deps.horloge.maintenant()
    const blocs = sortie.blocs ?? []
    await majConversation(deps, utilisateur.id, conv.id, (c) => ok({
      ...(sortie.transformer === undefined ? c : sortie.transformer(c)),
      messages: [...(sortie.transformer === undefined ? c : sortie.transformer(c)).messages, { role: 'assistant', date, texte: '', appels: [], blocs: [...blocs], coupee: false }],
    }))
    for (const b of blocs) dire(evenementDeBloc(b))
    if (sortie.erreur) {
      const code = (JSON.parse(sortie.contenu) as { erreur?: { code?: string } }).erreur?.code ?? 'erreur_interne'
      dire({ type: 'erreur', code })
    }
  } catch {
    dire({ type: 'erreur', code: 'erreur_interne' })
  } finally {
    await majConversation(deps, utilisateur.id, conv.id, (c) => ok({ ...c, enCours: null, modifieLe: deps.horloge.maintenant() }))
    dire({ type: 'fin', degrade: false })
  }
  return { degrade: false }
}

const evenementDeBloc = (b: BlocChat): EvenementChat => {
  if (b.type === 'question') return { type: 'question', question: b.question, choix: b.choix, extrait: b.extrait, groupes: b.groupes }
  if (b.type === 'action') return { type: 'action', code: b.code, objet: b.objet }
  if (b.type === 'correspondance') return { type: 'correspondance', correspondance: b.correspondance }
  if (b.type === 'question_tableau') return { type: 'question_tableau', lecture: b.lecture, question: b.question }
  return b.type === 'resultat' ? { type: 'resultat', proposition: b.proposition } : { type: 'proposition', proposition: b.proposition }
}

/**
 * Rejeu du 15 décembre : le modèle de création d'une initiative et d'une application est donné d'avance (champs obligatoires, valeurs permises), pour qu'il pose la bonne question
 * au lieu de proposer une carte incomplète. Dérivé de `decrireModele` (même source que `decrire_type`), jamais recopié ; les autres types passent encore par `decrire_type`.
 */
const modeleDeCreation = async (deps: DepsChat, utilisateur: { id: string; roles: readonly Role[] }): Promise<string> => {
  const lignes: string[] = ['Modèle de création (champ* = obligatoire ; valeurs permises entre crochets ; demande à l\'utilisateur ce qui manque, n\'invente jamais une valeur) :']
  for (const type of ['initiative', 'application'] as const) {
    const d = (await decrireModele({ ...deps, visibilite: visibiliteModele(deps, utilisateur) }, { niveau: 'type', type })).types[0]
    if (d === undefined) continue
    const champs = d.creation.map((c) => {
      const valeurs = c.valeurs === null || c.valeurs.length === 0 ? '' : ` [${c.valeurs.slice(0, 12).map((v) => v.libelle).join(' | ')}]`
      return `${c.libelle}${c.creation?.obligatoire === true ? '*' : ''}${valeurs}`
    })
    lignes.push(`- ${d.libelle} : ${champs.join(' ; ')}`)
  }
  return lignes.join('\n').slice(0, 2400)
}

/** Types créables (si l'outil est offert) et carte du modèle de données (si `proposer_modification` l'est), 6 000 caractères au plus. */
const complementContexte = async (deps: DepsChat, utilisateur: { id: string; roles: readonly Role[] }, extras: readonly OutilChat[]): Promise<string | undefined> => {
  const parties: string[] = []
  if (extras.some((o) => o.nom === 'proposer_creation')) {
    parties.push(resumeTypesCreables())
    parties.push(await modeleDeCreation(deps, utilisateur))
  }
  if (extras.some((o) => o.nom === 'proposer_modification' || o.nom === 'remplir_depuis_source')) {
    parties.push(carteModele(await decrireModele({ ...deps, visibilite: visibiliteModele(deps, utilisateur) }, { niveau: 'carte' })))
  }
  return parties.length === 0 ? undefined : parties.join('\n').slice(0, 9000)
}

type UtilisateurChat = { id: string; roles: readonly Role[] }
type AppelModele = { id: string; nom: string; entree: unknown; illisible?: boolean | undefined }

/** Exécute un appel d'outil (registre ou outil complémentaire) ; `donneesLues` devient vrai dès qu'une lecture du registre réussit. */
const executerAppel = async (
  deps: DepsChat, registre: Registre, extras: readonly OutilChat[], utilisateur: UtilisateurChat, conv: Conversation, appel: AppelModele, donneesLues: boolean,
): Promise<{ sortie: SortieOutilChat; refus: boolean; donneesLues: boolean }> => {
  if (appel.illisible === true) return { sortie: erreurOutil('entree_illisible'), refus: false, donneesLues }
  const extra = extras.find((o) => o.nom === appel.nom)
  if (extra === undefined) {
    const o = await registre.executer(appel.nom, appel.entree)
    return { sortie: { contenu: o.contenu, erreur: !o.ok }, refus: o.code === 'non_autorise', donneesLues: donneesLues || o.ok }
  }
  const lu = extra.entree.safeParse(appel.entree)
  if (!lu.success) return { sortie: erreurOutil('entree_invalide'), refus: false, donneesLues }
  const sortie = await extra.executer({ deps, utilisateur: { id: utilisateur.id, roles: utilisateur.roles }, conversation: conv, donneesLues }, lu.data).catch(() => erreurOutil('erreur_interne'))
  return { sortie, refus: false, donneesLues }
}

const statutAppel = (refus: boolean, sortie: SortieOutilChat): 'refuse' | 'erreur' | 'ok' => {
  if (refus) return 'refuse'
  return sortie.erreur ? 'erreur' : 'ok'
}

/** Le diagnostic ne coupe jamais un tour. */
const diagnostiquerOutil = (deps: DepsChat, outil: string, dureeMs: number, statut: 'refuse' | 'erreur' | 'ok'): void => {
  try {
    deps.diagnostic?.({ evenement: 'chat_outil', outil, dureeMs, statut })
  } catch {
    // Le diagnostic ne coupe jamais un tour.
  }
}

/** Outils de découverte (chercher l'opération à appeler) : gratuits, ils ne comptent pas dans le plafond d'appels. */
const OUTILS_DECOUVERTE: readonly string[] = ['chercher_operation']

type LotAppels = {
  resultats: ResultatOutilModele[]
  blocs: BlocChat[]
  transformations: ((c: Conversation) => Conversation)[]
  arreter: boolean
  appelsTotal: number
  donneesLues: boolean
}

/** Exécute les appels d'outils d'un tour, dans l'ordre, jusqu'au plafond d'appels ; émet l'état de chaque outil. */
const executerAppels = async (
  deps: DepsChat, registre: Registre, extras: readonly OutilChat[], utilisateur: UtilisateurChat, conv: Conversation,
  appels: readonly AppelModele[], depart: { appelsTotal: number; donneesLues: boolean }, dire: Emetteur,
): Promise<LotAppels> => {
  const lot: LotAppels = { resultats: [], blocs: [], transformations: [], arreter: false, appelsTotal: depart.appelsTotal, donneesLues: depart.donneesLues }
  for (const appel of appels) {
    if (lot.appelsTotal >= LIMITES_CHAT.appelsOutils) {
      lot.resultats.push({ appel: appel.id, nom: appel.nom, contenu: erreurOutil('plafond_appels').contenu, erreur: true })
      continue
    }
    if (!OUTILS_DECOUVERTE.includes(appel.nom)) lot.appelsTotal++
    dire({ type: 'outil', nom: appel.nom, statut: 'en_cours' })
    const debut = Date.now()
    const fait = await executerAppel(deps, registre, extras, utilisateur, conv, appel, lot.donneesLues)
    const { sortie } = fait
    lot.donneesLues = fait.donneesLues
    lot.resultats.push({ appel: appel.id, nom: appel.nom, contenu: plafonnerResultat(sortie.contenu), erreur: sortie.erreur })
    const statut = statutAppel(fait.refus, sortie)
    diagnostiquerOutil(deps, appel.nom, Date.now() - debut, statut)
    dire({ type: 'outil', nom: appel.nom, statut })
    if (sortie.erreurClient !== undefined) dire({ type: 'erreur', code: sortie.erreurClient.code, parametres: sortie.erreurClient.parametres })
    lot.blocs.push(...(sortie.blocs ?? []))
    if (sortie.transformer !== undefined) lot.transformations.push(sortie.transformer)
    if (sortie.arreter === true) lot.arreter = true
  }
  return lot
}

/** Code d'erreur émis quand le tour du modèle échoue. */
const codeErreurTour = (e: Parameters<typeof ouvreDegrade>[0]): string => (e.code === 'assistant_erreur' ? `assistant_erreur${suffixeHttp(e.statut)}` : e.code)

/** État d'un tour de conversation : la conversation courante (mise à jour après chaque écriture) et les compteurs. */
type EtatMener = { conv: Conversation; appelsTotal: number; donneesLues: boolean }
type ContexteMener = { deps: DepsChat; registre: Registre; extras: readonly OutilChat[]; utilisateur: UtilisateurChat; dire: Emetteur; maj: (f: (c: Conversation) => Conversation) => Promise<void> }

/** Appelle le modèle avec le contexte construit pour la conversation courante. */
const demanderTour = async (m: ContexteMener, conv: Conversation) => {
  const { deps, registre, extras, utilisateur } = m
  const definitions = [...registre.definitions(utilisateur.roles), ...extras.map(definitionModele)]
  const contexte = construireContexte({
    conversation: conv, date: deps.horloge.aujourdhui(), roles: utilisateur.roles,
    outilsCaracteres: JSON.stringify(definitions).length, limiteJetons: deps.chat?.contexteJetons,
    complement: await complementContexte(deps, utilisateur, extras),
    page: blocPage(pageCourante(conv.messages)),
  })
  return appelerTour(deps, utilisateur.id, { objet: conv.id, donnees: contexte.donnees, messages: contexte.messages, outils: definitions })
}

/**
 * Un tour du modèle : appel, texte émis, puis réponse finale ou exécution des outils. Renvoie `suite` s'il faut un nouveau tour, `fin` sinon,
 * `degrade` si le service conversationnel est indisponible.
 */
const jouerTour = async (m: ContexteMener, etat: EtatMener): Promise<'suite' | 'fin' | 'degrade'> => {
  const { deps, registre, extras, utilisateur, dire, maj } = m
  const r = await demanderTour(m, etat.conv)
  if (!r.ok) {
    if (ouvreDegrade(r.erreur)) return 'degrade'
    dire({ type: 'erreur', code: codeErreurTour(r.erreur) })
    return 'fin'
  }
  const t = r.valeur
  const date = deps.horloge.maintenant()
  const texte = t.texte.slice(0, 20_000)
  if (texte.trim() !== '') dire({ type: 'texte', fragment: texte })
  if (t.arret !== 'outils' || t.appels.length === 0) {
    await maj((c) => ({ ...c, messages: [...c.messages, { role: 'assistant', date, texte, appels: [], blocs: [], coupee: t.arret === 'longueur' }] }))
    return 'fin'
  }
  const lot = await executerAppels(deps, registre, extras, utilisateur, etat.conv, t.appels, etat, dire)
  etat.appelsTotal = lot.appelsTotal
  etat.donneesLues = lot.donneesLues
  const assistant: MessageChat = { role: 'assistant', date, texte, appels: t.appels.map(appelStocke), blocs: lot.blocs, coupee: false }
  const outils: MessageChat = { role: 'outils', date, resultats: lot.resultats.map((x) => ({ appel: x.appel.slice(0, 80), nom: x.nom.slice(0, 64), contenu: x.contenu, erreur: x.erreur })) }
  await maj((c) => lot.transformations.reduce((acc, f) => f(acc), { ...c, messages: [...c.messages, assistant, outils] }))
  for (const b of lot.blocs) dire(evenementDeBloc(b))
  return lot.arreter ? 'fin' : 'suite'
}

const mener = async (
  deps: DepsChat, ressources: RessourcesChat,
  utilisateur: UtilisateurChat, depart: Conversation, dire: Emetteur,
): Promise<{ degrade: boolean }> => {
  const extras = (ressources.extras ?? []).filter((o) => PERMISSIONS[o.action].some((r) => utilisateur.roles.includes(r)))
  const etat: EtatMener = { conv: depart, appelsTotal: 0, donneesLues: depart.fichiers.length > 0 }
  let degrade = false
  const maj = async (f: (c: Conversation) => Conversation): Promise<void> => {
    const r = await majConversation(deps, utilisateur.id, etat.conv.id, (c) => ok(f(c)))
    if (r.ok) etat.conv = r.valeur
  }
  const m: ContexteMener = { deps, registre: ressources.registre, extras, utilisateur, dire, maj }
  dire({ type: 'debut', conversation: etat.conv.id })
  try {
    for (let tour = 1; ; tour++) {
      if (tour > LIMITES_CHAT.toursModele) {
        dire({ type: 'erreur', code: 'plafond_atteint' })
        break
      }
      const issue = await jouerTour(m, etat)
      if (issue === 'degrade') degrade = true
      if (issue !== 'suite') break
    }
  } catch {
    dire({ type: 'erreur', code: 'erreur_interne' })
  } finally {
    await maj((c) => ({ ...c, enCours: null, modifieLe: deps.horloge.maintenant() }))
    dire({ type: 'fin', degrade })
  }
  return { degrade }
}

import { composerUseCases, ContextePageEntree, EntreeLignesMasse, EntreeTelechargerArbitrage, LIMITES_CHAT, ReponseCorrespondance, ReponseQuestion, type ConversationVue, type EvenementChat } from '@cadre/application'
import { assainirChampsJournal, BilanMasse, BlocChat, CommandeProposee, ComptesMasse, ConvId, CorrespondanceValeur, CreationProposee, FichierChat, FichierId, IdTableau, Instant, LigneCreation, LigneLien, LigneMasse, ModificationProposee, OrigineMasseVue, PropositionBase, QuestionTableau, ResumeConversation, SignalSaisie, ok } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { corpsErreur, statutHttp } from './erreurs.ts'
import { decrire } from './catalogue.ts'
import { creerCommandesCatalogue } from './commandes-assistant.ts'
import { passerelleAssistantDe, registreViaMcp } from './registre-assistant.ts'
import { limiteStricte } from './limite.ts'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'

/**
 * `Content-Disposition` d'un fichier téléchargé : un nom de repli en ASCII (sans accent, sans guillemet) et le nom exact en `filename*` (RFC 5987, UTF-8 encodé en pourcentage), pour que
 * les accents du nom d'un fichier de l'utilisateur survivent au téléchargement.
 */
export const dispositionPiece = (nom: string): string => {
  const repli = nom.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').replaceAll(/[^ -~]|["\\;]/g, '_')
  const encode = encodeURIComponent(nom).replaceAll(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  return `attachment; filename="${repli}"; filename*=UTF-8''${encode}`
}

/** Cadence des commentaires `: ping` qui gardent la connexion vivante entre deux tours du modèle (proxies, délais d'inactivité). */
export const PING_MS = 15_000

const strict = z.strictObject

/**
 * Proposition rendue au front : ni jeton (sauf en attente), ni objets bruts, ni empreinte, ni changements normalisés d'une modification,
 * ni compléments normalisés d'une création (UX-E13-L2).
 */
const LigneMasseSortie = LigneMasse.omit({ empreinte: true, cibles: true })
/** UX-E13-L6 : ligne à créer rendue au client, sans ses valeurs cibles normalisées. */
const LigneCreationSortie = LigneCreation.omit({ cibles: true })

/** Masse rendue au client (UX-E13-L4) : la première page de lignes dans l'ordre servi, les pages, les effectifs par classe ; ni empreinte ni valeurs cibles. */
const SortieMasse = z.strictObject({
  /** Source sans ses lignes à arbitrer (`aProbleme` reste au serveur). */
  origine: OrigineMasseVue,
  comptes: ComptesMasse,
  alertes: z.array(SignalSaisie),
  infos: z.array(SignalSaisie),
  traitees: z.number().int(),
  bilan: BilanMasse.nullable(),
  arretDemande: z.boolean(),
  gestes: z.strictObject({ arreter: z.boolean(), reprendre: z.boolean(), telecharger: z.boolean() }),
  lignes: z.array(LigneMasseSortie),
  /** UX-E13-L6 : première page des objets à créer, et les liens à ajouter (entiers). */
  creations: z.array(LigneCreationSortie),
  pagesCreations: z.number().int().min(1),
  liens: z.array(LigneLien),
  pages: z.number().int().min(1),
  effectifs: z.strictObject({ toutes: z.number().int(), echec: z.number().int(), refusee: z.number().int(), non_tentee: z.number().int(), modifiee: z.number().int(), inchangee: z.number().int() }),
  affichage: z.enum(['resume', 'complet']),
})

/** Une page de lignes d'une masse (`GET /chat/conversations/:id/propositions/:proposition/lignes`). */
const SortiePageLignesMasse = z.strictObject({ page: z.number().int().min(1), pages: z.number().int().min(1), total: z.number().int().min(0), lignes: z.array(LigneMasseSortie), creations: z.array(LigneCreationSortie) })

const SortieProposition = PropositionBase.omit({ jeton: true, objets: true, modification: true, creation: true, masse: true, commande: true }).extend({
  commande: CommandeProposee.omit({ entree: true, empreintes: true }).nullable(),
  jeton: z.string().nullable(),
  modifiable: z.boolean(),
  modification: ModificationProposee.omit({ empreinte: true, changements: true }).nullable(),
  creation: CreationProposee.omit({ complements: true }).nullable(),
  masse: SortieMasse.nullable(),
})

const SortieConversation = z.object({
  id: z.string(),
  titre: z.string(),
  creeLe: Instant,
  modifieLe: Instant,
  enCours: z.boolean(),
  messages: z.array(z.discriminatedUnion('role', [
    z.object({ role: z.literal('utilisateur'), date: Instant, texte: z.string(), fichiers: z.array(z.string()), tableauMasque: z.boolean() }),
    z.object({ role: z.literal('assistant'), date: Instant, texte: z.string(), outils: z.array(z.string()), blocs: z.array(BlocChat), coupee: z.boolean() }),
  ])),
  fichiers: z.array(FichierChat.omit({ passages: true })),
  propositions: z.array(SortieProposition),
  correspondances: z.array(CorrespondanceValeur),
  questions: z.array(QuestionTableau.extend({ lecture: IdTableau })),
}) satisfies z.ZodType<ConversationVue>

const SortieEtat = z.object({
  actif: z.boolean(),
  limites: z.object({ messageCaracteres: z.number(), messagesUtilisateur: z.number(), fichiers: z.number(), conversations: z.number() }),
})

const EntreeMessage = strict({ conversation: ConvId, texte: z.string().max(LIMITES_CHAT.messageCaracteres * 4), contexte: ContextePageEntree.optional(), reponse: ReponseCorrespondance.optional(), reponseQuestion: ReponseQuestion.optional() })

/** Ligne d'un événement du flux : type puis données JSON (jamais le contenu d'un outil, voir `EvenementChat`). */
export const formaterEvenement = (e: EvenementChat): string => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`

/**
 * Routes du chat (L3-E01). Les lectures et commandes passent par les helpers communs ; l'envoi d'un message répond en **flux
 * SSE** : tout contrôle (rôle, propriétaire, plafonds, verrou de tour) se fait AVANT le flux et rend un statut HTTP classique ;
 * ensuite le tour est mené jusqu'au bout, même si le client se déconnecte (le résultat est enregistré, reprise par la lecture
 * de la conversation).
 */
export const enregistrerRoutesChat = (serveur: FastifyInstance, depsBase: DepsRoutes): void => {
  // UX-E18-F08 : avec l'assistant branché sur le catalogue, il peut proposer toute commande du catalogue (carte, confirmation).
  const deps: DepsRoutes = passerelleAssistantDe(serveur) === undefined ? depsBase : { ...depsBase, commandes: creerCommandesCatalogue(serveur) }
  lecture(serveur, deps, '/chat/state', strict({}), SortieEtat, (c) => c.lireEtatChat())
  lecture(serveur, deps, '/chat/conversations', strict({}), z.array(ResumeConversation), (c) => c.listerConversations())
  lecture(serveur, deps, '/chat/conversations/:id', strict({ id: ConvId }), SortieConversation, (c, e) => c.lireConversation(e))
  lecture(serveur, deps, '/chat/conversations/:id/proposals/:proposition/lines', EntreeLignesMasse, SortiePageLignesMasse, (c, e) => c.lireLignesMasse(e))
  // Fichier d'arbitrage d'une masse depuis une source (UX-E13-L5) : GET binaire, `attachment`, sa propre conversation seulement (introuvable sinon).
  decrire(serveur, { methode: 'GET', chemin: '/chat/conversations/:id/proposals/:proposition/arbitrage.xlsx', operation: 'telechargerArbitrage', action: 'telechargerArbitrage', nature: 'lecture', sortie: 'fichier' })
  serveur.get('/chat/conversations/:id/proposals/:proposition/arbitrage.xlsx', async (req, reponse) => {
    const lu = EntreeTelechargerArbitrage.safeParse(req.params)
    if (!lu.success) return reponse.code(400).send({ erreur: { code: 'validation', chemin: lu.error.issues[0]?.path.join('.') ?? '', detail: 'invalide' } })
    const r = await composerUseCases({ ...deps, identite: req.identite }).telechargerArbitrage(lu.data)
    if (!r.ok) {
      reponse.code(statutHttp(r.erreur))
      console.warn(JSON.stringify(assainirChampsJournal({ evenement: 'commande_refusee', route: '/chat/arbitrage', statut: reponse.statusCode, code: r.erreur.code })))
      return reponse.send(corpsErreur(r.erreur))
    }
    return reponse
      .header('content-disposition', dispositionPiece(r.valeur.nom))
      .header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('cache-control', 'no-store')
      .header('x-content-type-options', 'nosniff')
      .send(Buffer.from(r.valeur.octets))
  })
  commande(
    serveur, deps, 'creerConversation', strict({}),
    z.object({ id: ConvId, titre: z.string(), creeLe: Instant, modifieLe: Instant }),
    async (c) => {
      const r = await c.creerConversation()
      return r.ok ? ok({ id: r.valeur.id, titre: r.valeur.titre, creeLe: r.valeur.creeLe, modifieLe: r.valeur.modifieLe }) : r
    },
    { config: limiteStricte(20, 60_000) },
  )
  commande(serveur, deps, 'supprimerConversation', strict({ id: ConvId }), z.object({}), async (c, e) => {
    const r = await c.supprimerConversation(e)
    return r.ok ? ok({}) : r
  })

  // Fichiers déposés (F02) : corps plafonné comme un classeur d'import, limite stricte
  const tailleImport = deps.tailleMaxImport ?? 10 * 1024 * 1024
  commande(
    serveur, deps, 'deposerFichierChat',
    strict({ conversation: ConvId, nom: z.string().max(255), contenuBase64: z.string() }),
    FichierChat.omit({ passages: true }),
    (c, e) => c.deposerFichierChat({ conversation: e.conversation, nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')) }),
    { bodyLimit: Math.ceil(tailleImport * 1.4) + 4096, config: limiteStricte(10, 60_000) },
  )
  // Création par conversation (F03) : seul ce clic exécute les commandes de création
  // § 22 (UX-E13-L6) : retirer un fichier de la conversation ; la sortie est le fichier tel que le client le lit (`retireLe` posé).
  commande(
    serveur, deps, 'retirerFichierChat', strict({ conversation: ConvId, fichier: FichierId }), FichierChat.omit({ passages: true }),
    (c, e) => c.retirerFichierChat(e), { config: limiteStricte(20, 60_000) },
  )
  commande(
    serveur, deps, 'confirmerProposition', strict({ conversation: ConvId, proposition: z.string().max(10), jeton: z.string().max(64) }), SortieProposition,
    (c, e) => c.confirmerProposition(e), { config: limiteStricte(20, 60_000) },
  )
  commande(
    serveur, deps, 'confirmerModification', strict({ conversation: ConvId, proposition: z.string().max(10), jeton: z.string().max(64) }), SortieProposition,
    (c, e) => c.confirmerModification(e), { config: limiteStricte(30, 60_000) },
  )
  // Mise à jour en masse (UX-E13-L4) : seul ce clic, ou le « oui » tapé reconnu par le code, écrit ; « Reprendre » rejoue les lignes non tentées.
  // UX-E18-F08 : confirmation d'une commande du catalogue proposée par l'assistant ; rejoue la vraie commande avec l'identité de l'utilisateur.
  commande(
    serveur, deps, 'confirmerCommande', strict({ conversation: ConvId, proposition: z.string().max(10), jeton: z.string().max(64) }), SortieProposition,
    (c, e) => c.confirmerCommande(e), { config: limiteStricte(30, 60_000) },
  )
  commande(
    serveur, deps, 'confirmerMasse', strict({ conversation: ConvId, proposition: z.string().max(10), jeton: z.string().max(64) }), SortieProposition,
    (c, e) => c.confirmerMasse(e), { config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'reprendreMasse', strict({ conversation: ConvId, proposition: z.string().max(10) }), SortieProposition,
    (c, e) => c.reprendreMasse(e), { config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'arreterMasse', strict({ conversation: ConvId, proposition: z.string().max(10) }), SortieProposition,
    (c, e) => c.arreterMasse(e), { config: limiteStricte(10, 60_000) },
  )
  commande(serveur, deps, 'annulerProposition', strict({ conversation: ConvId, proposition: z.string().max(10) }), SortieProposition, (c, e) => c.annulerProposition(e))
  commande(
    serveur, deps, 'modifierProposition',
    strict({
      conversation: ConvId, proposition: z.string().max(10), jeton: z.string().max(64),
      modifications: z.array(strict({ cle: z.string().max(4), champs: z.record(z.string().max(64), z.union([z.string().max(20_000), z.number(), z.boolean(), z.null()])) })).max(10),
    }),
    SortieProposition, (c, e) => c.modifierProposition(e), { bodyLimit: 256 * 1024, config: limiteStricte(30, 60_000) },
  )

  decrire(serveur, { methode: 'POST', chemin: '/chat/messages', operation: 'envoyerMessage', action: 'envoyerMessage', nature: 'commande', sortie: 'flux' })
  serveur.post('/chat/messages', { bodyLimit: 64 * 1024, config: limiteStricte(20, 60_000) }, async (req, reponse) => {
    const lu = EntreeMessage.safeParse(req.body)
    if (!lu.success) {
      const [p] = lu.error.issues
      return reponse.code(400).send({ erreur: { code: 'validation', chemin: p?.path.join('.') ?? '', detail: p?.message ?? 'invalide' } })
    }
    // UX-E18-F07 : les outils de lecture de l'assistant sont ceux du MCP (jeton interne, provenance `assistant`) ; sans passerelle (`CADRE_ASSISTANT_MCP=inactif`), il n'en a plus.
    const passerelle = passerelleAssistantDe(serveur)
    const utilisateur = req.identite.utilisateur()
    const registreOutils = passerelle === undefined || utilisateur === undefined ? undefined : registreViaMcp(serveur, passerelle, utilisateur, lu.data.conversation)
    const pret = await composerUseCases({ ...deps, ...(registreOutils === undefined ? {} : { registreOutils }), identite: req.identite }).envoyerMessage(lu.data)
    if (!pret.ok) {
      reponse.code(statutHttp(pret.erreur))
      console.warn(JSON.stringify(assainirChampsJournal({ evenement: 'commande_refusee', route: '/chat/messages', statut: reponse.statusCode, code: pret.erreur.code })))
      return reponse.send(corpsErreur(pret.erreur))
    }
    // Le flux : `hijack` rend la main sur la réponse brute (les en-têtes de sécurité du serveur sont posés ici à la main).
    reponse.hijack()
    const brut = reponse.raw
    brut.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      'x-accel-buffering': 'no',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
    })
    let ouvert = true
    brut.on('close', () => { ouvert = false })
    const ecrire = (morceau: string): void => {
      if (!ouvert) return
      try {
        brut.write(morceau)
      } catch {
        ouvert = false
      }
    }
    const ping = setInterval(() => ecrire(': ping\n\n'), PING_MS)
    try {
      await pret.valeur.executer((e) => ecrire(formaterEvenement(e)))
    } catch {
      ecrire(formaterEvenement({ type: 'erreur', code: 'erreur_interne' }))
    } finally {
      clearInterval(ping)
      if (ouvert) brut.end()
    }
    return reponse
  })
}

import { libelleChoix } from './modele/libeller-sortie.ts'
import { numeroFinal, champSaisie, ObjetPropose, Proposition as PropositionSchema, TypeSaisie, type ValeurSaisie, type ChangementNormalise, type Conversation, type PrealableSaisie, type Proposition, type SignalSaisie } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { decrireModele, lireParametre, visibiliteModele } from './modele/decrire-modele.ts'
import { ACTION_CREATION, lireVisible, STATUT_POSE, ordreExecution, synthetiser, verifierProposition, type ErreurProposition } from './creation.ts'
import { objetsCrees } from './creation/carte-creation.ts'
import { objetsProches } from './creation/objets-proches.ts'
import { separerComplements } from './creation/complements.ts'
import { defautsContexte } from './creation/defauts-contexte.ts'
import { normaliserCreation } from './creation/normaliser-creation.ts'
import { pageCourante } from './contexte-page.ts'
import { alertePlafondP1, infoPlafondNonConcerne } from './modification/alertes.ts'
import { LIMITES_CHAT } from './limites.ts'
import { apercuCollecte } from './collecte.ts'
import type { DepsChat } from './deps.ts'
import type { ContexteOutilChat, OutilChat, SortieOutilChat } from './outils-chat.ts'
import type { Utilisateur } from '../ports/identite.ts'
import type { DepotObjets } from '../ports/depot-objets.ts'
import type { Index } from '../ports/index-objets.ts'

const erreur = (e: ErreurProposition | { code: string }): SortieOutilChat => ({ contenu: JSON.stringify({ ok: false, erreur: e }), erreur: true })

/** Instant + minutes, en ISO (sans `Date` d'horloge : le calcul part de l'instant de l'horloge injectée). */
const plusMinutes = (instant: string, minutes: number): string => new Date(Date.parse(instant) + minutes * 60_000).toISOString()

type Contexte = { deps: DepsChat & { depot: DepotObjets; index: Index }; utilisateur: Utilisateur; conversation: Conversation; donneesLues: boolean }

/** Ce que `proposer_creation` ajoute à la proposition : forme carte (UX-E13-L2), compléments, informations par objet, préalables. */
export type OptionsProposition = {
  readonly forme?: 'carte' | 'synthese'
  readonly complements?: ReadonlyMap<string, readonly ChangementNormalise[]>
  readonly infos?: ReadonlyMap<string, readonly SignalSaisie[]>
  /** Notes de ligne par objet puis par champ (lu comme, nouveau portefeuille, à votre choix). */
  readonly notes?: ReadonlyMap<string, ReadonlyMap<string, SignalSaisie>>
  readonly prealables?: readonly PrealableSaisie[]
}

/** Rôle de l'utilisateur pour chaque commande visée : refus journalisé comme tout refus. */
const erreurDroits = (c: Contexte, objets: readonly ObjetPropose[]): ErreurProposition | undefined => {
  for (const type of new Set(objets.map((x) => x.type))) {
    const action = ACTION_CREATION[type]
    if (action === null) return { code: 'type_non_creable', detail: type }
    if (!autoriser(c.deps, action).ok) return { code: 'non_autorise', detail: type }
  }
  return undefined
}

/** Les compléments (priorité, démarrage) passent par leurs commandes après la création : le rôle est vérifié dès maintenant, la commande le refait. */
const erreurComplements = (c: Contexte, objets: readonly ObjetPropose[], complements: ReadonlyMap<string, readonly ChangementNormalise[]>): ErreurProposition | undefined => {
  for (const [cle, liste] of complements) {
    const type = objets.find((o) => o.cle === cle)?.type
    for (const ch of liste) {
      const commande = type === undefined ? undefined : champSaisie(type as TypeSaisie, ch.champ)?.commande
      if (commande === undefined || !autoriser(c.deps, commande).ok) return { code: 'non_autorise', cle, detail: ch.champ }
    }
  }
  return undefined
}

/** Alerte ou info sur le plafond de P1, par initiative créée dont une priorité est complétée. */
const plafondsDeCreation = async (c: Contexte, objets: readonly ObjetPropose[], complements: ReadonlyMap<string, readonly ChangementNormalise[]>): Promise<Map<string, { alerte: SignalSaisie | null; info: SignalSaisie | null }>> => {
  const plafonds = new Map<string, { alerte: SignalSaisie | null; info: SignalSaisie | null }>()
  for (const o of objets) {
    if (o.type !== 'initiative') continue
    const priorite = complements.get(o.cle)?.find((x) => x.champ === 'priorite')?.valeur
    const portefeuille = o.champs['portefeuille']
    if (priorite === 'p1' && typeof portefeuille === 'string') {
      plafonds.set(o.cle, await alertePlafondP1(c.deps, { id: `#${o.cle}`, statut: STATUT_POSE.initiative, priorite: 'p1', portefeuille }, 'creation'))
    } else if (typeof priorite === 'string') {
      const info = infoPlafondNonConcerne(c.deps, priorite)
      if (info !== null) plafonds.set(o.cle, { alerte: null, info })
    }
  }
  return plafonds
}

/** Premier fichier cité par un objet qui n'appartient pas à la conversation. */
const erreurFichier = (objets: readonly ObjetPropose[], connus: ReadonlySet<string>): ErreurProposition | undefined => {
  for (const o of objets) for (const f of o.fichiers) if (!connus.has(f)) return { code: 'fichier_inconnu', cle: o.cle, detail: f }
  return undefined
}

/**
 * Construit (et valide) une proposition : rien n'est écrit dans le référentiel. Sert à `proposer_creation` (forme `carte`) et à `modifierProposition`
 * (forme `synthese`, créations d'avant L2). Rend la proposition prête à enregistrer, ou l'erreur à rendre au modèle ou à l'utilisateur.
 */
export const construireProposition = async (
  c: Contexte, objets: readonly ObjetPropose[], base: { id: string; jeton: string; fondee: boolean }, options: OptionsProposition = {},
): Promise<{ proposition: Proposition } | { erreur: ErreurProposition }> => {
  if (objets.length === 0 || objets.length > LIMITES_CHAT.propositionObjets) return { erreur: { code: 'nombre_objets_invalide' } }
  const refusDroits = erreurDroits(c, objets)
  if (refusDroits !== undefined) return { erreur: refusDroits }
  const connus = new Set(c.conversation.fichiers.filter((f) => f.retireLe === null).map((f) => f.id))
  const refusFichier = erreurFichier(objets, connus)
  if (refusFichier !== undefined) return { erreur: refusFichier }
  const v = await verifierProposition(objets, c.deps)
  if (!v.ok) return { erreur: v.erreur }
  if (ordreExecution(objets) === undefined) return { erreur: { code: 'reference_circulaire' } }
  const maintenant = c.deps.horloge.maintenant()
  const commun = {
    id: base.id, jeton: base.jeton, creeLe: maintenant, expireLe: plusMinutes(maintenant, LIMITES_CHAT.propositionValiditeMin),
    statut: 'en_attente' as const, fondeeSurDonnees: base.fondee, objets: [...objets], resultat: [], erreur: null, collecte: null, modification: null, raisonAnnulation: null,
  }
  if (options.forme !== 'carte') {
    const synthese = await synthetiser(objets, v, { depot: c.deps.depot, extensions: c.deps.extensions, utilisateur: c.utilisateur.id, fondee: base.fondee, fichiersConnus: connus })
    return { proposition: { ...commun, synthese, creation: null, masse: null, commande: null, prealables: [] } }
  }
  const complements = options.complements ?? new Map<string, readonly ChangementNormalise[]>()
  const refusComplement = erreurComplements(c, objets, complements)
  if (refusComplement !== undefined) return { erreur: refusComplement }
  const plafonds = await plafondsDeCreation(c, objets, complements)
  const portefeuilles = new Map((await lireParametre({ ...c.deps, visibilite: visibiliteModele(c.deps, c.utilisateur) }, 'portefeuilles')).map((p) => [p.code, p.libelle]))
  const carte = await objetsCrees({ deps: c.deps, utilisateur: c.utilisateur.id, fondee: base.fondee, fichiersConnus: connus, objets, complements, verification: v, infos: options.infos ?? new Map(), notes: options.notes ?? new Map(), plafonds, libellePortefeuille: (code) => portefeuilles.get(code) ?? code })
  const proposition = {
    ...commun, synthese: [],
    creation: { objets: carte, complements: [...complements].map(([cle, changements]) => ({ cle, changements: [...changements] })).filter((x) => x.changements.length > 0), bilan: [] },
    prealables: [...(options.prealables ?? [])],
  }
  const valide = PropositionSchema.safeParse(proposition)
  return valide.success ? { proposition: valide.data } : { erreur: { code: 'proposition_invalide' } }
}

/** Champs structurés d'une création (compléments chiffrés) : run annuel `{ annuel, nature?, debut? }`, lots `[{ titre, dureeTrimestres }]`. */
const CHAMPS_STRUCTURES = ['run', 'lots'] as const
const ChampsSimples = ObjetPropose.shape.champs.def.valueType.options
const ChampStructure = z.union([
  z.strictObject({ annuel: z.union([z.string().max(60), z.number()]), nature: z.string().max(40).optional(), debut: z.string().max(40).optional() }),
  z.array(z.strictObject({ titre: z.string().max(200), dureeTrimestres: z.union([z.string().max(40), z.number(), z.null()]).optional() })).max(50),
])
const EntreeObjet = ObjetPropose.partial({ liens: true, fichiers: true }).extend({ champs: z.record(z.string().max(64), z.union([ChampStructure, ...ChampsSimples])) })

type EtatProposition = {
  readonly objets: ObjetPropose[]
  readonly complements: Map<string, readonly ChangementNormalise[]>
  readonly infos: Map<string, readonly SignalSaisie[]>
  readonly notes: Map<string, ReadonlyMap<string, SignalSaisie>>
  readonly prealables: PrealableSaisie[]
}

/** Défauts de la page (seulement pour un champ absent), puis les mêmes règles de valeur que la modification ; retourne la sortie qui arrête le tour, s'il y en a une. */
const preparerObjet = async (ctx: ContexteOutilChat, o: z.infer<typeof EntreeObjet>, page: ReturnType<typeof pageCourante>, etat: EtatProposition): Promise<SortieOutilChat | undefined> => {
  const structures: Record<string, ValeurSaisie> = {}
  const champsSimples: Record<string, ObjetPropose['champs'][string]> = {}
  for (const [nom, v] of Object.entries(o.champs)) {
    if ((CHAMPS_STRUCTURES as readonly string[]).includes(nom) && typeof v === 'object' && v !== null) structures[nom] = v as ValeurSaisie
    else champsSimples[nom] = v as ObjetPropose['champs'][string]
  }
  const brut = ObjetPropose.parse({ ...o, champs: champsSimples, liens: o.liens ?? [], fichiers: o.fichiers ?? [] })
  const parent = page !== null && page.page === 'fiche' && page.type === 'capacite' && brut.type === 'capacite' ? await lireVisible(ctx.deps, page.objet) : undefined
  const defauts = defautsContexte(brut.type, brut.champs, page, { niveauParent: parent?.type === 'capacite' ? parent.niveau : null })
  const normalisee = await normaliserCreation(ctx, ObjetPropose.parse({ ...brut, champs: defauts.champs }), structures)
  if (!normalisee.ok) return normalisee.sortie
  const separes = separerComplements(brut.type, normalisee.champs)
  etat.objets.push(ObjetPropose.parse({ ...brut, champs: separes.champs }))
  if (separes.complements.length > 0) etat.complements.set(brut.cle, separes.complements)
  etat.infos.set(brut.cle, [...defauts.infos, ...normalisee.infos])
  etat.notes.set(brut.cle, normalisee.notes)
  for (const p of normalisee.prealables) if (!etat.prealables.some((x) => x.code === p.code)) etat.prealables.push(p)
  return undefined
}

/** `proposer_creation` : valide et enregistre une proposition dans la conversation ; n'écrit jamais dans le référentiel. */
export const proposerCreation: OutilChat = {
  nom: 'proposer_creation',
  description: "Avant la carte, pour une initiative ou une application, le système cherche les objets déjà proches : s'il y en a, il rend statut « objets_proches » SANS carte ; tu en parles puis, si l'utilisateur veut créer quand même, tu rappelles avec doublonsVus: true (paramètre technique : ne le nomme jamais à l'utilisateur, dis seulement que tu crées malgré les objets proches). Propose la création d'un ou plusieurs objets (règle, enjeu, capacite, gap, application, initiative, decision (dont l'ADR : typeDecision adr), instance (revue, comité), nc). N'écrit RIEN : l'utilisateur voit une carte de création et confirme lui-même. À n'appeler que lorsque toutes les colonnes obligatoires sont connues (sinon pose une question avec poser_question). champs : texte, valeurs telles que l'utilisateur les a dites (le système traduit codes, montants et trimestres, et pose lui-même la question d'une valeur inconnue), références ; ne fournis que ce que l'utilisateur a dit : la page ouverte complète le reste ; jamais id ni statut. Initiative : priorite et demarrage sont posés après la création. Plusieurs objets liés : cle o1, o2… et références #o1 dans les champs.",
  entree: z.strictObject({ objets: z.array(EntreeObjet).min(1).max(LIMITES_CHAT.propositionObjets), doublonsVus: z.boolean().optional() }),
  action: 'confirmerProposition',
  async executer(ctx, brut) {
    const entree = brut as { objets: z.infer<typeof EntreeObjet>[]; doublonsVus?: boolean }
    const aleatoire = ctx.deps.aleatoire
    if (aleatoire === undefined) return erreur({ code: 'non_configure' })
    if (ctx.conversation.propositions.length >= 100) return erreur({ code: 'trop_de_propositions' })
    const n = ctx.conversation.propositions.reduce((m, p) => Math.max(m, numeroFinal(p.id)), 0) + 1
    const page = pageCourante(ctx.conversation.messages)
    const etat: EtatProposition = { objets: [], complements: new Map(), infos: new Map(), notes: new Map(), prealables: [] }
    for (const o of entree.objets) {
      const refus = await preparerObjet(ctx, o, page, etat)
      if (refus !== undefined) return refus
    }
    const { objets, complements, infos, notes, prealables } = etat
    // Doublons possibles (initiatives et applications) : avant toute carte, l'agent reçoit les objets proches avec leurs métadonnées et en parle à l'utilisateur ; `doublonsVus` le confirme.
    if (entree.doublonsVus !== true) {
      const proches = await objetsProches(ctx.deps, objets)
      if (proches.length > 0) {
        return {
          contenu: JSON.stringify({
            ok: true,
            donnee: {
              statut: 'objets_proches', proches,
              consigne: "Rien n'est proposé : des objets proches existent déjà. Dis-le en une phrase (identifiant, nom, portefeuille ou domaine, et ce qui rapproche), puis appelle poser_question avec les choix « Créer quand même » et « Compléter <identifiant> » (modification de l'existant). Si l'utilisateur veut créer quand même, rappelle proposer_creation avec les mêmes objets et doublonsVus: true, sans jamais citer ce paramètre à l'utilisateur (dis « je propose la création malgré les objets proches »).",
            },
          }),
          erreur: false,
          arreter: false,
        }
      }
    }
    const r = await construireProposition(ctx, objets, { id: `PRO-${String(n)}`, jeton: aleatoire.jeton(24), fondee: ctx.donneesLues }, { forme: 'carte', complements, infos, notes, prealables })
    if ('erreur' in r) return erreur(r.erreur)
    const p = r.proposition
    const cartes = p.creation?.objets ?? []
    return {
      // Le jeton n'est jamais rendu au modèle.
      contenu: JSON.stringify({
        ok: true,
        donnee: {
          proposition: p.id, objets: cartes.map((x) => ({ cle: x.cle, type: x.type, titre: x.titre })),
          alertes: cartes.flatMap((x) => x.alertes.map((a) => a.code)),
          ...(prealables.length === 0 ? {} : { valeurs_creees: prealables.map((x) => x.libelle) }),
          consigne: "La carte de création est affichée à l'utilisateur ; rien n'est créé tant qu'il n'a pas confirmé. Reformule en une phrase le type, le titre et les valeurs principales (« Je crée l'initiative X (évolution), portefeuille Y. »), termine par « Je confirme ? » et attends."
            + (prealables.length === 0 ? '' : " Dis qu'à sa confirmation le système crée d'abord la ou les valeurs listées dans valeurs_creees (le reste de leur paramétrage est à compléter)."),
        },
      }),
      erreur: false,
      blocs: [{ type: 'proposition', proposition: p.id }],
      arreter: true,
      transformer: (conv) => ({ ...conv, propositions: [...conv.propositions.map((x) => (x.statut === 'en_attente' ? { ...x, statut: 'remplacee' as const } : x)), p] }),
    }
  },
}

/** `poser_question` : une question de clarification avec des choix cliquables ; arrête le tour. */
export const poserQuestion: OutilChat = {
  nom: 'poser_question',
  description: "Pose UNE question à l'utilisateur quand il manque une information (colonne obligatoire, choix ambigu), avec des choix cliquables quand c'est possible (valeurs d'énumération, objets proposés par les outils de lecture). Le tour s'arrête : tu reprendras avec sa réponse.",
  entree: z.strictObject({ question: z.string().min(3).max(1000), choix: z.array(z.string().min(1).max(200)).max(8).optional() }),
  action: 'envoyerMessage',
  async executer(_ctx, brut) {
    const e = brut as { question: string; choix?: string[] }
    return { contenu: JSON.stringify({ ok: true, donnee: { question_posee: true } }), erreur: false, blocs: [{ type: 'question', question: e.question, choix: (e.choix ?? []).map(libelleChoix), extrait: null, groupes: [] }], arreter: true }
  },
}

/**
 * `decrire_type` : le **seul chemin** par lequel le modèle découvre le modèle de données (`decrireModele`) : champs modifiables et de
 * création d'un type, en libellés métier, avec codes permis, ambiguïtés connues et unités. Aucune donnée d'objet.
 */
export const decrireTypeOutil: OutilChat = {
  nom: 'decrire_type',
  description: "Décrit un type d'objet (initiative, lot, application, decision, nc, capacite, regle, enjeu, gap, instance) : champs que l'on peut modifier ou renseigner à la création (nom, libellé, genre, obligatoire ou non), valeurs permises avec leurs libellés, unités et ambiguïtés à lever par une question. À utiliser avant de proposer ou de poser une question, en cas de doute sur un champ.",
  entree: z.strictObject({ type: z.string().max(40) }),
  action: 'envoyerMessage',
  async executer(ctx, brut) {
    const { type } = brut as { type: string }
    const lu = TypeSaisie.safeParse(type)
    if (!lu.success) return erreur({ code: 'type_hors_saisie' })
    const d = await decrireModele({ ...ctx.deps, visibilite: visibiliteModele(ctx.deps, ctx.utilisateur) }, { niveau: 'type', type: lu.data })
    const description = d.types[0]
    return description === undefined ? erreur({ code: 'type_hors_saisie' }) : { contenu: JSON.stringify({ ok: true, donnee: description }), erreur: false }
  },
}

export const OUTILS_CREATION: readonly OutilChat[] = [decrireTypeOutil, poserQuestion, proposerCreation, apercuCollecte]

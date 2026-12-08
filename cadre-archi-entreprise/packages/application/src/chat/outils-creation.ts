import { ObjetPropose, TypeSaisie, type Conversation, type Proposition } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { decrireModele, visibiliteModele } from './modele/decrire-modele.ts'
import { ACTION_CREATION, ordreExecution, synthetiser, verifierProposition, type ErreurProposition } from './creation.ts'
import { LIMITES_CHAT } from './limites.ts'
import { apercuCollecte } from './collecte.ts'
import type { DepsChat } from './deps.ts'
import type { OutilChat, SortieOutilChat } from './outils-chat.ts'
import type { Utilisateur } from '../ports/identite.ts'
import type { DepotObjets } from '../ports/depot-objets.ts'
import type { Index } from '../ports/index-objets.ts'

const erreur = (e: ErreurProposition | { code: string }): SortieOutilChat => ({ contenu: JSON.stringify({ ok: false, erreur: e }), erreur: true })

/** Instant + minutes, en ISO (sans `Date` d'horloge : le calcul part de l'instant de l'horloge injectée). */
const plusMinutes = (instant: string, minutes: number): string => new Date(Date.parse(instant) + minutes * 60_000).toISOString()

type Contexte = { deps: DepsChat & { depot: DepotObjets; index: Index }; utilisateur: Utilisateur; conversation: Conversation; donneesLues: boolean }

/**
 * Construit (et valide) une proposition : rien n'est écrit dans le référentiel. Sert à `proposer_creation` et à `modifierProposition`.
 * Rend la proposition prête à enregistrer, ou l'erreur à rendre au modèle ou à l'utilisateur.
 */
export const construireProposition = async (
  c: Contexte, objets: readonly ObjetPropose[], base: { id: string; jeton: string; fondee: boolean },
): Promise<{ proposition: Proposition } | { erreur: ErreurProposition }> => {
  if (objets.length === 0 || objets.length > LIMITES_CHAT.propositionObjets) return { erreur: { code: 'nombre_objets_invalide' } }
  // Rôle de l'utilisateur pour chaque commande visée : refus journalisé comme tout refus.
  for (const type of new Set(objets.map((x) => x.type))) {
    const action = ACTION_CREATION[type]
    if (action === null) return { erreur: { code: 'type_non_creable', detail: type } }
    const acces = autoriser(c.deps, action)
    if (!acces.ok) return { erreur: { code: 'non_autorise', detail: type } }
  }
  const connus = new Set(c.conversation.fichiers.map((f) => f.id))
  for (const o of objets) for (const f of o.fichiers) if (!connus.has(f)) return { erreur: { code: 'fichier_inconnu', cle: o.cle, detail: f } }
  const v = await verifierProposition(objets, c.deps)
  if (!v.ok) return { erreur: v.erreur }
  const maintenant = c.deps.horloge.maintenant()
  const synthese = await synthetiser(objets, v, { depot: c.deps.depot, utilisateur: c.utilisateur.id, fondee: base.fondee, fichiersConnus: connus })
  const proposition = {
    id: base.id, jeton: base.jeton, creeLe: maintenant, expireLe: plusMinutes(maintenant, LIMITES_CHAT.propositionValiditeMin),
    statut: 'en_attente' as const, fondeeSurDonnees: base.fondee, objets: [...objets], synthese, resultat: [], erreur: null, collecte: null, modification: null, creation: null, prealables: [],
  }
  return ordreExecution(objets) === undefined ? { erreur: { code: 'reference_circulaire' } } : { proposition }
}

const EntreeObjet = ObjetPropose.partial({ liens: true, fichiers: true })

/** `proposer_creation` : valide et enregistre une proposition dans la conversation ; n'écrit jamais dans le référentiel. */
export const proposerCreation: OutilChat = {
  nom: 'proposer_creation',
  description: "Propose la création d'un ou plusieurs objets (règle, enjeu, capacite, gap, application, initiative, decision (dont l'ADR : typeDecision adr), instance (revue, comité), nc). N'écrit RIEN : l'utilisateur voit une synthèse et confirme lui-même. À n'appeler que lorsque toutes les colonnes obligatoires sont connues (sinon pose une question avec poser_question). champs : texte, codes d'énumération et références ; jamais id ni statut. Plusieurs objets liés : cle o1, o2… et références #o1 dans les champs.",
  entree: z.strictObject({ objets: z.array(EntreeObjet).min(1).max(LIMITES_CHAT.propositionObjets) }),
  action: 'confirmerProposition',
  async executer(ctx, brut) {
    const entree = brut as { objets: z.infer<typeof EntreeObjet>[] }
    const aleatoire = ctx.deps.aleatoire
    if (aleatoire === undefined) return erreur({ code: 'non_configure' })
    if (ctx.conversation.propositions.length >= 100) return erreur({ code: 'trop_de_propositions' })
    const n = ctx.conversation.propositions.reduce((m, p) => Math.max(m, Number(/(\d+)$/.exec(p.id)?.[1] ?? 0)), 0) + 1
    const objets = entree.objets.map((o) => ObjetPropose.parse({ ...o, liens: o.liens ?? [], fichiers: o.fichiers ?? [] }))
    const r = await construireProposition(ctx, objets, { id: `PRO-${String(n)}`, jeton: aleatoire.jeton(24), fondee: ctx.donneesLues })
    if ('erreur' in r) return erreur(r.erreur)
    const p = r.proposition
    return {
      // Le jeton n'est jamais rendu au modèle.
      contenu: JSON.stringify({ ok: true, donnee: { proposition: p.id, objets: p.objets.length, avertissements: p.synthese.flatMap((s) => s.avertissements.map((a) => a.code)), consigne: "La carte de synthèse est affichée à l'utilisateur ; rien n'est créé tant qu'il n'a pas confirmé. Résume-la en une phrase et attends." } }),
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
    return { contenu: JSON.stringify({ ok: true, donnee: { question_posee: true } }), erreur: false, blocs: [{ type: 'question', question: e.question, choix: e.choix ?? [] }], arreter: true }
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

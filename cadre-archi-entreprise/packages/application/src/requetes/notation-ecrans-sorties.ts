import {
  AppId, ChoixRetenue, ClassementTime, CleTriParc, Criticite, DateIso, DecisionId, ModeNote, NiveauFinDeSupport, NotationApplication,
  NoteSurCinq, OptionRetenue, PrioriteRefonte, PropositionNote, SensTri, SignalRevue, StatutRevue, TecId, TrancheFin,
} from '@cadre/domaine'
import { z } from 'zod'
import { AssistantAxe, PropositionEcran, PropositionsEcran } from './propositions-notation.ts'
import { SortieNoms } from './noms.ts'

// Sorties des requêtes des écrans de la notation (UX-E10-L4, LLD docs/lld/UX-E10-F09.md) : le front affiche, il ne calcule rien.

/**
 * Un geste de l'écran : permis, ou refusé avec sa raison (rôle, fonction livrée plus tard ; UX-E10-L5 : synchronisation désactivée,
 * évaluation validée, contradictions ouvertes, graphe vide ou déjà validé, extension inactive, rien à créer, ADR déjà rédigé ; UX-E08-F02 :
 * porte B à franchir sans valeur déclarée ; UX-E13-L3 : aucune réponse de Qualification à lire).
 */
export const RaisonGeste = z.enum([
  'role', 'a_venir', 'desactivee', 'validee', 'contradictions', 'graphe_vide', 'graphe_valide', 'graphe_non_valide', 'extension_inactive', 'aucune_nc', 'aucun_point', 'adr_deja_redige',
  'assistant_inactif', 'valeur_non_declaree', 'qualification_vide', 'sans_objet',
])
export type RaisonGeste = z.infer<typeof RaisonGeste>
export const Geste = z.strictObject({ permis: z.boolean(), raison: RaisonGeste.nullable() })
export type Geste = z.infer<typeof Geste>

/** Signal « à revoir » prêt à afficher (audit L4, M3) : la technologie et la version en clair (« Java 11 »), la fin retenue et les mois qui restent. */
export const SignalEcran = z.strictObject({
  ...SignalRevue.shape,
  /** Technologie et version (« Java 11 ») d'un signal de fin de support ou du référentiel ; `null` sinon ou sans technologie (repli sur la fiche). */
  objet: z.string().nullable(),
  /** Fin de support retenue ; `null` hors fin de support ou fin atteinte sans date. */
  fin: DateIso.nullable(),
  /** Mois entiers jusqu'à la fin ; `null` si la fin est passée ou inconnue. */
  dansMois: z.number().int().nullable(),
})
export type SignalEcran = z.infer<typeof SignalEcran>

const Marques = z.strictObject({ placeeALaMain: z.boolean(), forcee: z.boolean(), sansMotif: z.boolean() })
const TimeLigne = z.strictObject({ propose: ClassementTime.nullable(), decide: ClassementTime.nullable(), ecart: z.boolean() })

export const AxeParc = z.strictObject({
  retenue: NoteSurCinq.nullable(),
  mode: ModeNote.nullable(),
  motif: z.string().nullable(),
  /** Note proposée du moment (critères), `null` sans critère. */
  proposee: NoteSurCinq.nullable(),
  /** Options de la case (vides hors droit d'écriture). */
  options: z.array(OptionRetenue),
  /** Note qui résulterait des propositions de l'assistant en attente sur l'axe (UX-E10-F12, case « 2 ? ✓ »), `null` sans proposition. */
  assistant: AssistantAxe.nullable(),
})

export const LigneParc = z.strictObject({
  application: AppId,
  titre: z.string(),
  criticite: Criticite,
  utilisateurs: z.number().int().nullable(),
  sante: AxeParc,
  adequation: AxeParc,
  time: TimeLigne,
  marques: Marques,
  prioriteRefonte: PrioriteRefonte.nullable(),
  revue: z.strictObject({ statut: StatutRevue, motifs: z.array(SignalEcran) }),
  modifiable: z.boolean(),
})
export type LigneParc = z.infer<typeof LigneParc>

export const NotationParc = z.strictObject({
  compteurs: z.strictObject({ applications: z.number().int(), placees: z.number().int(), sansNote: z.number().int(), aRevoir: z.number().int(), propositions: z.number().int() }),
  tri: z.strictObject({ cle: CleTriParc, sens: SensTri }).nullable(),
  lignes: z.array(LigneParc),
  gestes: z.strictObject({ exporter: Geste, importer: Geste, assistant: Geste, propositions: Geste }),
})
export type NotationParc = z.infer<typeof NotationParc>

const Ref = { application: AppId, titre: z.string() }

export const PointCarte = z.strictObject({
  ...Ref,
  criticite: Criticite,
  sante: NoteSurCinq,
  adequation: NoteSurCinq,
  utilisateurs: z.number().int().nullable(),
  /** Rayon en unités du SVG ; `null` : utilisateurs inconnus (bulle fixe en contour). */
  rayon: z.number().nullable(),
  /** Rang parmi les bulles de mêmes notes (0 pour la première). */
  rang: z.number().int(),
  tranche: TrancheFin,
  propose: ClassementTime,
  decide: ClassementTime.nullable(),
  ecart: z.boolean(),
  aRevoir: z.boolean(),
  marques: Marques,
})
export type PointCarte = z.infer<typeof PointCarte>

/** Pourquoi une application est en difficulté : fin de support atteinte ou proche, TIME « éliminer », « migrer » sur une application critique, refonte prioritaire. */
export const MotifDifficulte = z.enum(['fin_support_atteinte', 'fin_support_proche', 'eliminer', 'migrer_critique', 'refonte_haute'])
export type MotifDifficulte = z.infer<typeof MotifDifficulte>

export const CarteTime = z.strictObject({
  compteurs: z.strictObject({ applications: z.number().int(), placees: z.number().int(), nonPlacees: z.number().int(), ecarts: z.number().int(), aRevoir: z.number().int() }),
  points: z.array(PointCarte),
  priorites: z.array(z.strictObject({ ...Ref, utilisateurs: z.number().int().nullable(), adequation: NoteSurCinq, priorite: PrioriteRefonte, propose: ClassementTime.nullable() })),
  nonPlacees: z.array(z.strictObject({
    ...Ref, decide: ClassementTime.nullable(),
    /** `assistant` : note qui résulterait des propositions en attente de l'assistant (UX-E10-F12), `null` sans proposition. */
    manques: z.array(z.strictObject({ axe: z.enum(['sante', 'adequation']), proposee: NoteSurCinq.nullable(), assistant: NoteSurCinq.nullable() })),
  })),
  aRevoir: z.array(z.strictObject({ ...Ref, motif: SignalEcran })),
  /** Applications en difficulté (scan du 17 déc.), à côté de la carte : motifs calculés par le serveur, les plus touchées d'abord. */
  enDifficulte: z.array(z.strictObject({ ...Ref, criticite: Criticite, motifs: z.array(MotifDifficulte) })),
  ecarts: z.array(z.strictObject({ ...Ref, propose: ClassementTime, decide: ClassementTime, justification: z.string().nullable() })),
  legende: z.strictObject({
    tailles: z.array(z.strictObject({ utilisateurs: z.number().int(), rayon: z.number() })),
    tranches: z.array(z.strictObject({ code: TrancheFin, de: z.number().int().nullable(), a: z.number().int().nullable() })),
  }),
  filtres: z.strictObject({ domaines: z.array(z.string()), domaine: z.string().nullable(), criticite: Criticite.nullable() }),
  gestes: z.strictObject({ exporterPptx: Geste, noter: Geste }),
})
export type CarteTime = z.infer<typeof CarteTime>

export const AxeApercu = z.strictObject({
  proposition: PropositionNote,
  options: z.array(OptionRetenue),
  /** Note et mode qui seraient retenus, `null` : rien à retenir sur cet axe. */
  choix: ChoixRetenue.nullable(),
  motifDemande: z.boolean(),
})

export const ApercuNotation = z.strictObject({
  sante: AxeApercu,
  adequation: AxeApercu,
  finDeSupport: z.strictObject({ niveau: NiveauFinDeSupport, le: DateIso.nullable(), ref: z.string().nullable(), objet: z.string().nullable() }).nullable(),
  time: TimeLigne,
  prioriteRefonte: PrioriteRefonte.nullable(),
})
export type ApercuNotation = z.infer<typeof ApercuNotation>

export const TechnologieUtilisee = z.strictObject({
  technologie: TecId,
  titre: z.string(),
  versions: z.array(z.strictObject({ cycle: z.string(), fin: DateIso.nullable(), atteinte: z.boolean(), niveau: NiveauFinDeSupport.nullable() })),
  /** Le plus mauvais niveau de ses versions, `null` sans date. */
  niveau: NiveauFinDeSupport.nullable(),
})

export const OngletNotation = z.strictObject({
  application: z.strictObject({ id: AppId, titre: z.string(), criticite: Criticite }),
  notation: NotationApplication,
  apercu: ApercuNotation,
  choix: z.strictObject({ sante: z.string().nullable(), adequation: z.string().nullable() }),
  technologies: z.array(TechnologieUtilisee),
  /** Technologies que l'on peut lier (actives, pas déjà liées) et leurs versions (m9) : le front ne filtre rien. */
  ajoutables: z.array(z.strictObject({ technologie: TecId, titre: z.string(), versions: z.array(z.string()) })),
  /** Motifs « à revoir » de la notation, prêts à afficher. */
  signaux: z.array(SignalEcran),
  /** Dernière demande à l'assistant (UX-E10-F12), `null` sans demande. */
  propositions: PropositionsEcran.nullable(),
  /** `assistant` : demander ; `propositions` : retenir ou rejeter une proposition. */
  gestes: z.strictObject({ noter: Geste, revue: Geste, technologies: Geste, assistant: Geste, propositions: Geste }),
  /** Noms des auteurs cités (saisie des critères, note retenue), par identifiant. */
  noms: SortieNoms,
})
export type OngletNotation = z.infer<typeof OngletNotation>

export const SyntheseNotation = z.strictObject({
  notation: NotationApplication,
  decisionTime: z.strictObject({ id: DecisionId, le: DateIso }).nullable(),
  signaux: z.array(SignalEcran),
  /** Propositions de l'assistant en attente, avec leur effet sur la note proposée de l'axe (RG-IAN-07, audit M4). */
  assistant: z.array(PropositionEcran),
  noter: Geste,
  noms: SortieNoms,
})
export type SyntheseNotation = z.infer<typeof SyntheseNotation>


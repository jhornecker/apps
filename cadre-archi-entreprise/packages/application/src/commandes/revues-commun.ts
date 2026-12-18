import {
  attendusDeLaPreparation, controlerSeance, err, estPersonneDesignee, ok, placementsDeInitiative, RevueIniId, syntheseCourante, type InstanceId,
  type ContexteAttendus, type ContexteMontants, type Decision, type Initiative, type IniId, type Lien, type ParametrageValidation, type Result, type RevueEngagement, type TypeInstance, type TypeRevue,
  contexteMontants, revueFranchie,
} from '@cadre/domaine'
import { budgetActif } from '../extensions.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { exerciceParDefaut } from '../requetes/exercice.ts'
import { exerciceCalcul } from '../requetes/tjm-exercice.ts'
import { tousVisibles } from '../requetes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { charger, ecrireObjet, enEcriture, noteAction, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { parametrageValidation } from './validation.ts'

// Socle des commandes de la revue d'engagement (UX-E21-R4, LLD `docs/lld/revue-engagement.md` § 2.8) : garde commune (rôle de la matrice, puis architecte ou porteur de
// SES initiatives, initiative non finale, écriture exclusive), lecture du contexte de budget et d'attendus. Aucune règle métier ici : elles sont dans le domaine.

export type DepsRevues = DepsEcriture

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']

/** Initiative d'une revue (`INI-001-E3` → `INI-001`) ; un identifiant mal formé est refusé avant toute lecture. */
export const initiativeDeRevue = (revue: string): Result<{ revue: RevueIniId; initiative: IniId }, ErreurCommande> => {
  const lu = RevueIniId.safeParse(revue)
  if (!lu.success) return err(validation('revue', 'revue_invalide'))
  return ok({ revue: lu.data, initiative: lu.data.slice(0, lu.data.lastIndexOf('-E')) as IniId })
}

/** Le chemin désigne l'initiative (`id`) : la revue doit lui appartenir. */
export const revueDeLInitiative = (revue: string, id: string | undefined): Result<{ revue: RevueIniId; initiative: IniId }, ErreurCommande> => {
  const lue = initiativeDeRevue(revue)
  if (!lue.ok) return lue
  return id === undefined || id === lue.valeur.initiative ? lue : err(validation('revue', 'revue_hors_initiative'))
}

/**
 * Droit sur les revues d'une initiative : l'architecte partout, le porteur sur SES initiatives (porteur désigné ou créateur) quel que soit leur état non final
 * (une revue intermédiaire se demande en cours de projet, après l'arbitrage : `roleSurObjet`, limité aux états d'instruction, ne convient pas).
 */
export const peutAgirSurRevues = (i: Initiative, u: Utilisateur): boolean =>
  u.roles.includes('architecte') || (u.roles.includes('porteur') && (estPersonneDesignee(i.porteur, u.id, u.idAnnuaire) || i.creePar === u.id))

export type ContexteRevue = { readonly initiative: Initiative; readonly utilisateur: Utilisateur; readonly param: ParametrageValidation }

/** Garde commune des commandes qui modifient une initiative : exclusif (verrou), rôle, initiative non finale ; `faire` rend ce qu'il veut (il écrit lui-même). */
export const surInitiative = async <T>(
  deps: DepsRevues, action: Action, id: IniId, faire: (c: ContexteRevue) => Promise<Result<T, ErreurCommande>>,
): Promise<Result<T, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const utilisateur = acces.valeur
  return enEcriture(async () => {
    const lue = await charger(deps.depot, id, 'initiative')
    if (!lue.ok) return lue
    if (!peutAgirSurRevues(lue.valeur, utilisateur)) {
      deps.journal.refus({ utilisateur: utilisateur.id, usecase: action, raison: 'role_insuffisant', objet: id })
      return err({ code: 'non_autorise', usecase: action })
    }
    const final = refuserSiFinal(lue.valeur, FINALS)
    if (!final.ok) return final
    return faire({ initiative: lue.valeur, utilisateur, param: await parametrageValidation(deps) })
  })
}

/** Valide puis écrit une initiative, avec la note d'écriture du use case (action, motif composé par le code ou saisi). */
export const ecrireInitiative = async (deps: DepsRevues, i: Initiative, auteur: string, action: string, motif?: string): Promise<Result<Initiative, ErreurCommande>> => {
  const prepare = await preparer(deps, i, auteur)
  if (!prepare.ok) return prepare
  const ecrit = await ecrireObjet(deps, prepare.valeur, auteur, noteAction(action, motif === undefined ? {} : { motif }))
  return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
}

/** Décisions liées à une revue (lien `franchit { revue }`), toutes issues confondues. */
export const decisionsDeRevue = async (deps: Pick<DepsRevues, 'depot'>, revue: string): Promise<readonly Decision[]> =>
  (await deps.depot.lister('decision')).filter((o): o is Decision => o.type === 'decision' && o.liens.some((l) => l.type === 'franchit' && l.revue === revue))

/** Décision ouverte (brouillon ou soumise) d'une revue, s'il y en a une. */
export const decisionOuverteDe = (decisions: readonly Decision[]): Decision | undefined => decisions.find((d) => d.statut === 'brouillon' || d.statut === 'soumise')

/** La revue d'une initiative, ou introuvable. */
export const trouverRevue = (i: Initiative, revue: RevueIniId): Result<RevueEngagement, ErreurCommande> => {
  const r = i.revues.find((x) => x.id === revue)
  return r === undefined ? err({ code: 'objet_introuvable', id: revue }) : ok(r)
}

/**
 * Contexte de montants de la règle d'ajustement : `null` sans l'extension Budget (seule la durée existe) ; avec elle, l'exercice par défaut (le plus récent qui a une
 * campagne en cours, sinon le plus récent ouvert). Sans exercice, un montant ne peut être ni contrôlé ni écrit : `exercice_introuvable`.
 */
export const contexteBudgetRevue = async (deps: DepsRevues, i: Initiative): Promise<Result<ContexteMontants | null, ErreurCommande>> => {
  if (!budgetActif(deps)) return ok(null)
  const exercice = exerciceParDefaut(await tousVisibles(deps, 'exercice'))
  return exercice === undefined ? err(validation('exercice', 'exercice_introuvable')) : ok(contexteMontants(await exerciceCalcul(deps, exercice), i.portefeuille, i.equipe))
}

/** Le budget vu à la saisie : coût total alloué (nul sans Budget) et durée. */
export const syntheseDeRevue = (i: Initiative, contexte: ContexteMontants | null) => syntheseCourante(i, contexte)

/** Attendus à constater : date du jour, extension Budget, débuts de lots d'après les dates de l'initiative et de ses lots. */
export const contexteAttendusRevue = (deps: Pick<DepsRevues, 'horloge' | 'extensions'>, i: Initiative): ContexteAttendus => ({
  aujourdhui: deps.horloge.aujourdhui(),
  budgetActif: budgetActif(deps),
  debutsLots: Object.fromEntries(Object.entries(placementsDeInitiative(i)).map(([lot, p]) => [lot, p.debut])),
  // Attendu `objectifs` : enjeux servis en direct. Un enjeu servi seulement par un gap n'est pas compté ici (contexte synchrone, sans lecture des gaps) : limite connue, à lever en W2.
  enjeuxServis: i.liens.filter((l) => l.type === 'sert').length,
})

/** Attendus du paramétrage du type : porte A ou B, ou revue intermédiaire. */
export const attendusParametres = (param: ParametrageValidation, type: TypeRevue): readonly string[] => (type === 'intermediaire' ? param.revues.intermediaire.attendus : param.portes[type].attendus)

/**
 * Attendus d'une revue **ouverte** pour la préparation (RG-PB-02) : ceux du paramétrage, et, pour la porte B sans porte A franchie, ceux de la demande et de la
 * porte A en tête. Une revue tranchée garde ceux du paramétrage (son instantané fait foi).
 */
export const attendusDeLaRevue = (param: ParametrageValidation, revue: Pick<RevueEngagement, 'type' | 'issue'>, i: Pick<Initiative, 'revues'>): readonly string[] =>
  attendusDeLaPreparation(revue.type, attendusParametres(param, revue.type), revue.issue === null && !i.revues.some((r) => r.type === 'a' && revueFranchie(r)))

/** Instance qui passe la revue : celle de la revue, sinon celle du paramétrage du type. */
export const instanceDeRevue = (param: ParametrageValidation, revue: Pick<RevueEngagement, 'type' | 'instance'>): TypeInstance =>
  revue.instance ?? (revue.type === 'intermediaire' ? param.revues.intermediaire.instance : param.portes[revue.type].instance)

/** Libellé composé par le code (ID et paramétrage seulement, jamais de saisie libre) : « Porte B · Lancement ». */
export const libelleDeType = (param: ParametrageValidation, type: TypeRevue): string =>
  type === 'intermediaire' ? param.revues.intermediaire.libelle : `Porte ${type.toUpperCase()} · ${param.portes[type].libelle}`

/** Séance choisie pour une revue : elle existe, convient (type d'instance, portefeuille) ; passée ou close, elle est acceptée et signalée (RG-REV-05). Partagé par `modifierRevue` et `replanifierPoint`. */
export const verifierSeanceRevue = async (
  deps: DepsRevues, c: Pick<ContexteRevue, 'initiative' | 'param'>, revue: Pick<RevueEngagement, 'id' | 'type' | 'instance'>, seance: InstanceId,
): Promise<Result<{ regularisation: boolean }, ErreurCommande>> => {
  const lue = await charger(deps.depot, seance, 'instance')
  if (!lue.ok) return lue
  return controlerSeance(revue, lue.valeur, { portefeuille: c.initiative.portefeuille, instanceDuType: instanceDeRevue(c.param, revue), aujourdhui: deps.horloge.aujourdhui() })
}

/** Liens d'une décision après un changement de séance de sa revue : l'ancienne inscription (sans issue) est remplacée par la nouvelle (ordre et durée repris si donnés). */
export const liensApresSeance = (
  liens: readonly Lien[], avant: string | null, apres: InstanceId | null, reprise: { readonly ordre: number | null; readonly dureeMin: number | null } = { ordre: null, dureeMin: null },
): Lien[] => [
  ...liens.filter((l) => !(l.type === 'inscrit_a' && l.cible === avant && l.issue === null)),
  ...(apres === null ? [] : [{ type: 'inscrit_a' as const, cible: apres, ordre: reprise.ordre, dureeMin: reprise.dureeMin, issue: null }]),
]

/** Revue d'engagement visée par une décision `porte` (lien `franchit`) avec son initiative ; `null` pour toute autre décision. Une revue ou une initiative introuvable est une erreur. */
export const revueDeLaDecision = async (
  deps: Pick<DepsRevues, 'depot'>, d: Pick<Decision, 'typeDecision' | 'liens'>,
): Promise<Result<{ readonly initiative: Initiative; readonly revue: RevueEngagement } | null, ErreurCommande>> => {
  const franchit = d.liens.find((l): l is Extract<Lien, { type: 'franchit' }> => l.type === 'franchit')
  if (d.typeDecision !== 'porte' || franchit === undefined) return ok(null)
  const ini = await charger(deps.depot, franchit.cible, 'initiative')
  if (!ini.ok) return ini
  const revue = trouverRevue(ini.valeur, franchit.revue)
  return revue.ok ? ok({ initiative: ini.valeur, revue: revue.valeur }) : revue
}

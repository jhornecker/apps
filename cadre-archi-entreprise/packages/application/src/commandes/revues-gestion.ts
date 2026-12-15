import {
  controlerSeance, demandeDepuisChiffrage, EcartBudgetDemande, err, InstanceId, IniId, MotifDemandeRevue, NatureDemande, ok, PerimetreRevue, refusBudgetRevue, refusModification, refusPerimetre, refusPreparation, REVUES_MAX, RevueIniId,
  TypeRevue, type BudgetProposeRevue, type ContexteMontants, type DateIso, type Decision, type Initiative, type Lien, type Result, type RevueEngagement,
} from '@cadre/domaine'
import { z } from 'zod'
import { charger, ecrireObjet, preparer, validation, type ErreurCommande } from './commun.ts'
import {
  contexteBudgetRevue, decisionOuverteDe, decisionsDeRevue, ecrireInitiative, instanceDeRevue, revueDeLInitiative, surInitiative, syntheseDeRevue, trouverRevue, type DepsRevues, type ContexteRevue,
} from './revues-commun.ts'
import { evenementDecision } from './trace-decision.ts'

// Préparer, modifier et retirer une revue d'engagement (UX-E21-R4, LLD § 2.8). Rien ne bloque au-delà des règles nommées (RG-REV-01, 03, 04, 05, 25) ; le budget demandé est
// contrôlé par la règle d'ajustement dès la préparation (RG-AJU-01), jamais découvert à l'acceptation.

/** Texte libre : sans caractères de contrôle (jamais de balisage interprété : l'affichage est échappé et assaini). */
const texteLibre = (max: number) => z.string().trim().max(max).transform((t) => t.replaceAll(/\p{Cc}/gu, ' ').trim())

const Total = z.strictObject({ montant: z.number().finite().nullable().default(null), dureeTrimestres: z.number().int().nullable().default(null) })

/** Budget demandé, saisi au choix en **supplément** (`ecart`) ou en **total** (`total` : budget du périmètre couvert après la revue) ; rangé en écart (D21). */
export const EntreeBudgetPropose = z
  .strictObject({ ecart: EcartBudgetDemande.optional(), total: Total.optional() })
  .refine((b) => (b.ecart === undefined) !== (b.total === undefined), { message: 'ecart_ou_total' })
export type EntreeBudgetPropose = z.input<typeof EntreeBudgetPropose>

export const EntreePreparerRevue = z.strictObject({
  id: IniId,
  type: TypeRevue,
  perimetre: PerimetreRevue.optional(),
  motif: MotifDemandeRevue.nullable().optional(),
  precision: texteLibre(500).nullable().optional(),
  seance: InstanceId.nullable().optional(),
  nature: NatureDemande.nullable().optional(),
  budgetPropose: EntreeBudgetPropose.nullable().optional(),
})
export type EntreePreparerRevue = z.input<typeof EntreePreparerRevue>

export const EntreeModifierRevue = z.strictObject({
  id: IniId.optional(),
  revue: RevueIniId,
  seance: InstanceId.nullable().optional(),
  perimetre: PerimetreRevue.optional(),
  motif: MotifDemandeRevue.nullable().optional(),
  precision: texteLibre(500).nullable().optional(),
  nature: NatureDemande.nullable().optional(),
  budgetPropose: EntreeBudgetPropose.nullable().optional(),
})
export type EntreeModifierRevue = z.input<typeof EntreeModifierRevue>

export const EntreeRetirerRevue = z.strictObject({ id: IniId.optional(), revue: RevueIniId, motif: texteLibre(500) })
export type EntreeRetirerRevue = z.input<typeof EntreeRetirerRevue>

/** Ce que rendent `preparerRevue` et `modifierRevue` : la revue, et si sa séance est passée ou close (« régularisation », RG-REV-05). */
export type ResultatRevue = { readonly revue: RevueEngagement; readonly regularisation: boolean }

const invalide = (e: z.ZodError): ErreurCommande => validation(e.issues[0]?.path.join('.') ?? '', e.issues[0]?.message ?? 'invalide')

/** Budget proposé rangé en écart au budget vu à la saisie (T4) ; contrôlé par la règle d'ajustement (RG-AJU-01) et par le type (porte A : montant seul, Q12). */
const construireBudget = (
  i: Initiative, type: RevueEngagement['type'], revue: string, saisie: z.output<typeof EntreeBudgetPropose>, contexte: ContexteMontants | null, auteur: AuteurSaisie,
): Result<BudgetProposeRevue, ErreurCommande> => {
  const vu = syntheseDeRevue(i, contexte)
  const ecart = saisie.ecart ?? {
    montant: saisie.total?.montant == null ? null : saisie.total.montant - (vu.montant ?? 0),
    dureeTrimestres: saisie.total?.dureeTrimestres == null ? null : saisie.total.dureeTrimestres - (vu.dureeTrimestres ?? 0),
  }
  // Sans l'extension Budget, seule la durée existe (§ 2.2).
  if (ecart.montant !== null && contexte === null) return err({ code: 'extension_inactive', extension: 'budget' })
  if (type === 'a' && ecart.dureeTrimestres !== null) return err(validation('budgetPropose.dureeTrimestres', 'duree_porte_a'))
  const refus = refusBudgetRevue(i, contexte, revue, ecart.montant)
  if (refus !== null) return err(refus)
  // UX-E32-F04 : la trace est posée par le code ; « chiffrage » quand la demande enregistrée est celle que le serveur proposait, « personne » sinon.
  const proposee = demandeDepuisChiffrage(i, { type, perimetre: auteur.perimetre }, contexte, vu)
  const origine = proposee !== null && proposee.ecart.montant === ecart.montant && proposee.ecart.dureeTrimestres === ecart.dureeTrimestres ? 'chiffrage' : 'personne'
  return ok({ avantVu: { montant: vu.montant, dureeTrimestres: vu.dureeTrimestres }, ecart, trace: { par: auteur.par, le: auteur.le, origine } })
}

/** Qui enregistre la demande, quand, et sur quel périmètre (pour reconnaître une demande reprise du chiffrage). */
type AuteurSaisie = { readonly par: string; readonly le: DateIso; readonly perimetre: RevueEngagement['perimetre'] }

/** Séance choisie : elle existe, convient (type d'instance, portefeuille) ; passée ou close, elle est acceptée et signalée (RG-REV-05). */
const verifierSeance = async (
  deps: DepsRevues, c: ContexteRevue, revue: Pick<RevueEngagement, 'id' | 'type' | 'instance'>, seance: z.output<typeof InstanceId>,
): Promise<Result<{ regularisation: boolean }, ErreurCommande>> => {
  const lue = await charger(deps.depot, seance, 'instance')
  if (!lue.ok) return lue
  return controlerSeance(revue, lue.valeur, { portefeuille: c.initiative.portefeuille, instanceDuType: instanceDeRevue(c.param, revue), aujourdhui: deps.horloge.aujourdhui() })
}

/** Le budget (avec son contexte) n'est lu que si une demande chiffrée est saisie : une revue sans budget ne dépend pas d'un exercice. */
const budgetSaisi = async (
  deps: DepsRevues, i: Initiative, type: RevueEngagement['type'], revue: string, saisie: z.output<typeof EntreeBudgetPropose> | null | undefined, auteur: AuteurSaisie,
): Promise<Result<BudgetProposeRevue | null | undefined, ErreurCommande>> => {
  if (saisie === undefined || saisie === null) return ok(saisie)
  const contexte = await contexteBudgetRevue(deps, i)
  if (!contexte.ok) return contexte
  return construireBudget(i, type, revue, saisie, contexte.valeur, auteur)
}

/**
 * Prépare une revue d'engagement (porte A, porte B ou revue intermédiaire) : un geste de demande, jamais imposé. Refus : une revue du type déjà franchie ou déjà ouverte
 * (RG-REV-01), intermédiaire hors réalisation (RG-REV-03), périmètre (RG-REV-25), séance qui ne convient pas (RG-REV-05), budget refusé par la règle d'ajustement
 * (RG-AJU-01). L'identifiant `INI-001-E3` est attribué par le serveur et jamais réutilisé. Architecte, ou porteur de ses initiatives.
 */
export const preparerRevue =
  (deps: DepsRevues) =>
  async (entree: EntreePreparerRevue): Promise<Result<ResultatRevue, ErreurCommande>> => {
    const lu = EntreePreparerRevue.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    return surInitiative(deps, 'preparerRevue', e.id, async (c) => {
      const i = c.initiative
      if (i.revues.length >= REVUES_MAX) return err(validation('revues', 'trop_de_revues'))
      const refus = refusPreparation(i, e.type)
      if (refus !== null) return err(refus)
      if (e.type === 'intermediaire' && (e.motif ?? null) === null) return err(validation('motif', 'motif_requis'))
      if (e.type !== 'intermediaire' && (e.motif ?? null) !== null) return err(validation('motif', 'motif_intermediaire_seulement'))
      const perimetre = e.perimetre ?? { portee: 'initiative' as const }
      const refusPerim = refusPerimetre(i, e.type, perimetre)
      if (refusPerim !== null) return err(refusPerim)
      const compteur = i.compteurRevues + 1
      const id = RevueIniId.safeParse(`${i.id}-E${String(compteur)}`)
      if (!id.success) return err(validation('revues', 'trop_de_revues'))
      let regularisation = false
      if (e.seance !== undefined && e.seance !== null) {
        const s = await verifierSeance(deps, c, { id: id.data, type: e.type, instance: null }, e.seance)
        if (!s.ok) return s
        regularisation = s.valeur.regularisation
      }
      const budget = await budgetSaisi(deps, i, e.type, id.data, e.budgetPropose, { par: c.utilisateur.id, le: deps.horloge.aujourdhui(), perimetre })
      if (!budget.ok) return budget
      const revue: RevueEngagement = {
        id: id.data, type: e.type, perimetre, motif: e.motif ?? null, precision: e.precision ?? null, seance: e.seance ?? null, instance: null, nature: e.nature ?? null,
        budgetPropose: budget.valeur ?? null, attendus: [], instantane: null, avisArchi: null, avis: null, decision: null, issue: null, trancheeLe: null, reouvertures: [],
        creeLe: deps.horloge.aujourdhui(), creePar: c.utilisateur.id,
      }
      const ecrit = await ecrireInitiative(deps, { ...i, revues: [...i.revues, revue], compteurRevues: compteur }, c.utilisateur.id, 'preparerRevue', revue.id)
      return ecrit.ok ? ok({ revue, regularisation }) : ecrit
    })
  }

/** Lien d'inscription de la décision à la séance de la revue : l'ancienne inscription (sans issue) est remplacée. */
const liensApresSeance = (liens: readonly Lien[], avant: string | null, apres: z.output<typeof InstanceId> | null): Lien[] => [
  ...liens.filter((l) => !(l.type === 'inscrit_a' && l.cible === avant && l.issue === null)),
  ...(apres === null ? [] : [{ type: 'inscrit_a' as const, cible: apres, ordre: null, dureeMin: null, issue: null }]),
]

/**
 * Modifie une revue non tranchée : séance, périmètre, motif, précision, nature, budget proposé. Refusée si tranchée ; la séance seule se change même quand une décision est
 * soumise (RG-REV-04). `budgetPropose: null` efface la demande. Changer la séance déplace l'inscription de la décision ouverte de la revue.
 */
export const modifierRevue =
  (deps: DepsRevues) =>
  async (entree: EntreeModifierRevue): Promise<Result<ResultatRevue, ErreurCommande>> => {
    const lu = EntreeModifierRevue.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    const cible = revueDeLInitiative(e.revue, e.id)
    if (!cible.ok) return cible
    return surInitiative(deps, 'modifierRevue', cible.valeur.initiative, async (c) => {
      const i = c.initiative
      const trouvee = trouverRevue(i, cible.valeur.revue)
      if (!trouvee.ok) return trouvee
      const avant = trouvee.valeur
      const seanceSeule = e.perimetre === undefined && e.motif === undefined && e.precision === undefined && e.nature === undefined && e.budgetPropose === undefined
      const decisions = await decisionsDeRevue(deps, avant.id)
      const refus = refusModification(avant, seanceSeule ? 'seance' : 'modifier', decisions.some((d) => d.statut === 'soumise'))
      if (refus !== null) return err(refus)
      if (e.perimetre !== undefined) {
        const r = refusPerimetre(i, avant.type, e.perimetre)
        if (r !== null) return err(r)
      }
      if (e.motif !== undefined && (avant.type === 'intermediaire' ? e.motif === null : e.motif !== null)) return err(validation('motif', avant.type === 'intermediaire' ? 'motif_requis' : 'motif_intermediaire_seulement'))
      let regularisation = false
      if (e.seance !== undefined && e.seance !== null) {
        const s = await verifierSeance(deps, c, avant, e.seance)
        if (!s.ok) return s
        regularisation = s.valeur.regularisation
      }
      const budget = await budgetSaisi(deps, i, avant.type, avant.id, e.budgetPropose, { par: c.utilisateur.id, le: deps.horloge.aujourdhui(), perimetre: e.perimetre ?? avant.perimetre })
      if (!budget.ok) return budget
      // Une écriture sans changement réel ne touche pas la trace (UX-E32-F01).
      const precedente = avant.budgetPropose
      const gardeTrace = budget.valeur != null && precedente !== null && precedente.trace !== null && precedente.ecart.montant === budget.valeur.ecart.montant && precedente.ecart.dureeTrimestres === budget.valeur.ecart.dureeTrimestres
      const demandeSaisie = gardeTrace && budget.valeur != null ? { ...budget.valeur, trace: precedente?.trace ?? null } : budget.valeur
      const revue: RevueEngagement = {
        ...avant,
        ...(e.perimetre === undefined ? {} : { perimetre: e.perimetre }),
        ...(e.motif === undefined ? {} : { motif: e.motif }),
        ...(e.precision === undefined ? {} : { precision: e.precision }),
        ...(e.seance === undefined ? {} : { seance: e.seance }),
        ...(e.nature === undefined ? {} : { nature: e.nature }),
        ...(demandeSaisie === undefined ? {} : { budgetPropose: demandeSaisie }),
      }
      const ouverte = decisionOuverteDe(decisions)
      const auteur = c.utilisateur.id
      // La décision ouverte suit la séance de la revue (inscription). Tout est validé avant la première écriture.
      let decision: Decision | null = null
      if (ouverte !== undefined && e.seance !== undefined && e.seance !== avant.seance) {
        const preparee = await preparer(deps, { ...ouverte, liens: liensApresSeance(ouverte.liens, avant.seance, e.seance), trace: [...ouverte.trace, evenementDecision(ouverte, { date: deps.horloge.aujourdhui(), auteur }, { nature: 'transition', vers: ouverte.statut, motif: `Séance de la revue ${avant.id} modifiée` })] }, auteur)
        if (!preparee.ok) return preparee
        decision = preparee.valeur as Decision
      }
      const ecrit = await ecrireInitiative(deps, { ...i, revues: i.revues.map((r) => (r.id === revue.id ? revue : r)) }, auteur, 'modifierRevue', revue.id)
      if (!ecrit.ok) return ecrit
      if (decision !== null) {
        const d = await ecrireObjet(deps, decision, auteur)
        if (!d.ok) return d
      }
      return ok({ revue, regularisation })
    })
  }

/**
 * Retire une revue : refusée si elle est tranchée ou si une décision est ouverte (brouillon ou soumise : on ne laisse pas une décision sans revue, RG-REV-04). Le motif est
 * obligatoire et tracé dans la note d'écriture ; le compteur ne baisse pas, l'identifiant ne sera jamais réutilisé.
 */
export const retirerRevue =
  (deps: DepsRevues) =>
  async (entree: EntreeRetirerRevue): Promise<Result<{ readonly revue: RevueIniId }, ErreurCommande>> => {
    const lu = EntreeRetirerRevue.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    if (e.motif === '') return err(validation('motif', 'motif_requis'))
    const cible = revueDeLInitiative(e.revue, e.id)
    if (!cible.ok) return cible
    return surInitiative(deps, 'retirerRevue', cible.valeur.initiative, async (c) => {
      const trouvee = trouverRevue(c.initiative, cible.valeur.revue)
      if (!trouvee.ok) return trouvee
      const refus = refusModification(trouvee.valeur, 'retirer', decisionOuverteDe(await decisionsDeRevue(deps, trouvee.valeur.id)) !== undefined)
      if (refus !== null) return err(refus)
      const ecrit = await ecrireInitiative(deps, { ...c.initiative, revues: c.initiative.revues.filter((r) => r.id !== trouvee.valeur.id) }, c.utilisateur.id, 'retirerRevue', e.motif)
      return ecrit.ok ? ok({ revue: trouvee.valeur.id }) : ecrit
    })
  }

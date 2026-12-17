import type { DecisionId} from '@cadre/domaine';
import {
  compositionAllouee, err, ExerciceId, IniId, InstanceId, natureDemande, ok, ventilationBlocAnnuelle, type Decision, type DemandeBudgetaire, type Initiative, type Instance, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget, extensionsActives } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { objetVisible } from '@cadre/domaine'
import { exerciceDuJour } from './budget-initiative.ts'
import { chargerCampagne, type DepsCampagne } from './campagne.ts'
import { tousVisibles } from './commun.ts'
import { perimetreBudgetDe, type PerimetreBudget } from './perimetre-budget.ts'
import { roleArchitecteOuPorteurDeLaSienne } from '../securite/role-initiative.ts'
import { chargerPeriode } from './synthese-campagnes.ts'
import type { ParametragePerimetres } from '../ports/parametrage-perimetres.ts'

// Lectures des demandes budgétaires (UX-E39, LLD `docs/lld/demandes-budgetaires.md` § 2.7) : le serveur calcule le total, l'enveloppe restante par portefeuille, les issues et les gestes ;
// le front affiche. Une demande n'apparaît que si l'utilisateur voit son initiative (périmètre budget) et que l'extension Budget est active ; un objet invisible n'est ni compté ni nommé.

export type DepsDemandes = DepsCampagne & { perimetres?: ParametragePerimetres | undefined }

export type IssueDemande = 'accordee' | 'accordee_partiellement' | 'refusee' | 'reportee'

export type LigneDemande = {
  readonly decision: DecisionId
  readonly initiative: IniId
  readonly titre: string
  readonly portefeuille: string | null
  readonly motif: DemandeBudgetaire['motif']
  readonly sens: DemandeBudgetaire['sens']
  /** `capex`, `opex` ou `capex_opex`, calculée. */
  readonly nature: 'capex' | 'opex' | 'capex_opex'
  readonly montant: number
  readonly capex: number
  readonly opex: number
  readonly exercice: string | null
  readonly statut: string
  readonly issue: IssueDemande | null
  readonly accorde: DemandeBudgetaire['accorde']
  readonly justification: string
  readonly demandeLe: string
  readonly demandePar: string
  readonly ordre: number | null
}

const montantSigne = (l: Pick<LigneDemande, 'sens' | 'montant'>): number => (l.sens === 'baisse' ? -l.montant : l.montant)

/** Issue d'une demande, calculée : l'option retenue (ou l'issue `reporte` du point de la séance) ; nulle tant que rien n'est rendu. */
const issueDe = (d: Decision, seance: InstanceId | null): IssueDemande | null => {
  const lien = d.liens.find((l): l is Extract<Decision['liens'][number], { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.cible === seance)
  if (d.statut === 'soumise' || d.statut === 'brouillon') return lien?.issue === 'reporte' ? 'reportee' : null
  if (d.statut === 'rejetee') return 'refusee'
  if (d.statut !== 'acceptee') return null
  const code = d.options.find((o) => o.id === d.optionRetenue)?.effet?.code
  return code === 'accorder' ? 'accordee' : code === 'accorder_partiel' ? 'accordee_partiellement' : 'refusee'
}

const ligneDe = (d: Decision, dem: DemandeBudgetaire, ini: Initiative, seance: InstanceId | null): LigneDemande => {
  const lien = d.liens.find((l): l is Extract<Decision['liens'][number], { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.cible === seance)
  return {
    decision: d.id, initiative: ini.id, titre: ini.titre, portefeuille: ini.portefeuille, motif: dem.motif, sens: dem.sens, nature: natureDemande(dem), montant: dem.montant, capex: dem.capex, opex: dem.opex,
    exercice: dem.exercice, statut: d.statut, issue: issueDe(d, seance), accorde: dem.accorde, justification: dem.justification, demandeLe: dem.demandeLe, demandePar: dem.demandePar, ordre: lien?.ordre ?? null,
  }
}

/** Demandes visibles de l'utilisateur : décision lue dans l'index, initiative dans son périmètre budget. */
const demandesVisibles = async (deps: DepsDemandes, perimetre: PerimetreBudget): Promise<{ decision: Decision; demande: DemandeBudgetaire; initiative: Initiative }[]> => {
  const initiatives = new Map((await tousVisibles(deps, 'initiative')).map((i) => [i.id, i] as const))
  return (await tousVisibles(deps, 'decision')).flatMap((d) => {
    const demande = d.demandeBudgetaire
    const initiative = demande === null ? undefined : initiatives.get(demande.initiative)
    return demande === null || initiative === undefined || !perimetre(initiative) ? [] : [{ decision: d, demande, initiative }]
  })
}

const seanceVisible = async (deps: DepsDemandes, id: InstanceId): Promise<Result<Instance, ErreurCommande>> => {
  const s = await deps.index.lire(id)
  return s?.type === 'instance' && objetVisible(s, extensionsActives(deps)) ? ok(s) : err({ code: 'objet_introuvable', id })
}

export type EnveloppePortefeuille = {
  readonly portefeuille: string
  readonly exercice: string
  /** Reste de l'enveloppe du portefeuille : `etat` `dedans` (disponible) ou `depasse` (dépassement), `total` toujours positif ; par nature quand l'exercice est ventilé. */
  readonly etat: 'dedans' | 'depasse'
  readonly total: number
  readonly capex: { readonly etat: 'dedans' | 'depasse'; readonly montant: number } | null
  readonly opex: { readonly etat: 'dedans' | 'depasse'; readonly montant: number } | null
}

/** Enveloppe restante des portefeuilles concernés, sur l'exercice de leurs demandes (ou celui du jour) : la synthèse unique du budget, jamais recalculée à la main. */
const enveloppesRestantes = async (deps: DepsDemandes, portefeuilles: readonly string[], exercice: ExerciceId | null): Promise<EnveloppePortefeuille[]> => {
  if (portefeuilles.length === 0) return []
  const cible = exercice ?? exerciceDuJour(await tousVisibles(deps, 'exercice'), deps.horloge.aujourdhui())?.id
  if (cible === undefined) return []
  const charge = await chargerCampagne(deps, cible)
  if (!charge.ok) return []
  const { cadre, lignes } = chargerPeriode(charge.valeur)
  return portefeuilles.flatMap((p) => {
    const v = ventilationBlocAnnuelle(cadre, lignes, p, charge.valeur.exercice.ventilation)
    return v === null || v.ecart.etat === null || v.ecart.total === null ? [] : [{
      portefeuille: p, exercice: cible, etat: v.ecart.etat, total: v.ecart.total,
      capex: v.ecart.capex === null || v.ecart.capex === undefined ? null : { etat: v.ecart.capex.etat, montant: v.ecart.capex.montant },
      opex: v.ecart.opex === null || v.ecart.opex === undefined ? null : { etat: v.ecart.opex.etat, montant: v.ecart.opex.montant },
    }]
  })
}

// --- Séance du comité d'investissement ---

export type PorteInscrite = { readonly decision: DecisionId; readonly titre: string; readonly statut: string; readonly issue: string | null }
export type LectureDemandesSeance = {
  readonly seance: InstanceId
  readonly lignes: readonly LigneDemande[]
  /** Somme des demandes inscrites, signée (une baisse compte en moins) : montant, part CAPEX et part OPEX ; refusées et reportées comprises tant que le comité n'a pas tranché (nombre : toutes). */
  readonly total: { readonly nombre: number; readonly montant: number; readonly capex: number; readonly opex: number }
  readonly enveloppes: readonly EnveloppePortefeuille[]
  readonly portes: readonly PorteInscrite[]
  readonly gestes: { readonly inscrire: boolean; readonly retirer: boolean; readonly rendre: boolean; readonly reporter: boolean }
}

export const lireDemandesSeance =
  (deps: DepsDemandes) =>
  async (entree: { id: InstanceId }): Promise<Result<LectureDemandesSeance, ErreurCommande>> => {
    const lu = InstanceId.safeParse(entree.id)
    if (!lu.success) return err(validation('id', 'valeur_invalide'))
    const acces = autoriser(deps, 'lireDemandesSeance', lu.data)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const seance = await seanceVisible(deps, lu.data)
    if (!seance.ok) return seance
    const u = acces.valeur
    const inscrite = (d: Decision): boolean => d.liens.some((l) => l.type === 'inscrit_a' && l.cible === lu.data)
    const visibles = (await demandesVisibles(deps, await perimetreBudgetDe(deps, u))).filter((x) => inscrite(x.decision))
    const lignes = visibles.map((x) => ligneDe(x.decision, x.demande, x.initiative, lu.data)).toSorted((a, b) => (a.ordre ?? 9999) - (b.ordre ?? 9999) || a.decision.localeCompare(b.decision))
    const signe = (n: number, l: LigneDemande): number => (l.sens === 'baisse' ? -n : n)
    const portes = (await tousVisibles(deps, 'decision')).filter((d) => d.typeDecision === 'porte' && inscrite(d)).map((d): PorteInscrite => ({
      decision: d.id, titre: d.titre, statut: d.statut, issue: d.liens.find((l): l is Extract<Decision['liens'][number], { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.cible === lu.data)?.issue ?? null,
    }))
    const exercices = lignes.flatMap((l) => (l.exercice === null ? [] : [l.exercice])).toSorted()
    const exercice = exercices.length === 0 ? null : ExerciceId.parse(exercices[0])
    const ouverte = seance.valeur.statut === 'planifiee' || seance.valeur.statut === 'ordre_du_jour_valide'
    const architecte = u.roles.includes('architecte')
    return ok({
      seance: lu.data, lignes,
      total: { nombre: lignes.length, montant: lignes.reduce((t, l) => t + montantSigne(l), 0), capex: lignes.reduce((t, l) => t + signe(l.capex, l), 0), opex: lignes.reduce((t, l) => t + signe(l.opex, l), 0) },
      enveloppes: await enveloppesRestantes(deps, [...new Set(lignes.flatMap((l) => (l.portefeuille === null ? [] : [l.portefeuille])))], exercice),
      portes,
      gestes: {
        inscrire: architecte && ouverte, retirer: architecte && ouverte,
        rendre: (u.roles.includes('decideur') || architecte) && (seance.valeur.statut === 'ordre_du_jour_valide' || seance.valeur.statut === 'tenue'),
        reporter: architecte && seance.valeur.statut === 'tenue',
      },
    })
  }

// --- À inscrire ---

export type LectureDemandesAInscrire = {
  readonly seance: InstanceId
  readonly demandes: readonly (LigneDemande & { readonly soumiseLe: string })[]
  readonly portes: readonly PorteInscrite[]
}

/** Demandes soumises sans inscription ouverte (une demande reportée y revient) et portes inscriptibles ; vide si la séance n'est pas du comité d'investissement. */
export const lireDemandesAInscrire =
  (deps: DepsDemandes) =>
  async (entree: { id: InstanceId }): Promise<Result<LectureDemandesAInscrire, ErreurCommande>> => {
    const lu = InstanceId.safeParse(entree.id)
    if (!lu.success) return err(validation('id', 'valeur_invalide'))
    const acces = autoriser(deps, 'lireDemandesAInscrire', lu.data)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const seance = await seanceVisible(deps, lu.data)
    if (!seance.ok) return seance
    if (seance.valeur.typeInstance !== 'comite_investissement') return ok({ seance: lu.data, demandes: [], portes: [] })
    const sansInscription = (d: Decision): boolean => (d.statut === 'soumise' || d.statut === 'brouillon') && !d.liens.some((l) => l.type === 'inscrit_a' && l.issue === null)
    const visibles = (await demandesVisibles(deps, await perimetreBudgetDe(deps, acces.valeur))).filter((x) => sansInscription(x.decision))
    const demandes = visibles.map((x) => ({ ...ligneDe(x.decision, x.demande, x.initiative, null), soumiseLe: x.demande.demandeLe })).toSorted((a, b) => a.decision.localeCompare(b.decision))
    const portes = (await tousVisibles(deps, 'decision')).filter((d) => d.typeDecision === 'porte' && d.demandeBudgetaire === null && sansInscription(d)).map((d): PorteInscrite => ({ decision: d.id, titre: d.titre, statut: d.statut, issue: null }))
    return ok({ seance: lu.data, demandes, portes })
  }

// --- Fiche de l'initiative ---

export type LectureDemandesInitiative = {
  readonly initiative: IniId
  readonly demandes: readonly LigneDemande[]
  readonly gestes: { readonly demander: { readonly permis: boolean; readonly raison: string | null } }
}

const refusDemander = (i: Initiative, u: { roles: readonly string[] }, estLaSienne: boolean, enCours: boolean): string | null =>
  u.roles.includes('lecteur') && u.roles.length === 1 ? 'role' : !u.roles.some((r) => r === 'architecte' || r === 'decideur') && !estLaSienne ? 'role'
    : ['cloturee', 'abandonnee'].includes(i.statut) ? 'etat' : enCours ? 'demande_deja_en_cours' : null

/** Les demandes d'une initiative (toutes) et le geste « demander un budget ». */
export const lireDemandesInitiative =
  (deps: DepsDemandes) =>
  async (entree: { id: IniId }): Promise<Result<LectureDemandesInitiative, ErreurCommande>> => {
    const lu = IniId.safeParse(entree.id)
    if (!lu.success) return err(validation('id', 'valeur_invalide'))
    const acces = autoriser(deps, 'lireDemandesInitiative', lu.data)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const i = await deps.index.lire(lu.data)
    const perimetre = await perimetreBudgetDe(deps, acces.valeur)
    if (i?.type !== 'initiative' || !perimetre(i)) return err({ code: 'objet_introuvable', id: lu.data })
    const siennes = (await demandesVisibles(deps, perimetre)).filter((x) => x.initiative.id === i.id)
    const lignes = siennes.map((x) => ligneDe(x.decision, x.demande, x.initiative, null)).toSorted((a, b) => b.decision.localeCompare(a.decision))
    const u = acces.valeur
    // Même règle que la commande `demanderBudget` (porteur désigné par texte ou par l'annuaire, ou créateur) : le geste servi ne diverge pas du contrôle.
    const sienne = roleArchitecteOuPorteurDeLaSienne(i, u)
    const enCours = siennes.some((x) => x.demande.motif === 'exercice' && (x.decision.statut === 'soumise' || x.decision.statut === 'brouillon'))
    const raison = refusDemander(i, u, sienne, false)
    return ok({ initiative: i.id, demandes: lignes, gestes: { demander: { permis: raison === null, raison: raison ?? (enCours ? 'autre_demande_en_cours' : null) } } })
  }

// --- Aperçu avant de demander ---

export const EntreeApercuDemande = z.strictObject({ id: IniId, exercice: ExerciceId.optional() })
export type ApercuDemande = {
  readonly initiative: IniId
  readonly exercice: string | null
  /** Budget actuel (coût alloué, ou demandé à défaut) et ses parts CAPEX et OPEX ; le serveur ne propose aucun montant. */
  readonly budget: { readonly total: number; readonly capex: number; readonly opex: number; readonly alloue: boolean }
  readonly demandesEnCours: readonly DecisionId[]
  readonly refus: string | null
}

export const apercuDemande =
  (deps: DepsDemandes) =>
  async (entree: z.input<typeof EntreeApercuDemande>): Promise<Result<ApercuDemande, ErreurCommande>> => {
    const lu = EntreeApercuDemande.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const acces = autoriser(deps, 'apercuDemande', lu.data.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const i = await deps.index.lire(lu.data.id)
    const perimetre = await perimetreBudgetDe(deps, acces.valeur)
    if (i?.type !== 'initiative' || !perimetre(i)) return err({ code: 'objet_introuvable', id: lu.data.id })
    const exercices = await tousVisibles(deps, 'exercice')
    const exercice = lu.data.exercice ?? exerciceDuJour(exercices.filter((e) => e.statut !== 'clos'), deps.horloge.aujourdhui())?.id ?? null
    if (lu.data.exercice !== undefined && exercices.find((e) => e.id === lu.data.exercice)?.statut === 'clos') {
      return ok({ initiative: i.id, exercice, budget: { total: 0, capex: 0, opex: 0, alloue: false }, demandesEnCours: [], refus: 'exercice_clos' })
    }
    const comp = compositionAllouee(i, 0)
    const alloue = i.coutTotalAlloue !== null
    const enCours = (await demandesVisibles(deps, perimetre)).filter((x) => x.initiative.id === i.id && (x.decision.statut === 'soumise' || x.decision.statut === 'brouillon')).map((x) => x.decision.id)
    const dejaPourExercice = (await demandesVisibles(deps, perimetre)).some((x) => x.initiative.id === i.id && x.demande.motif === 'exercice' && x.demande.exercice === exercice && (x.decision.statut === 'soumise' || x.decision.statut === 'brouillon'))
    return ok({
      initiative: i.id, exercice,
      budget: { total: Math.round(i.coutTotalAlloue ?? comp.capex + comp.opex), capex: Math.round(comp.capex), opex: Math.round(comp.opex), alloue },
      demandesEnCours: enCours, refus: ['cloturee', 'abandonnee'].includes(i.statut) ? 'etat' : dejaPourExercice ? 'demande_deja_en_cours' : null,
    })
  }

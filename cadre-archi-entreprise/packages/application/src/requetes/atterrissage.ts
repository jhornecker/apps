import { etaler, montantsInitiative, trimestresEtalables, PropositionEtaler, SituationAtterrissage, Trimestre, trimestreDeDate, type ContexteMontants, type DemandeBudgetaire, type Initiative } from '@cadre/domaine'
import { z } from 'zod'
import { roleArchitecteOuPorteurDeLaSienne } from '../securite/role-initiative.ts'
import { situationDe } from './atterrissage-calcul.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { SortieNoms } from './noms.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'

// Lecture de l'atterrissage d'une initiative (UX-E36, LLD § 4.6) : tout est calculé ici, le front n'additionne rien.

export const RaisonGesteAtterrissage = z.enum(['role', 'initiative_close', 'sans_trimestre', 'sans_depassement', 'rallonge_deja_demandee', 'aucune_rallonge', 'extension_inactive'])
export const GesteAtterrissage = z.strictObject({ permis: z.boolean(), raison: RaisonGesteAtterrissage.nullable() })
export type GesteAtterrissage = z.infer<typeof GesteAtterrissage>

export const LectureAtterrissage = SituationAtterrissage.extend({
  dernierReleve: z.strictObject({ trimestre: Trimestre, euros: z.number(), le: z.string(), par: z.string() }).nullable(),
  /** Proposition « Étaler » sur la durée prévue ; nulle sans écart. Une autre durée se demande par `etalerJusqua`. */
  etaler: PropositionEtaler.nullable(),
  /** Derniers trimestres entre lesquels « Étaler » peut s'arrêter (de la durée prévue à 8 trimestres après) ; `etalerJusqua` en choisit un. */
  jusquaPossibles: z.array(Trimestre),
  /** Empreinte de l'initiative à la lecture : les commandes la reprennent pour détecter une modification concurrente. */
  empreinte: z.string(),
  /** Vrai quand l'atterrissage projeté dépasse le budget (même seuil que la demande de rallonge, à l'euro). */
  enDepassement: z.boolean(),
  /** Prévu effectif total (modulations comprises) et part restant à consommer dans l'atterrissage, en euros. */
  totalPrevu: z.number(),
  restantProjete: z.number(),
  /** Part projetée de l'exercice : consommé, sinon modulé, sinon prévu, sur les quatre trimestres de l'exercice ; nulle sans exercice. Lue par l'en-tête de la fiche. */
  projeteExercice: z.number().nullable(),
  /** Trimestre courant du serveur (le dernier relevable). */
  trimestreCourant: Trimestre,
  /** Vrai quand l'initiative est chiffrée mais pas encore retenue : le budget est alors un coût demandé, pas un budget retenu. */
  nonRetenue: z.boolean(),
  /** Rallonge demandée ou accordée la plus récente de l'initiative (UX-E36 § 2.3), nulle sinon. */
  rallonge: z.strictObject({ decision: z.string(), statut: z.string(), montant: z.number(), capex: z.number(), opex: z.number(), justification: z.string(), demandeLe: z.string(), demandePar: z.string(), budgetSiAccordee: z.number(), ecartSiAccordee: z.number() }).nullable(),
  /** Noms des auteurs du relevé et de la rallonge (annuaire) ; absent quand la lecture n'en cite pas ou que l'annuaire ne répond pas. */
  noms: SortieNoms.optional(),
  gestes: z.strictObject({ relever: GesteAtterrissage, moduler: GesteAtterrissage, demanderRallonge: GesteAtterrissage, retirerRallonge: GesteAtterrissage }),
})
export type LectureAtterrissage = z.infer<typeof LectureAtterrissage>

const FINALS = ['cloturee', 'abandonnee']

const geste = (i: Initiative, u: Utilisateur, action: Action, debut: Trimestre | null): GesteAtterrissage => {
  if (!PERMISSIONS[action].some((r) => u.roles.includes(r))) return { permis: false, raison: 'role' }
  const surLesSiennes = u.roles.includes('architecte') || u.roles.includes('decideur') || roleArchitecteOuPorteurDeLaSienne(i, u)
  if (!surLesSiennes) return { permis: false, raison: 'role' }
  if (FINALS.includes(i.statut)) return { permis: false, raison: 'initiative_close' }
  if (debut === null) return { permis: false, raison: 'sans_trimestre' }
  return { permis: true, raison: null }
}

/** Rallonge lue sur une décision (la plus récente de l'initiative). */
export type RallongeLue = { readonly id: string; readonly statut: string; readonly demande: DemandeBudgetaire }

export const lireAtterrissage = (i: Initiative, ctx: ContexteMontants | null, u: Utilisateur, aujourdhui: string, rallonge: RallongeLue | null = null, etalerJusqua?: Trimestre): LectureAtterrissage => {
  const situation = situationDe(i, ctx, trimestreDeDate(aujourdhui))
  const dernier = [...i.consomme].sort((a, b) => (a.trimestre < b.trimestre ? 1 : -1))[0]
  const debut = i.demarrage ?? i.dateSouhaitee
  const relever = geste(i, u, 'releverConsomme', debut)
  const ouverte = rallonge !== null && (rallonge.statut === 'soumise' || rallonge.statut === 'brouillon')
  const demander: GesteAtterrissage = !relever.permis ? relever : ouverte ? { permis: false, raison: 'rallonge_deja_demandee' } : situation.ecart <= 0 ? { permis: false, raison: 'sans_depassement' } : { permis: true, raison: null }
  const retirer: GesteAtterrissage = !relever.permis ? relever : ouverte ? { permis: true, raison: null } : { permis: false, raison: 'aucune_rallonge' }
  return {
    ...situation,
    dernierReleve: dernier === undefined ? null : { trimestre: dernier.trimestre, euros: dernier.euros, le: dernier.le, par: dernier.par },
    jusquaPossibles: trimestresEtalables(situation),
    empreinte: empreinteObjet(i),
    enDepassement: situation.ecart > 0,
    totalPrevu: situation.trimestres.reduce((t, x) => t + (x.module ?? x.prevu), 0),
    restantProjete: situation.atterrissage - situation.consomme,
    projeteExercice: ctx === null ? null : situation.trimestres.filter((x) => ctx.trimestres.includes(x.trimestre)).reduce((t, x) => t + (x.consomme ?? x.module ?? x.prevu), 0),
    etaler: etaler(situation, etalerJusqua === undefined ? {} : { jusqua: etalerJusqua }),
    trimestreCourant: trimestreDeDate(aujourdhui),
    nonRetenue: ctx !== null && montantsInitiative(i, ctx).statutBudget === 'non_retenue',
    rallonge: rallonge === null ? null : {
      decision: rallonge.id, statut: rallonge.statut, montant: rallonge.demande.montant, capex: rallonge.demande.capex, opex: rallonge.demande.opex,
      justification: rallonge.demande.justification, demandeLe: rallonge.demande.demandeLe, demandePar: rallonge.demande.demandePar, budgetSiAccordee: situation.budget + rallonge.demande.montant, ecartSiAccordee: situation.atterrissage - (situation.budget + rallonge.demande.montant),
    },
    gestes: { relever, moduler: geste(i, u, 'modulerTrimestres', debut), demanderRallonge: demander, retirerRallonge: retirer },
  }
}

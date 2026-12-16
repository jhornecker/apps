import type { DecisionRevueVue, RevuesVue } from '@cadre/application'
import { SortieNoms } from '@cadre/application'
import {
  ALERTES_REVUE, AvisArchitecture, BudgetProposeRevue, DecisionId, DateIso, EcartBudgetDemande, LigneVolet, ETATS_REVUE_ENGAGEMENT, InstanceId, InstantaneRevue, IniId, IssueRevue,
  LotIniId, MATURITES_CHIFFRAGE, MotifDemandeRevue, NatureDemande, PersonneDesignee, RevueIniId, StatutAttendu, StatutDecision, TypeInstance, TypeRevue, ValidationInitiative, VoletBudget,
  CHOIX_DECISION,
} from '@cadre/domaine'
import { z } from 'zod'

// Sorties des lectures de revues (UX-E21-R4). Liées au type du use case (`satisfies`) : un champ ajouté côté application échoue ici à la compilation.
// `SortieValidation` (sorties.ts) reprend `SortieRevue` pour exposer `revues` dans la lecture de validation (R5).

const Geste = z.object({ permis: z.boolean(), raison: z.string().nullable() })
const Lot = z.object({ id: LotIniId, titre: z.string() })
const Perimetre = z.object({ portee: z.enum(['initiative', 'lots']), lots: z.array(Lot) })
const SeancePossible = z.object({ id: InstanceId, typeInstance: TypeInstance, date: DateIso, statut: z.enum(['planifiee', 'ordre_du_jour_valide', 'tenue', 'close']), jours: z.number().int().nullable(), charge: z.object({ points: z.number().int(), minutes: z.number().int(), dureeMin: z.number().int() }) })
const Seance = z.object({ id: InstanceId, typeInstance: TypeInstance, date: DateIso, statut: z.enum(['planifiee', 'ordre_du_jour_valide', 'tenue', 'close']), jours: z.number().int().nullable() })
const Maturite = z.enum(MATURITES_CHIFFRAGE)

const Indication = z.discriminatedUnion('code', [
  z.object({ code: z.literal('maturite'), maturite: Maturite }),
  z.object({ code: z.literal('avis'), avis: AvisArchitecture.nullable(), seance: Seance.nullable() }),
  z.object({ code: z.literal('ecart'), montant: z.number().nullable(), dureeTrimestres: z.number().nullable() }),
  z.object({ code: z.literal('inchange') }),
])

const AttenduRevue = z.object({
  code: z.string(), statut: StatutAttendu, auto: z.boolean(), force: z.boolean(), note: z.string().nullable(), indication: Indication.nullable(), forcer: Geste.nullable(),
})

const AvisPrealable = z.object({
  seance: Seance.nullable(), etat: z.enum(['a_demander', 'demande', 'favorable', 'reserves', 'defavorable']), position: z.enum(['avant', 'apres']).nullable(), decision: DecisionId.nullable(), seancesPossibles: z.array(SeancePossible),
})

export const SortieRevue = z.object({
  id: RevueIniId, type: TypeRevue, libelle: z.string(), etat: z.enum(ETATS_REVUE_ENGAGEMENT), perimetre: Perimetre, motif: MotifDemandeRevue.nullable(), precision: z.string().nullable(),
  nature: NatureDemande, instance: TypeInstance, seance: Seance.nullable(), regularisation: z.boolean(), seancesPossibles: z.array(SeancePossible), attendus: z.array(AttenduRevue),
  score: z.object({ fournis: z.number().int(), total: z.number().int(), pourcent: z.number() }),
  budgetPropose: BudgetProposeRevue.extend({ budgetChangeDepuis: z.boolean() }).nullable(),
  demandeProposee: z.strictObject({ total: LigneVolet, ecart: LigneVolet, mention: z.enum(['chiffrage_initiative', 'chiffrage_lots']).nullable() }).nullable(), voletBudget: VoletBudget.nullable(), horsDemande: z.array(Lot), instantane: InstantaneRevue.nullable(),
  reouvertures: z.array(z.strictObject({ le: DateIso, par: z.string(), motif: z.string(), ancienne: DecisionId, issue: IssueRevue, instantane: InstantaneRevue.nullable() })),
  issue: IssueRevue.nullable(), trancheeLe: DateIso.nullable(), decision: z.object({ id: DecisionId, statut: StatutDecision, titre: z.string() }).nullable(), avisPrealable: AvisPrealable,
  alertes: z.array(z.enum(ALERTES_REVUE)),
  gestes: z.object({
    modifier: Geste, changerSeance: Geste, retirer: Geste, demanderAvis: Geste, preparerDossier: Geste, proposerDecision: Geste, rouvrir: Geste.extend({ decision: DecisionId.nullable() }), telechargerDossier: Geste.extend({ decision: DecisionId.nullable() }),
    issuesProposables: z.array(z.object({ issue: IssueRevue, geste: Geste, manque: z.array(z.string()).optional() })),
  }),
})

export const SortieRevues = z.object({
  initiative: IniId,
  revues: z.array(SortieRevue),
  lotsCouverts: z.object({ tous: z.boolean(), lots: z.array(Lot) }),
  maturite: Maturite,
  situation: z.object({
    code: ValidationInitiative, revueEnCours: RevueIniId.nullable(), nombreRevues: z.number().int(),
    derniereRevue: z.object({ id: RevueIniId, type: TypeRevue, issue: IssueRevue, trancheeLe: DateIso }).nullable(),
  }),
  prochaineAction: z.object({ code: z.enum(['planifier_seance', 'proposer_decision', 'soumettre_decision', 'rendre_decision']), revue: RevueIniId, decision: DecisionId.nullable() }).nullable(),
  preparer: Geste,
}) satisfies z.ZodType<RevuesVue>

const Demande = z.object({ perimetre: Perimetre, ecart: EcartBudgetDemande, nature: NatureDemande })

const Document = z.discriminatedUnion('nature', [
  z.object({ nature: z.literal('lien'), url: z.string(), libelle: z.string(), par: z.string(), le: DateIso, format: z.enum(['DOCX', 'PPTX', 'PDF', 'XLSX', 'LIEN']) }),
  z.object({ nature: z.literal('fichier'), chemin: z.string(), par: z.string(), le: DateIso, format: z.enum(['DOCX', 'PPTX', 'PDF', 'XLSX', 'LIEN']) }),
])

const SavoirAvantDeTrancher = z.discriminatedUnion('code', [
  z.object({ code: z.literal('avis_manquant') }),
  z.object({ code: z.literal('avis_apres_revue'), seance: Seance.nullable() }),
  z.object({ code: z.enum(['avis_reserves', 'avis_defavorable', 'budget_a_change', 'recommandation_differente']) }),
  z.object({ code: z.literal('attendus_incomplets'), fournis: z.number().int(), total: z.number().int() }),
])

export const SortieDecisionRevue = z.object({
  decision: z.object({ id: DecisionId, statut: StatutDecision, titre: z.string() }),
  initiative: z.object({ id: IniId, titre: z.string() }),
  revue: SortieRevue,
  seance: Seance.nullable(),
  decideur: PersonneDesignee.nullable(),
  noms: SortieNoms,
  demande: Demande,
  options: z.array(z.object({
    id: z.string(), titre: z.string(), resume: z.string(), recommandee: z.boolean(), etat: z.enum(['proposee', 'retenue', 'ecartee']), demande: Demande, volet: VoletBudget.nullable(), horsDemande: z.array(Lot),
  })),
  optionRetenue: z.string().nullable(),
  recommandationDifferente: z.boolean(),
  document: Document.nullable(),
  volet: VoletBudget.nullable(),
  voletParOption: z.record(z.string(), VoletBudget.nullable()),
  prerempli: z.object({ optionRetenue: z.string(), choix: z.enum(CHOIX_DECISION), montantAccorde: z.number().nullable(), dureeAccordee: z.number().nullable() }).nullable(),
  choix: z.array(z.object({ choix: z.enum(CHOIX_DECISION), issue: IssueRevue.nullable(), geste: Geste })),
  aSavoirAvantDeTrancher: z.array(SavoirAvantDeTrancher),
  gestes: z.object({ rendre: Geste, modifierOptions: Geste, definirDocument: Geste }),
}) satisfies z.ZodType<DecisionRevueVue>


import {
  AnneeExercice, CampagneId, DecisionId, ClicheId, NatureCampagne, InstanceId, Instant, ObjetId, Personne, CodeParametre, DebutExercice, DureeTrimestres, Etp, ExerciceId, IniId, LigneEnveloppe, MAX_LIGNES_ENVELOPPE, MontantEuros, Pourcentage, RunInitiative, SousEnveloppe, StatutBudget, Trimestre,
  Objet, TriCampagne, AffichageGrille, Priorite,
} from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'
import { limiteStricte } from './limite.ts'
import { Decalage } from '@cadre/domaine'
import { LectureAtterrissage, SuiviConsomme } from '@cadre/application'
import {
  SortieApercuArbitrage, SortieArbitrage, SortieOuvertureSuivant, SortiePassageExercice, SortieProposerLissage, SortieRoadmapBudget, SortieRoadmapCampagne, SortieRoadmapCapacitaire, SortieArbitragesBudgetaires, SortieComparaisonSnapshot, SortieExercices, SortieFicheArbitrage, SortieHistoriqueExercice, SortieLectureExercice, SortieListeSnapshots, SortieMontantsExercice, SortieMontantsInitiative, SortieTotauxInitiative, SortiePlanningBudget, SortieDepassement,
  SortieApercuResteAFaire, SortieCoutValeurCampagne, SortieGrilleCampagne, SortieCloture, SortieApercuCloture, SortieApercuOuvertureCampagne, SortieSynthesesCampagnes, SortieSyntheseExercice, SortieSyntheseCampagnePeriode, SortiePrevisualisationActe, SortieResumeSnapshot, SortieStatutBudget, SortieListeCampagnes, SortieOuvertureCampagne, SortieModificationCampagne, SortieReprise, SortieRepriseEngagees,
} from './sorties-budget.ts'
import { SortieApercuDemande, SortieDemandesAInscrire, SortieDemandesInitiative, SortieDemandesSeance } from './sorties-demandes.ts'

// Extension Budget (UX-E04) : une route par use case, aucune règle ici. Extension inactive : chaque use case répond `extension_inactive`
// (422 côté HTTP), sauf `definirDemarrage`, porté par l'initiative (UX-E12-F01) et les clés budget des initiatives sont retirées des réponses par `repondre`.

const sortieExercice = Objet
const portefeuillesApercu = z.array(CodeParametre).max(100)
const sortieInitiative = Objet
const sortieDecision = Objet
const optionnel = <T extends z.ZodType>(s: T) => s.optional()
const nul = <T extends z.ZodType>(s: T) => s.nullable().optional()
/** Chaîne de requête de la grille de campagne : `tri=colonne:sens` (découpé ici, jamais dans le gestionnaire). */
const triCampagneRequete = z.string().max(40).transform((v, ctx) => {
  const [colonne, sens] = v.split(':')
  const lu = TriCampagne.safeParse({ colonne, sens })
  if (!lu.success) ctx.addIssue({ code: 'custom', message: 'tri_invalide' })
  return lu.success ? lu.data : z.NEVER
})
/** Nombre d'une chaîne de requête ; `null` (le mot) annule (build). Découpé ici, jamais dans le gestionnaire. */
const nombreRequete = z.string().max(20).transform((v, ctx) => {
  const n = Number(v)
  if (v === '' || !Number.isFinite(n)) ctx.addIssue({ code: 'custom', message: 'nombre_invalide' })
  return n
})
const buildRequete = z.string().max(20).transform((v, ctx) => {
  if (v === 'null') return null
  const n = Number(v)
  if (v === '' || !Number.isFinite(n)) ctx.addIssue({ code: 'custom', message: 'nombre_invalide' })
  return n
})
const empreinte = optionnel(z.string().min(1).max(64))

export const enregistrerRoutesBudget = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject

  // Exercice (F01)
  lecture(serveur, deps, '/budget/fiscal-years', z.object({}), SortieExercices, (c) => c.listerExercices())
  lecture(serveur, deps, '/budget/fiscal-years/:id', z.object({ id: ExerciceId }), SortieLectureExercice, (c, e) => c.lireExercice(e))
  commande(serveur, deps, 'creerExercice', strict({ annee: AnneeExercice, debutMois: optionnel(DebutExercice), titre: z.string().max(120) }), sortieExercice, (c, e) => c.creerExercice(e))
  commande(serveur, deps, 'definirParametresExercice', strict({
    id: ExerciceId, empreinte, enveloppe: nul(MontantEuros), enveloppeLignes: optionnel(z.array(LigneEnveloppe).max(MAX_LIGNES_ENVELOPPE)), ventilation: optionnel(z.boolean()), fraisStructure: nul(MontantEuros), runExistant: nul(MontantEuros),
    joursProductifsEtpAn: optionnel(z.number().int().min(1).max(366)), accompagnementExternePct: optionnel(Pourcentage), plafondMonteeChargePct: optionnel(Pourcentage),
    coutIntegrationEtpJours: optionnel(z.number().int().min(0).max(365)), debutMois: optionnel(DebutExercice),
  }), sortieExercice, (c, e) => c.definirParametresExercice(e))
  commande(serveur, deps, 'definirParametresPortefeuilleExercice', strict({
    id: ExerciceId, empreinte, portefeuille: CodeParametre, enveloppe: nul(MontantEuros), enveloppeLignes: optionnel(z.array(LigneEnveloppe).max(MAX_LIGNES_ENVELOPPE)),
  }), sortieExercice, (c, e) => c.definirParametresPortefeuilleExercice(e))
  commande(serveur, deps, 'definirFonctionTransverse', strict({
    id: ExerciceId, empreinte, code: CodeParametre, libelle: nul(z.string().max(120)), pourcentage: optionnel(Pourcentage), capaciteEtp: nul(Etp), active: optionnel(z.boolean()),
  }), sortieExercice, (c, e) => c.definirFonctionTransverse(e))

  // Chiffrage d'une initiative (F02)
  lecture(serveur, deps, '/budget/fiscal-years/:id/amounts', z.object({ id: ExerciceId, portefeuille: optionnel(CodeParametre) }), SortieMontantsExercice,
    (c, e) => c.listerMontantsExercice({ exercice: e.id, portefeuille: e.portefeuille }))
  lecture(serveur, deps, '/budget/initiatives/:id/amounts', z.object({ id: IniId, exercice: ExerciceId }), SortieMontantsInitiative, (c, e) => c.lireMontantsInitiative(e))
  // UX-E33-F01 : les totaux calculés (exercice facultatif : celui du jour), lus par l'assistant et le MCP.
  lecture(serveur, deps, '/budget/initiatives/:id/planning-budget', z.object({ id: IniId }), SortiePlanningBudget, (c, e) => c.lirePlanningBudgetInitiative(e))
  lecture(serveur, deps, '/budget/initiatives/:id/totals', z.object({ id: IniId, exercice: optionnel(ExerciceId) }), SortieTotauxInitiative, (c, e) => c.lireTotauxInitiative(e))
  // UX-E36 : l'atterrissage d'une initiative, avec ou sans exercice budgétaire.
  lecture(serveur, deps, '/budget/initiatives/:id/landing', z.object({ id: IniId, etalerJusqua: optionnel(Trimestre) }), LectureAtterrissage, (c, e) => c.lireAtterrissageInitiative(e))
  lecture(serveur, deps, '/budget/consumption-follow-up', z.object({ exercice: optionnel(ExerciceId) }), SuiviConsomme, (c, e) => c.lireSuiviConsomme(e))
  commande(serveur, deps, 'definirSousEnveloppes', strict({ id: IniId, empreinte, exercice: optionnel(ExerciceId), sousEnveloppes: z.array(SousEnveloppe).max(20) }), sortieInitiative, (c, e) => c.definirSousEnveloppes(e))
  commande(serveur, deps, 'definirRunInitiative', strict({ id: IniId, empreinte, exercice: optionnel(ExerciceId), run: RunInitiative.nullable() }), sortieInitiative, (c, e) => c.definirRunInitiative(e))
  commande(serveur, deps, 'definirDemarrage', strict({ id: IniId, empreinte, exercice: optionnel(ExerciceId), demarrage: Trimestre.nullable(), dureeTrimestres: optionnel(DureeTrimestres) }), sortieInitiative, (c, e) => c.definirDemarrage(e))
  commande(serveur, deps, 'retenirInitiative', strict({ id: IniId, empreinte, exercice: ExerciceId, priorite: optionnel(Priorite) }), sortieInitiative, (c, e) => c.retenirInitiative(e))
  commande(serveur, deps, 'definirEtalement', strict({ id: IniId, empreinte, exercice: ExerciceId, build: z.number().nullable() }), sortieInitiative, (c, e) => c.definirEtalement(e))
  commande(serveur, deps, 'acterAjustement', strict({ id: IniId, empreinte, exercice: ExerciceId, coutTotal: z.number(), motif: z.string().max(500).optional() }), sortieInitiative, (c, e) => c.acterAjustement(e))
  commande(serveur, deps, 'definirAnnotationArbitrage', strict({ id: IniId, empreinte, exercice: optionnel(ExerciceId), annotation: z.string().max(2000).nullable() }), sortieInitiative, (c, e) => c.definirAnnotationArbitrage(e))
  lecture(serveur, deps, '/budget/initiatives/:id/arbitration-preview', z.object({
    id: IniId, exercice: ExerciceId, build: optionnel(buildRequete), coutTotal: optionnel(nombreRequete), demarrage: optionnel(Trimestre), duree: optionnel(z.coerce.number().pipe(DureeTrimestres)),
  }), SortieApercuArbitrage, (c, e) => c.previsualiserArbitrage({ id: e.id, exercice: e.exercice, build: e.build, coutTotal: e.coutTotal, demarrage: e.demarrage, dureeTrimestres: e.duree }))
  // Reste à faire (F14) : la commande et son aperçu (durée restante 1 à 8, ou la durée du plan actuel si elle est plus longue : bornée par le domaine).
  commande(serveur, deps, 'reviserResteAFaire', strict({
    id: IniId, empreinte, exercice: ExerciceId, campagne: optionnel(CampagneId), resteAFaire: z.number().min(0), dureeRestante: z.number().int().min(1).max(40),
    featuresLivreesPct: nul(Pourcentage), motif: optionnel(z.string().max(500)),
  }), sortieInitiative, (c, e) => c.reviserResteAFaire(e))
  // Consommé réel et modulation des trimestres restants (UX-E36).
  commande(serveur, deps, 'releverConsomme', strict({ id: IniId, empreinte, trimestre: Trimestre, euros: z.number().int().min(0).nullable(), jours: optionnel(nul(z.number().min(0).max(100_000))) }), sortieInitiative, (c, e) => c.releverConsomme(e))
  // Les descriptions sont lues par l'assistant (chercher_operation) : il peut proposer une répartition par trimestre donnée par l'utilisateur (carte puis confirmation).
  commande(serveur, deps, 'modulerTrimestres', strict({
    id: IniId, empreinte,
    trimestres: z.array(z.strictObject({
      trimestre: Trimestre.describe('Trimestre au format AAAA-Tn, par exemple 2027-T2. Un trimestre déjà relevé (consommé saisi) ou passé est refusé.'),
      montant: z.number().int().min(0).nullable().describe('Nouveau prévu du trimestre, en euros entiers (1 365 k€ = 1365000). null remet le prévu d\'origine.'),
    })).min(1).max(40).describe('Répartition du prévu par trimestre restant. Ne change pas le budget de l\'initiative : un total au-dessus devient un dépassement projeté ; pour augmenter le budget, demanderRallonge.'),
  }), sortieInitiative, (c, e) => c.modulerTrimestres(e))
  commande(serveur, deps, 'demanderRallonge', strict({
    id: IniId, empreinte, montant: z.number().int().min(1), capex: z.number().int().min(0), justification: z.string().min(1).max(2000), decideur: nul(z.string().max(120)),
  }), sortieDecision, (c, e) => c.demanderRallonge(e))
  // « Je dépasse » (UX-E40, W8) : ajustement du budget par lot ; `simuler` calcule l'effet sans rien écrire.
  commande(serveur, deps, 'declarerDepassement', strict({
    id: IniId, empreinte, motif: z.string().min(1).max(2000), simuler: optionnel(z.boolean()),
    ajustements: optionnel(z.array(z.strictObject({ lot: z.string(), delta: z.number().int() })).max(20)),
    delais: optionnel(z.array(z.strictObject({ lot: z.string(), trimestres: z.number().int() })).max(20)),
    renforts: optionnel(z.array(z.strictObject({ lot: z.string(), personnes: z.number().int() })).max(20)),
    perimetre: optionnel(z.strictObject({ description: z.string().min(1).max(2000), cout: z.number().int(), lot: optionnel(z.string()), nouvelleApplication: optionnel(z.boolean()), donneesSensibles: optionnel(z.boolean()) })),
  }), SortieDepassement, (c, e) => c.declarerDepassement(e as never))
  commande(serveur, deps, 'retirerDemande', strict({ decision: DecisionId, motif: optionnel(z.string().max(500)) }), sortieDecision, (c, e) => c.retirerDemande(e))
  // Demandes budgétaires du comité d'investissement (UX-E39).
  commande(serveur, deps, 'demanderBudget', strict({
    id: IniId, empreinte, exercice: optionnel(ExerciceId), sens: z.enum(['hausse', 'baisse']), capex: z.number().int().min(0), opex: z.number().int().min(0), justification: z.string().min(1).max(2000), decideur: nul(z.string().max(120)),
  }), sortieDecision, (c, e) => c.demanderBudget({ id: e.id, sens: e.sens, capex: e.capex, opex: e.opex, justification: e.justification, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }), ...(e.exercice === undefined ? {} : { exercice: e.exercice }), ...(e.decideur === undefined ? {} : { decideur: e.decideur }) }))
  lecture(serveur, deps, '/instances/:id/budget-requests', z.object({ id: InstanceId }), SortieDemandesSeance, (c, e) => c.lireDemandesSeance(e))
  lecture(serveur, deps, '/instances/:id/budget-requests/to-register', z.object({ id: InstanceId }), SortieDemandesAInscrire, (c, e) => c.lireDemandesAInscrire(e))
  lecture(serveur, deps, '/budget/initiatives/:id/budget-requests', z.object({ id: IniId }), SortieDemandesInitiative, (c, e) => c.lireDemandesInitiative(e))
  lecture(serveur, deps, '/budget/initiatives/:id/budget-requests/preview', z.object({ id: IniId, exercice: optionnel(ExerciceId) }), SortieApercuDemande, (c, e) => c.apercuDemande({ id: e.id, ...(e.exercice === undefined ? {} : { exercice: e.exercice }) }))
  lecture(serveur, deps, '/budget/initiatives/:id/remaining-work', z.object({
    id: IniId, exercice: ExerciceId, campagne: optionnel(CampagneId), resteAFaire: optionnel(nombreRequete), duree: optionnel(z.coerce.number().int().min(1).max(40)),
  }), SortieApercuResteAFaire, (c, e) => c.previsualiserResteAFaire({ id: e.id, exercice: e.exercice, campagne: e.campagne, resteAFaire: e.resteAFaire, dureeRestante: e.duree }))
  lecture(serveur, deps, '/budget/initiatives/:id/arbitration-sheet', z.object({ id: IniId, exercice: ExerciceId, campagne: optionnel(CampagneId) }), SortieFicheArbitrage, (c, e) => c.lireFicheArbitrage(e))
  commande(serveur, deps, 'definirStatutBudget', strict({ id: IniId, empreinte, statut: StatutBudget.nullable() }), SortieStatutBudget, (c, e) => c.definirStatutBudget(e))
  commande(serveur, deps, 'definirTransversesInitiative', strict({ id: IniId, empreinte, exercice: optionnel(ExerciceId), transversesPct: optionnel(z.record(CodeParametre, Pourcentage)), enPlus: optionnel(z.boolean()) }), sortieInitiative, (c, e) => c.definirTransversesInitiative(e))

  // Campagnes de l'exercice (F11) et retenue par campagne (F12). La restauration d'un snapshot est retirée (RV33).
  const portefeuilles = z.array(CodeParametre).max(100)
  lecture(serveur, deps, '/budget/fiscal-years/:id/campaigns', z.object({ id: ExerciceId }), SortieListeCampagnes, (c, e) => c.listerCampagnes({ exercice: e.id }))
  lecture(serveur, deps, '/budget/fiscal-years/:id/committed-carryover', z.object({ id: ExerciceId }), SortieRepriseEngagees, (c, e) => c.listerRepriseEngagees({ exercice: e.id }))
  commande(serveur, deps, 'ouvrirCampagne', strict({
    exercice: ExerciceId, empreinte, nature: NatureCampagne, debut: optionnel(z.number().int().min(1).max(4)), dureeTrimestres: optionnel(z.number().int().min(1).max(4)), portefeuilles: optionnel(portefeuilles),
  }), SortieOuvertureCampagne, (c, e) => c.ouvrirCampagne(e))
  // LLD exercice-budgetaire § 2.1 : le stylo de la liste des campagnes (nature, période, portefeuilles d'une campagne en cours).
  commande(serveur, deps, 'modifierCampagne', strict({
    campagne: CampagneId, empreinte, nature: NatureCampagne, debut: optionnel(z.number().int().min(1).max(4)), dureeTrimestres: optionnel(z.number().int().min(1).max(4)), portefeuilles: optionnel(portefeuilles),
  }), SortieModificationCampagne, (c, e) => c.modifierCampagne(e))
  commande(serveur, deps, 'ajouterPortefeuilleACampagne', strict({ campagne: CampagneId, empreinte, portefeuilles }), sortieExercice, (c, e) => c.ajouterPortefeuilleACampagne(e))
  commande(serveur, deps, 'annulerOuvertureCampagne', strict({ campagne: CampagneId, empreinte }), sortieExercice, (c, e) => c.annulerOuvertureCampagne(e))
  commande(serveur, deps, 'rouvrirCampagne', strict({ campagne: CampagneId, empreinte, motif: optionnel(z.string().max(500)) }), sortieExercice, (c, e) => c.rouvrirCampagne(e))
  commande(serveur, deps, 'retenirDansCampagne', strict({ id: IniId, empreinte, campagne: CampagneId }), sortieInitiative, (c, e) => c.retenirDansCampagne(e))
  commande(serveur, deps, 'retirerDeCampagne', strict({ id: IniId, empreinte }), sortieInitiative, (c, e) => c.retirerDeCampagne(e))
  commande(serveur, deps, 'reprendreEngagees', strict({ exercice: ExerciceId, initiatives: z.array(IniId).min(1).max(200) }), SortieReprise, (c, e) => c.reprendreEngagees(e), { bodyLimit: 64 * 1024 })

  // Historique de la campagne (F03) et snapshots (F04). Aucune route de « mode édition » : le mode n'est qu'un masque d'affichage.
  lecture(serveur, deps, '/budget/fiscal-years/:id/history', z.object({
    id: ExerciceId, depuis: optionnel(Instant), objet: optionnel(ObjetId), auteur: optionnel(Personne), limite: optionnel(z.coerce.number().int()),
  }), SortieHistoriqueExercice, (c, e) => c.listerHistoriqueExercice({ exercice: e.id, depuis: e.depuis, objet: e.objet, auteur: e.auteur, limite: e.limite }))
  lecture(serveur, deps, '/budget/fiscal-years/:id/snapshots', z.object({ id: ExerciceId }), SortieListeSnapshots, (c, e) => c.listerSnapshots({ exercice: e.id }))
  lecture(serveur, deps, '/budget/fiscal-years/:id/arbitrations', z.object({ id: ExerciceId }), SortieArbitragesBudgetaires, (c, e) => c.listerArbitragesBudgetaires({ exercice: e.id }))
  lecture(serveur, deps, '/budget/snapshots/:id/comparison', z.object({ id: ClicheId }), SortieComparaisonSnapshot, (c, e) => c.comparerSnapshot(e))
  lecture(serveur, deps, '/budget/snapshots/:id/record', z.object({ id: ClicheId }), SortiePrevisualisationActe, (c, e) => c.previsualiserActe(e))
  commande(serveur, deps, 'prendreSnapshot', strict({ exercice: ExerciceId, nom: z.string().max(500) }), SortieResumeSnapshot, (c, e) => c.prendreSnapshot(e))
  commande(serveur, deps, 'acterSnapshot', strict({ id: ClicheId, seance: InstanceId, titre: z.string().max(300), corps: optionnel(z.string().max(20_000)) }), sortieDecision, (c, e) => c.acterSnapshot(e), { bodyLimit: 64 * 1024 })

  // Cadre commun (F08) et grille d'arbitrage (F05)
  // Calculs de période (F13) : synthèses de toutes les campagnes de l'exercice et d'une campagne, avec l'atterrissage (le bandeau F08 est retiré en L11).
  lecture(serveur, deps, '/budget/fiscal-years/:id/campaign-summaries', z.object({ id: ExerciceId }), SortieSynthesesCampagnes, (c, e) => c.listerSynthesesCampagnes({ exercice: e.id }))
  // Total unique de l'exercice pour l'assistant (rejeu du 14 décembre) : la synthèse budgétaire unique, avec ce que chaque chiffre mesure.
  lecture(serveur, deps, '/budget/fiscal-years/:id/summary', z.object({ id: ExerciceId }), SortieSyntheseExercice, (c, e) => c.lireSyntheseExercice({ exercice: e.id }))
  // Grille d'une campagne (F17) : `tri=colonne:sens`, découpé ici.
  lecture(serveur, deps, '/budget/campaigns/:id/grid', z.object({ id: CampagneId, affichage: optionnel(AffichageGrille), tri: optionnel(triCampagneRequete) }), SortieGrilleCampagne,
    (c, e) => c.lireGrilleCampagne({ campagne: e.id, affichage: e.affichage, tri: e.tri }))
  // Vue Coût × valeur de l'étape Arbitrer (UX-E08-F04) : filtre portefeuille facultatif (un code hors de la campagne est ignoré par le use case).
  lecture(serveur, deps, '/budget/campaigns/:id/cost-value', z.object({ id: CampagneId, portefeuille: optionnel(CodeParametre) }), SortieCoutValeurCampagne,
    (c, e) => c.lireCoutValeurCampagne({ campagne: e.id, portefeuille: e.portefeuille }))
  lecture(serveur, deps, '/budget/campaigns/:id/summary', z.object({ id: CampagneId }), SortieSyntheseCampagnePeriode, (c, e) => c.lireSyntheseCampagne({ campagne: e.id }))
  // Clôture (F15) : deux commandes (période, annuelle = exercice) et l'aperçu de la page Clôturer ; aperçu du dialogue d'ouverture (F16).
  const clore = { empreinte, seance: optionnel(InstanceId), titre: z.string().max(300), motif: optionnel(z.string().max(4000)) }
  commande(serveur, deps, 'cloturerCampagne', strict({ campagne: CampagneId, ...clore }), SortieCloture, (c, e) => c.cloturerCampagne(e), { bodyLimit: 64 * 1024 })
  commande(serveur, deps, 'cloturerExercice', strict({ exercice: ExerciceId, ...clore }), SortieCloture, (c, e) => c.cloturerExercice(e), { bodyLimit: 64 * 1024 })
  lecture(serveur, deps, '/budget/campaigns/:id/closure', z.object({ id: CampagneId }), SortieApercuCloture, (c, e) => c.previsualiserCloture({ campagne: e.id }))
  lecture(serveur, deps, '/budget/fiscal-years/:id/opening-preview', z.object({
    id: ExerciceId, nature: NatureCampagne, debut: optionnel(z.coerce.number().int().min(1).max(4)), duree: optionnel(z.coerce.number().int().min(1).max(4)),
    portefeuilles: optionnel(z.string().max(2000).transform((v) => (v === '' ? [] : v.split(','))).pipe(portefeuillesApercu)),
  }), SortieApercuOuvertureCampagne, (c, e) => c.previsualiserOuvertureCampagne({ exercice: e.id, nature: e.nature, debut: e.debut, dureeTrimestres: e.duree, portefeuilles: e.portefeuilles }))
  commande(serveur, deps, 'arbitrerInitiatives', strict({
    exercice: ExerciceId, initiatives: z.array(IniId).min(1).max(200), priorite: optionnel(Priorite), demarrage: nul(Trimestre),
  }), SortieArbitrage, (c, e) => c.arbitrerInitiatives(e), { bodyLimit: 64 * 1024 })

  // Roadmap pendant la campagne (F09) : trois lectures, une par vue ; lissage proposé par le code, appliqué par l'architecte.
  // UX-E04-F18 (V18-1) : `?campagne=` choisit la campagne (périmètre, trimestres mis en évidence, en-têtes de portefeuille).
  lecture(serveur, deps, '/budget/fiscal-years/:id/roadmap', z.object({ id: ExerciceId, campagne: optionnel(CampagneId) }), SortieRoadmapCampagne,
    (c, e) => c.lireRoadmapCampagne({ exercice: e.id, campagne: e.campagne }))
  lecture(serveur, deps, '/budget/fiscal-years/:id/budget-roadmap', z.object({ id: ExerciceId, campagne: optionnel(CampagneId) }), SortieRoadmapBudget, (c, e) => c.lireRoadmapBudget({ exercice: e.id, campagne: e.campagne }))
  lecture(serveur, deps, '/budget/fiscal-years/:id/capacity-roadmap', z.object({ id: ExerciceId, campagne: optionnel(CampagneId) }), SortieRoadmapCapacitaire,
    (c, e) => c.lireRoadmapCapacitaire({ exercice: e.id, campagne: e.campagne }))
  // UX-E04-F18 (Q3) : `campagne` limite le lissage aux candidats de la campagne ; l'application revalide ce périmètre.
  commande(serveur, deps, 'proposerLissageCampagne', strict({ exercice: ExerciceId, portefeuille: optionnel(CodeParametre), campagne: optionnel(CampagneId) }), SortieProposerLissage, (c, e) => c.proposerLissageCampagne(e), { bodyLimit: 4096, config: limiteStricte(10, 60_000) })
  commande(serveur, deps, 'appliquerLissageCampagne', strict({
    exercice: ExerciceId, campagne: optionnel(CampagneId), decalages: z.array(strict({ ...Decalage.shape, empreinte: z.string().min(1).max(64) })).min(1).max(50),
  }), SortieArbitrage, (c, e) => c.appliquerLissageCampagne(e), { bodyLimit: 64 * 1024 })

  // Passage d'exercice (F10) : l'aperçu, puis une commande atomique.
  lecture(serveur, deps, '/budget/fiscal-years/:id/rollover', z.object({ id: ExerciceId }), SortiePassageExercice, (c, e) => c.previsualiserPassageExercice({ exercice: e.id }))
  commande(serveur, deps, 'ouvrirExerciceSuivant', strict({ exercice: ExerciceId, empreinte, titre: z.string().max(120) }), SortieOuvertureSuivant, (c, e) => c.ouvrirExerciceSuivant(e))
}

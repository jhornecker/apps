import type { CoutValeurCampagne as CoutValeurApplication, GrilleCampagne as GrilleCampagneApplication, ApercuCloture, ResultatCloture, ApercuResteAFaire as ApercuRafApplication, SynthesesCampagnes, SyntheseTotalExercice, SyntheseCampagnePeriode, ApercuArbitrage as ApercuApplication, ListeCampagnes, ResultatReprise, SortieOuvertureCampagne as OuvertureApplication, SortieModificationCampagne as ModificationApplication, FicheArbitrage, ListeExercices, ResultatArbitrage, ResultatOuvertureSuivant, ResultatProposerLissage } from '@cadre/application'
import { Instant, OrigineTjm, RaisonFige, TjmGlobal, ChiffresBudget, SituationRoadmap, EnteteBudget, NiveauValeur, QuadrantCoutValeur, CriteresGrilleCampagne, GroupeGrilleCampagne, TableauSousEnveloppes, ApercuOuvertureCampagne, BilanCampagne, ClotureCampagne, EtApres, LecturePortefeuille, PeriodeAOuvrirLue, ApercuResteAFaire, AtterrissageExercice, SyntheseDeCampagne, VentilationAnnuelle, VentilationPeriode, PassageExercice, PropositionLissage, RoadmapBudget, RoadmapCampagne, RoadmapCapacitaire, NatureRun, MontantSigne, AlerteLigne, ApercuArbitrage, DureeTrimestres, Priorite, StatutLot, AgregatsCapexOpex, CampagneId, ClicheId, EtatCampagne, NatureCampagne, PeriodeCampagne, ComparaisonBudget, DecisionId, InstanceId, LigneHistorique, NatureCliche, StatutDecision, CodeParametre, ConsommationEnveloppe, Exercice, ExerciceId, IniId, MontantsInitiative, Objet, StatutBudget, SyntheseExercice, Trimestre, TrimestreMontants } from '@cadre/domaine'
import { LectureAtterrissage, SortieNoms } from '@cadre/application'
import { z } from 'zod'

// Extension Budget (UX-E04) : schémas de sortie. Les ETP sont facultatifs : l'application les retire quand l'extension Capacité est inactive.

const ChoixRetentionSortie = z.strictObject({
  statut: z.enum(['non_retenue', 'retenue', 'planifiee']), campagne: CampagneId.nullable(), courant: z.boolean(), indisponible: z.enum(['campagne_a_ouvrir', 'hors_portefeuille']).nullable(),
})
const RaisonCase = z.enum(['exercice_clos', 'initiative_close', 'retenue_dans_campagne', 'reliquat_engage', 'campagne_inconnue', 'regle_retenue', 'droit_manquant'])

const Bornes = z.strictObject({ debut: Trimestre, fin: Trimestre })

const ResumeExerciceSortie = z.object({ id: ExerciceId, titre: z.string(), annee: z.number().int(), debutMois: z.number().int(), statut: z.string() })
/** Les exercices et `peutCreer` : le rôle permet d'ouvrir un exercice, annoncé même sans aucun exercice (le front ne connaît aucun rôle). */
export const SortieExercices = z.object({ exercices: z.array(ResumeExerciceSortie), peutCreer: z.boolean(), campagneParDefaut: ExerciceId.nullable() }) satisfies z.ZodType<ListeExercices>

/** Chiffres de l'écran « Paramètres » (demandé, capacité en j/h, charge des pools) ; les champs de capacité sont retirés quand l'extension Capacité est inactive. */
export const ComplementsExerciceSortie = z.strictObject({
  reliquatsInitiatives: z.number().int(),
  chargesFixes: z.number(),
  disponibleParMois: z.number().nullable(),
  demande: z.number(),
  runNouveau: z.number(),
  portefeuilles: z.record(z.string(), z.strictObject({ demande: z.number(), consommation: ConsommationEnveloppe.nullable(), capaciteJh: z.number().optional(), capaciteJhTrimestre: z.number().optional(), capaciteEuros: z.number().optional() })),
  capacite: z.strictObject({ etp: z.number(), jh: z.number(), jhTrimestre: z.number(), euros: z.number() }).optional(),
  transverses: z.strictObject({
    pourcentage: z.number(), poolEtp: z.number().optional(), chargeEtp: z.number().optional(),
    parFonction: z.record(z.string(), z.strictObject({ chargeEtp: z.number().optional(), depasse: z.boolean().optional() })),
  }),
})

/** UX-E04-F10 : le run repris à l'ouverture (titres des initiatives basculées) et le droit de passer à l'exercice suivant. */
const RepriseSortie = z.strictObject({
  depuis: ExerciceId, runExistantReconduit: z.number(),
  runBascule: z.array(z.strictObject({ initiative: IniId, titre: z.string(), nature: NatureRun, annuel: MontantSigne })),
})
export const SortieLectureExercice = z.object({
  exercice: Exercice, empreinte: z.string(), modifiable: z.boolean(), synthese: SyntheseExercice, complements: ComplementsExerciceSortie, reprise: RepriseSortie.nullable(), peutPasser: z.boolean(),
  /** UX-E34 : la photo des TJM (clôture ou conversion) fait foi quand `fige` ; sinon le Paramétrage courant (`global`). */
  tjm: z.strictObject({ fige: z.boolean(), raison: RaisonFige.nullable(), le: Instant.nullable(), global: TjmGlobal, parametrage: TjmGlobal, peutHeriter: z.boolean() }),
})

const TrimestreSortie = TrimestreMontants.omit({ chargeInterneEtp: true, transverses: true }).extend({
  chargeInterneEtp: z.number().exactOptional(),
  transverses: z.array(z.strictObject({ code: CodeParametre, jh: z.number(), etp: z.number().exactOptional() })),
})

export const MontantsSortie = MontantsInitiative.extend({ trimestresExercice: z.array(TrimestreSortie).length(4) })

export const ComplementsInitiativeSortie = z.strictObject({
  tj: z.number(), tjOrigine: OrigineTjm, tjTransverse: z.number(), joursProductifsTrimestre: z.number(), accompagnementPct: z.number(),
  composition: z.strictObject({ interne: z.number(), externe: z.number(), accompagnement: z.number(), capex: z.number(), opex: z.number() }),
  partsExercice: z.strictObject({ sousEnveloppes: z.array(z.number()), accompagnement: z.number() }),
  tableau: TableauSousEnveloppes,
  chargeInterne: z.strictObject({ euros: z.number(), jh: z.number() }),
  transverses: z.array(z.strictObject({ code: CodeParametre, pourcentage: z.number(), surcharge: z.boolean(), euros: z.number(), jh: z.number() })),
  transversesAffichees: z.array(z.strictObject({ codes: z.array(CodeParametre), pourcentage: z.number(), surcharge: z.boolean(), euros: z.number(), jh: z.number() })),
  totalTransverses: z.strictObject({ pourcentage: z.number(), euros: z.number(), jh: z.number() }),
  phasage: z.strictObject({
    trimestres: z.array(z.strictObject({ trimestre: Trimestre, dansExercice: z.boolean(), build: z.number(), run: z.number() })),
    parTrimestre: z.number(),
    bornes: z.strictObject({ exercice: Bornes.nullable(), report: Bornes.nullable() }),
  }),
  chargeExercice: z.strictObject({ jh: z.number(), pic: z.strictObject({ jh: z.number(), etp: z.number().exactOptional() }) }),
  droits: z.strictObject({ chiffrer: z.boolean(), statuer: z.boolean() }),
  atterrissage: LectureAtterrissage,
})

export const SortieMontantsInitiative = z.object({ montants: MontantsSortie, empreinte: z.string(), complements: ComplementsInitiativeSortie })

/** UX-E33-F01 : les totaux d'une initiative sur un exercice, calculés par Cadre (euros arrondis ; `accorde` nul tant que l'initiative n'est pas arbitrée). */
export const SortieTotauxInitiative = z.strictObject({
  unite: z.literal('EUR'),
  initiative: IniId,
  exercice: z.strictObject({ id: ExerciceId, titre: z.string() }),
  periode: z.strictObject({ debut: Trimestre.nullable(), fin: Trimestre.nullable() }),
  demande: z.strictObject({ total: z.number(), sousEnveloppes: z.array(z.strictObject({ libelle: z.string(), nature: z.string(), montant: z.number() })), accompagnement: z.number() }),
  accorde: z.number().nullable(),
  capex: z.number(),
  opex: z.number(),
  run: z.strictObject({ annuel: z.number(), debut: Trimestre.nullable() }).nullable(),
  exerciceCourant: z.strictObject({ build: z.number(), run: z.number(), total: z.number() }),
  anneesPrecedentes: z.number(),
  consomme: z.null(),
  consommeSuivi: z.literal(false),
  statutBudget: z.strictObject({ code: StatutBudget, libelle: z.string() }).nullable(),
})

/** UX-E33-F02 : la synthèse budgétaire d'un portefeuille ; les chiffres sont nuls quand `budget` n'est pas `ok`. */
export const SortieSynthesePortefeuille = z.strictObject({
  code: CodeParametre,
  libelle: z.string(),
  exercice: z.strictObject({ id: ExerciceId, titre: z.string() }).nullable(),
  unite: z.literal('EUR'),
  budget: z.enum(['ok', 'non_autorise', 'sans_exercice', 'hors_exercice']),
  enveloppe: z.number().nullable(),
  arbitre: z.number().nullable(),
  engage: z.number().nullable(),
  projete: z.number().nullable(),
  atterrissage: z.number().nullable(),
  etat: z.enum(['dedans', 'depasse', 'sans_enveloppe']).nullable(),
  etatLibelle: z.string().nullable(),
  reste: z.number().nullable(),
  depassement: z.number().nullable(), atterrissageAuDessus: z.number().nullable(), signalLibelle: z.string().nullable(),
  equipes: z.strictObject({ nombre: z.number().int(), coutAnnuel: z.number().nullable(), ecart: z.number().nullable(), trimestre: z.string(), ecartTrimestre: z.number().nullable(), statut: z.string(), statutAnnuel: z.string(), lecture: z.string() }).nullable(),
  initiatives: z.array(z.strictObject({ statut: z.string(), libelle: z.string(), nombre: z.number().int(), ids: z.array(z.string()) })),
  totalInitiatives: z.number().int(),
})
export const SortieSynthesesPortefeuilles = z.array(SortieSynthesePortefeuille)

export const SortieMontantsExercice = z.object({
  lignes: z.array(MontantsSortie.extend({ id: IniId, titre: z.string(), portefeuille: CodeParametre.nullable(), priorite: z.string().nullable() })),
  agregats: z.array(AgregatsCapexOpex),
})

export const SortieStatutBudget = z.object({
  initiative: Objet,
  alertes: z.array(z.strictObject({ code: z.literal('statut_budget_incoherent'), statut: StatutBudget })),
})

// --- Historique par objet et de la campagne (UX-E04-F03) ----------------------------------------------------------------------

export const SortieHistoriqueExercice = z.object({
  lignes: z.array(LigneHistorique),
  total: z.number().int(),
  depuisDernierSnapshot: z.number().int(),
  reperes: z.array(z.object({ snapshot: ClicheId, motif: z.string(), instant: z.string() })),
  titres: z.record(z.string(), z.string()),
  noms: SortieNoms,
})

// --- Snapshots de la campagne (UX-E04-F04) ------------------------------------------------------------------------------------

export const SortieResumeSnapshot = z.object({
  id: ClicheId, nom: z.string(), nature: NatureCliche, officiel: z.boolean(), restaure: ClicheId.nullable(), horodatage: z.string(), auteur: z.string(), ageJours: z.number().int(),
  nbInitiatives: z.number().int(), acte: z.object({ decision: DecisionId, titre: z.string() }).nullable(), actable: z.boolean(),
})
export const SortieListeSnapshots = z.object({ snapshots: z.array(SortieResumeSnapshot), dernier: ClicheId.nullable(), depuisDernierSnapshot: z.number().int(), noms: SortieNoms })
export const SortieComparaisonSnapshot = z.object({ snapshot: SortieResumeSnapshot, comparaison: ComparaisonBudget })

export const SortiePrevisualisationActe = z.object({
  snapshot: SortieResumeSnapshot,
  reference: z.object({ id: ClicheId, nom: z.string(), officiel: z.boolean(), decision: DecisionId.nullable() }).nullable(),
  comparaison: ComparaisonBudget,
})

export const SortieArbitragesBudgetaires = z.array(z.object({
  decision: DecisionId, titre: z.string(), statut: StatutDecision,
  seance: z.object({ id: InstanceId, titre: z.string(), date: z.string() }).nullable(),
  snapshot: z.object({ id: ClicheId, nom: z.string(), officiel: z.boolean() }),
  synthese: ComparaisonBudget.shape.synthese,
}))

// Campagne (UX-E04-F05, F08) : le schéma de sortie est celui du domaine, jamais une copie.
export const SortieArbitrage = z.strictObject({
  appliquees: z.array(IniId),
  refusees: z.array(z.strictObject({ initiative: IniId, code: z.string(), champ: z.string().exactOptional() })),
}) satisfies z.ZodType<ResultatArbitrage>

// Étaler, ajuster (UX-E04-F06, L6) et fiche d'arbitrage (F07) : l'aperçu est le schéma du domaine ; la fiche compose la lecture des montants de F02.
export const SortieApercuArbitrage = ApercuArbitrage satisfies z.ZodType<ApercuApplication>
export const SortieFicheArbitrage = z.strictObject({
  initiative: IniId,
  titre: z.string(),
  portefeuille: CodeParametre.nullable(),
  exercice: ExerciceId,
  budget: SortieMontantsInitiative,
  valeur: NiveauValeur,
  arbitrage: z.strictObject({
    reliquat: z.boolean(), retenue: z.boolean(), priorite: Priorite, statutBudget: StatutBudget,
    demarrage: Trimestre.nullable(), souhaite: Trimestre.nullable(), dureeReference: DureeTrimestres, dureeEffective: DureeTrimestres, etalee: z.boolean(),
    buildExercice: z.number(), buildNominalExercice: z.number(), plafondBuildExercice: z.number(), report: z.number(), ajuste: z.boolean(),
    annotation: z.string().nullable(), alertes: z.array(AlerteLigne), dependancesNonTenues: z.array(IniId),
  }),
  campagne: z.strictObject({
    retenueDans: CampagneId.nullable(), projetee: z.boolean(), droits: z.strictObject({ retenir: z.boolean(), projeter: z.boolean() }),
    raisons: z.strictObject({ retenir: RaisonCase.nullable(), projeter: RaisonCase.nullable() }),
    choixRetention: z.array(ChoixRetentionSortie),
    atterrissage: z.strictObject({ total: z.number().nullable(), ecart: z.number().nullable() }),
  }),
  lots: z.array(z.strictObject({ id: z.string(), titre: z.string(), statut: StatutLot, dureeTrimestres: z.number().int().nullable() })),
  options: z.strictObject({ demarrages: z.array(Trimestre), durees: z.array(z.number().int()) }),
  droits: z.strictObject({
    priorite: z.boolean(), planification: z.boolean(), statut: z.boolean(), etalement: z.boolean(), ajustement: z.boolean(), annotation: z.boolean(), chiffrage: z.boolean(), resteAFaire: z.boolean(),
  }),
}) satisfies z.ZodType<FicheArbitrage>

// Roadmap de campagne (UX-E04-F09) et passage d'exercice (F10) : les schémas de sortie sont ceux du domaine, jamais une copie.
export const SortieRoadmapCampagne = RoadmapCampagne
export const SortieRoadmapBudget = RoadmapBudget
export const SortieRoadmapCapacitaire = RoadmapCapacitaire
export const SortieProposerLissage = z.strictObject({
  proposition: PropositionLissage, empreintes: z.record(z.string(), z.string()), commentaire: z.string().nullable(), genereParAssistant: z.boolean(),
}) satisfies z.ZodType<ResultatProposerLissage>
export const SortiePassageExercice = PassageExercice
export const SortieOuvertureSuivant = z.strictObject({ suivant: ExerciceId, dejaOuvert: z.boolean(), snapshotCloture: ClicheId.nullable(), snapshotOuverture: ClicheId.nullable(), passage: PassageExercice }) satisfies z.ZodType<ResultatOuvertureSuivant>

// --- Campagnes de l'exercice (UX-E04-F11) et retenue par campagne (UX-E04-F12) -----------------------------------------------------

const CiteeSortie = z.object({ id: IniId, titre: z.string() })
const RepriseEngageesSortie = z.array(z.object({ id: IniId, titre: z.string(), portefeuille: z.string().nullable() }))
export const SortieListeCampagnes = z.object({
  exercice: ExerciceId,
  campagnes: z.array(z.object({
    id: CampagneId, periode: PeriodeCampagne, nature: NatureCampagne, debut: z.number().int(), dureeTrimestres: z.number().int(), trimestres: z.array(Trimestre),
    portefeuilles: z.array(z.string()), etat: EtatCampagne, retenues: z.number().int(), sansBudget: z.object({ nombre: z.number().int(), initiatives: z.array(CiteeSortie) }),
  })),
  aOuvrir: z.array(z.object({ periode: PeriodeCampagne, portefeuilles: z.array(z.string()) })),
}) satisfies z.ZodType<ListeCampagnes>
export const SortieRepriseEngagees = z.object({ exercice: ExerciceId, initiatives: RepriseEngageesSortie })
export const SortieOuvertureCampagne = z.object({ exercice: Exercice, campagne: CampagneId, repriseProposee: RepriseEngageesSortie }) satisfies z.ZodType<OuvertureApplication>
export const SortieModificationCampagne = z.object({ exercice: Exercice, campagne: CampagneId }) satisfies z.ZodType<ModificationApplication>
export const SortieReprise = z.object({ appliquees: z.array(IniId), refusees: z.array(z.object({ initiative: IniId, code: z.string() })) }) satisfies z.ZodType<ResultatReprise>

// --- Calculs de période (UX-E04-F13) et reste à faire (UX-E04-F14) : schémas du domaine, euros arrondis par l'application ---------------------

export const SortieSynthesesCampagnes = z.strictObject({
  budget: ChiffresBudget, exercice: ExerciceId, disponible: z.number().nullable(), campagnes: z.array(SyntheseDeCampagne), atterrissage: AtterrissageExercice,
  aOuvrir: z.array(PeriodeAOuvrirLue), portefeuilles: z.array(LecturePortefeuille), dernierTraite: z.number().int().min(0).max(4), ordre: z.array(CampagneId),
}) satisfies z.ZodType<SynthesesCampagnes>
/** Total unique d'un exercice (enveloppe, disponible, arbitré, engagé, reste à affecter) avec ce que chaque chiffre mesure. */
const Montant = z.number().nullable()
export const SortieSyntheseExercice = z.strictObject({
  exercice: z.strictObject({ id: ExerciceId, titre: z.string() }), unite: z.literal('EUR'),
  enveloppeGlobale: Montant, fraisStructure: z.number(), runExistant: z.number(), reliquatsEngages: z.number(), disponible: Montant, enveloppesPortefeuilles: Montant, reserveNonAffectee: Montant,
  arbitre: z.number(), engage: z.number(), projete: z.number(), etat: z.enum(['dedans', 'depasse', 'sans_enveloppe']), etatLibelle: z.string(), resteAAffecter: Montant, depassement: z.number(), atterrissageAuDessus: z.number(),
  sommeRestesPortefeuilles: Montant, portefeuillesEnDepassement: z.number().int(),
  initiatives: z.strictObject({ total: z.number().int(), retenues: z.number().int(), projetees: z.number().int(), reliquatsEngages: z.number().int(), comptees: z.number().int(), nonRetenues: z.number().int(), autres: z.strictObject({ nombre: z.number().int(), initiatives: z.array(z.strictObject({ id: z.string(), titre: z.string(), statut: z.string() })) }) }),
  definitions: z.record(z.string(), z.string()),
}) satisfies z.ZodType<SyntheseTotalExercice>
export const SortieSyntheseCampagnePeriode = z.strictObject({
  synthese: SyntheseDeCampagne, atterrissage: AtterrissageExercice, entete: EnteteBudget,
  bandeau: z.strictObject({ mois: z.number().int(), moisRestants: z.number().int().nullable(), passe: z.number().nullable(), initiatives: z.number().int().nullable(), ecartPart: z.number().nullable(), clotureEnFinExercice: z.boolean(), ventilation: VentilationAnnuelle.nullable(), ventilationPeriode: VentilationPeriode.nullable(), enveloppesPortefeuilles: z.strictObject({ somme: z.number(), ecart: z.number() }).nullable() }),
}) satisfies z.ZodType<SyntheseCampagnePeriode>

// Grille d'une campagne (UX-E04-F17) : l'étape « 1 · Arbitrer ».
const LigneGrilleCampagneSortie = z.strictObject({
  initiative: IniId, titre: z.string(), portefeuille: CodeParametre.nullable(), empreinte: z.string(), priorite: Priorite, statutBudget: StatutBudget, reliquat: z.boolean(),
  datee: z.boolean(), demarrage: Trimestre.nullable(), souhaite: Trimestre.nullable(), buildExercice: z.number(), buildNominal: z.number(), plafondBuild: z.number(), etalee: z.boolean(),
  partPeriode: z.number().nullable(), cumul: z.number().nullable(), auDela: z.boolean(), dedans: z.boolean(),
  choix: z.strictObject({ nature: z.enum(['case', 'engagee', 'retenue']), coche: z.boolean(), campagne: CampagneId.nullable() }),
  alertes: z.array(AlerteLigne), dependancesNonTenues: z.array(IniId), annotation: z.string().nullable(),
  modifiable: z.strictObject({ choix: z.boolean(), retention: z.boolean(), priorite: z.boolean(), planification: z.boolean(), etalement: z.boolean() }),
  choixRetention: z.array(ChoixRetentionSortie),
})
export const SortieGrilleCampagne = z.strictObject({
  campagne: CampagneId, exercice: ExerciceId, periode: PeriodeCampagne, nature: NatureCampagne, etat: EtatCampagne, trimestres: z.array(Trimestre), criteres: CriteresGrilleCampagne,
  blocs: z.array(z.strictObject({
    portefeuille: CodeParametre.nullable(), base: z.number().nullable(), retenu: z.number(), ecart: z.number().nullable(), atterrissage: z.strictObject({ total: z.number(), ecart: z.number(), auDessus: z.boolean() }).nullable(), ventilation: VentilationPeriode.nullable(),
    groupes: z.array(z.strictObject({ groupe: GroupeGrilleCampagne, lignes: z.array(LigneGrilleCampagneSortie) })),
    ligneBase: z.strictObject({ avant: IniId.nullable(), reste: z.number().nullable() }).nullable(),
  })),
  sansBudget: z.array(z.strictObject({ id: IniId, titre: z.string() })),
  horsCampagne: z.array(z.strictObject({ id: IniId, titre: z.string(), raison: z.literal('pas_encore_instruite') })),
  atterrissage: z.strictObject({ disponible: z.number().nullable(), total: z.number().nullable(), ecart: z.number().nullable() }),
  options: z.strictObject({ demarrages: z.array(Trimestre) }),
}) satisfies z.ZodType<GrilleCampagneApplication>
// Vue Coût × valeur de l'étape Arbitrer (UX-E08-F04, LLD docs/lld/UX-E08-F04.md) : coûts en euros, valeur sur 5 au dixième.
const SituationCoutValeur = SituationRoadmap
const NonPlaceeCoutValeurSortie = z.strictObject({ initiative: IniId, titre: z.string(), portefeuille: CodeParametre.nullable(), cout: z.number().int(), dedans: z.boolean(), situation: SituationCoutValeur })
export const SortieCoutValeurCampagne = z.strictObject({
  campagne: CampagneId, nature: NatureCampagne, portefeuilles: z.array(CodeParametre), ordrePortefeuilles: z.array(CodeParametre), portefeuille: CodeParametre.nullable(), seuilValeur: z.number(), medianeCout: z.number().int().nullable(),
  effectifs: z.record(QuadrantCoutValeur, z.number().int().nonnegative()),
  points: z.array(NonPlaceeCoutValeurSortie.extend({ valeur: z.number().min(1).max(5), notes: NiveauValeur.shape.notes, comptees: z.number().int().min(1).max(4), quadrant: QuadrantCoutValeur })),
  nonPlacees: z.array(NonPlaceeCoutValeurSortie),
}) satisfies z.ZodType<CoutValeurApplication>
export const SortieApercuResteAFaire = ApercuResteAFaire satisfies z.ZodType<ApercuRafApplication>

// --- Clôture de campagne (UX-E04-F15) et ouverture (F16) ---------------------------------------------------------------------------------------

export const SortieCloture = z.strictObject({ campagne: CampagneId, dejaCloturee: z.boolean(), cloture: ClotureCampagne.nullable(), exercice: Exercice }) satisfies z.ZodType<ResultatCloture>
export const SortieApercuCloture = z.strictObject({
  synthese: SyntheseDeCampagne, bilan: BilanCampagne, fige: z.boolean(), cloture: ClotureCampagne.nullable(),
  aRevoir: z.array(z.strictObject({
    initiative: IniId, titre: z.string(), empreinte: z.string(), modifiable: z.boolean(), partPasse: z.number().nullable(), apercu: ApercuResteAFaire.nullable(),
  })),
  etApres: EtApres.nullable(),
  annuelle: z.strictObject({
    enCours: z.array(CampagneId),
    periodes: z.array(z.strictObject({ campagne: CampagneId, portefeuilles: z.array(CodeParametre), etat: EtatCampagne, projection: z.number().nullable(), atterrissage: z.number().nullable() })),
    definitif: z.boolean(),
    jamaisOuvertes: z.array(PeriodeCampagne),
    bilan: z.strictObject({
      portefeuilles: z.array(z.strictObject({ portefeuille: CodeParametre, enveloppe: z.number().nullable(), retenu: z.number(), atterrissage: z.number(), ecart: z.number().nullable() })),
      reserve: z.strictObject({ enveloppe: z.number(), atterrissage: z.number().nullable(), ecart: z.number().nullable() }).nullable(),
      total: z.strictObject({ disponible: z.number().nullable(), retenu: z.number(), atterrissage: z.number().nullable(), ecart: z.number().nullable() }),
      entetes: z.array(z.strictObject({ portefeuille: CodeParametre, entete: EnteteBudget })),
      entete: EnteteBudget,
    }),
  }).nullable(),
  atterrissage: AtterrissageExercice,
  empreinte: z.string(),
  droits: z.strictObject({ cloturer: z.boolean(), creerSeance: z.boolean() }),
}) satisfies z.ZodType<ApercuCloture>
export const SortieApercuOuvertureCampagne = ApercuOuvertureCampagne

// --- Onglets Planning et Budget par lot (UX-E40) ---

export const SortiePlanningBudget = z.strictObject({
  periode: z.strictObject({ debut: Trimestre, fin: Trimestre, duree: z.number().int() }).nullable(),
  lots: z.array(z.strictObject({
    id: z.string(), titre: z.string(), parDefaut: z.boolean(), statut: z.string(), equipe: z.string().nullable(), debut: Trimestre.nullable(), fin: Trimestre.nullable(), duree: z.number().int(),
    dependDe: z.array(z.string()), avantDemarrage: z.boolean(), capex: z.number(), opex: z.number(), total: z.number(), externe: z.number(), interne: z.number(), accompagnement: z.number(), transverses: z.number(),
  })),
  build: z.strictObject({ capex: z.number(), opex: z.number(), total: z.number(), externe: z.number(), accompagnement: z.number(), transverses: z.number() }),
  run: z.strictObject({ annuel: z.number(), debut: Trimestre.nullable() }).nullable(),
  demande: z.number(),
  etat: z.strictObject({ demande: z.number(), retenu: z.number().nullable(), consomme: z.number(), atterrissage: z.number(), releves: z.number().int() }),
  repartition: z.array(z.strictObject({ trimestre: Trimestre, lots: z.array(z.string()), prevu: z.number(), consomme: z.number().nullable() })),
  parAnnee: z.record(z.string(), z.number()),
  alertes: z.array(z.string()),
  charge: z.array(z.strictObject({ lot: z.string(), equipe: z.string().nullable(), tj: z.number(), origineTj: z.enum(['equipe', 'portefeuille', 'global']), jours: z.number(), etp: z.number(), duree: z.number().int(), interne: z.number() })),
  dureeMaxTrimestres: z.number().int(),
  tjmFigeLe: z.string().nullable(),
})

const EffetDepassement = z.strictObject({
  build: z.strictObject({ capex: z.number(), opex: z.number(), total: z.number(), externe: z.number(), accompagnement: z.number(), transverses: z.number() }),
  demande: z.number(),
  charge: SortiePlanningBudget.shape.charge,
  periode: SortiePlanningBudget.shape.periode,
})
export const SortieDepassement = z.strictObject({
  decision: z.enum(['direct', 'comite']),
  appliquee: z.boolean(),
  demande: z.string().nullable(),
  accorde: z.number(),
  demandeEnCours: z.boolean(),
  deduit: z.array(z.strictObject({ cause: z.enum(['delai', 'charge', 'perimetre']), lot: z.string(), montant: z.number() })),
  avisArchitecte: z.boolean(),
  decalageFin: z.number().int(),
  controle: z.strictObject({ ecart: z.number(), direct: z.boolean(), plafondKeur: z.number().nullable(), plafondPct: z.number().nullable(), bloquant: z.enum(['keur', 'pct', 'les_deux']).nullable() }),
  avant: EffetDepassement,
  apres: EffetDepassement,
})

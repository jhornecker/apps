import type { VuePlanification, CarteCapacites, NoeudOrphelin as NoeudOrphelinCarte, MatriceTime, Fiche, Flash, GroupeDecisionsEnAttente, LigneListe, MatriceGaps, ResumeObjet, ResumeReference, Version, BudgetInitiative, BudgetRoadmapVue } from '@cadre/application'
import { VERDICTS_VUE_CAPACITAIRE, CODES_ALERTE_CAPACITE, CODES_ALERTE_TRANSVERSE, NIVEAUX_OCCUPATION, EquipeTransverse, ETATS_VERDICT, MoisAnnee, ParametresCaf, TYPES_PROPOSITION, Confiance, TailleMacro, ALERTES_CLASSEMENT, ALERTES_PRIORISATION, NATURES_CHANGEMENT, Priorite, Wsjf, DecisionId, InstanceId, TypeInstance, AppId, CapId, ClassementTime, COUVERTURES_CAPACITE, Criticite, DateIso, EnjId, GapId, IniId, Lien, NiveauCapacite, Objet, ObjetId, QUESTIONS_QUALIFICATION, StatutCapacite, TYPES_LIEN, TypeObjet, CodeParametre, LotIniId, Portefeuille, StatutLot, LienLot, ALERTES_LOT, ETATS_EXECUTION, NIVEAUX_ALERTE, Trimestre, ALERTES_SCENARIO, ScnId, StatutScenario, CmpId, ETATS_ROADMAP, SelectionPortefeuille, ClicheId, ValidationInitiative, MATURITES_CHIFFRAGE, CodePorte, ETATS_PORTE, IssuePorte, AvisArchitecture, ALERTES_VALIDATION, ALERTES_DEPENDANCE, ETATS_DEPENDANCE, NATURES_DEPENDANCE, CRITICITES_DEPENDANCE, SIGNAUX_ADHERENCE, QUALIFICATIONS_ADHERENCE, ETATS_ADHERENCE, CODES_INSIGHT, ETATS_CORRESPONDANCE, PieceJointe, champsBudgetPortefeuille, EnveloppeExercice, ParametresBudget, DebutExercice } from '@cadre/domaine'
import { z } from 'zod'

/**
 * Schémas de sortie des requêtes. Chacun est lié au type du use case par `satisfies z.ZodType<…>` : si le type
 * change, la compilation échoue ici plutôt que le client ne reçoive une forme inattendue.
 */
const Resume = z.object({ id: ObjetId, type: TypeObjet, titre: z.string(), statut: z.string() }) satisfies z.ZodType<ResumeObjet>

const ResumeModifiable = Resume.extend({ statutsAtteignables: z.array(z.string()) })

export const SortieResumes = z.array(Resume)

/** Suggestion d'un champ de recherche d'objet lié : `date` et `instance` pour une revue seulement. */
export const SortieReferences = z.array(
  Resume.extend({ date: DateIso.optional(), instance: z.string().optional() }),
) satisfies z.ZodType<readonly ResumeReference[]>

const ResumeCapacite = z.object({ id: CapId, titre: z.string(), niveau: NiveauCapacite, statut: StatutCapacite })

export const SortieFiche = z.object({
  objet: Objet,
  sortants: z.array(z.object({ lien: Lien, cible: ResumeModifiable.nullable() })),
  entrants: z.array(z.object({ source: ResumeModifiable, lien: Lien })),
  modifiable: z.array(z.string()),
  statutsAtteignables: z.array(z.string()),
  liensGerables: z.array(z.object({ lien: z.enum(TYPES_LIEN), cibles: z.array(TypeObjet) })),
  hierarchie: z.object({ ancetres: z.array(ResumeCapacite), enfants: z.array(ResumeCapacite) }).nullable(),
  empreinte: z.string(),
}) satisfies z.ZodType<Fiche>

export const SortieListe = z.array(ResumeModifiable.extend({ modifiable: z.array(z.string()) }).extend({ extrait: z.record(z.string(), z.union([z.string(), z.number(), z.null()])) })) satisfies z.ZodType<readonly LigneListe[]>

export const SortieFlash = z.object({
  indicateurs: z.object({
    initiativesEnInstruction: z.number(),
    decisionsAArbitrer: z.object({ total: z.number(), plusDe30Jours: z.number() }),
    revuesDerogationEchues: z.number(),
    ncOuvertes: z.object({ total: z.number(), majeures: z.number() }),
    couvertureGaps: z.object({ couverts: z.number(), total: z.number() }),
  }),
  aArbitrer: z.array(z.object({
    adr: DecisionId, titre: z.string(), attenteJours: z.number(), initiative: IniId.nullable(), bloquant: z.boolean(),
    requisAvant: z.string().nullable(), reports: z.number(),
  })),
  initiativesIncompletes: z.array(z.object({ id: IniId, titre: z.string(), completude: z.number(), questionsManquantes: z.array(z.enum(QUESTIONS_QUALIFICATION)) })),
  dette: z.object({ assumee: z.number(), subie: z.number(), enResorption: z.number() }),
  sujetsReportes: z.array(z.object({ adr: DecisionId, titre: z.string(), reports: z.number() })),
  plafondsP1: z.array(z.object({ portefeuille: z.string(), plafond: z.number().int(), nombre: z.number().int(), depasse: z.boolean(), excedent: z.number().int() })),
}) satisfies z.ZodType<Flash>

export const SortieMatrice = z.object({
  groupes: z.array(z.object({
    enjeu: z.object({ id: EnjId, titre: z.string() }).nullable(),
    gaps: z.array(z.object({
      id: GapId, titre: z.string(), statut: z.string(), priorite: z.string(),
      couverture: z.enum(['couvert', 'partiel', 'aucune']),
      cellules: z.record(z.string(), z.enum(['reduit', 'contribue'])),
    })),
  })),
  initiatives: z.array(z.object({ id: IniId, titre: z.string(), statut: z.string() })),
  alertes: z.object({ gapsSansInitiative: z.array(GapId), initiativesSansGap: z.array(IniId), gapsSurcharges: z.array(GapId) }),
}) satisfies z.ZodType<MatriceGaps>

const NoeudCarte = z.object({
  id: CapId, titre: z.string(), criticite: Criticite.nullable(), nbApplications: z.number(),
  couverture: z.enum(COUVERTURES_CAPACITE), time: ClassementTime.nullable(), gapsOuverts: z.number(),
})
const NiveauAlerte = z.enum(['ilot', 'capacite_metier'])
const NoeudOrphelin: z.ZodType<NoeudOrphelinCarte> = z.lazy(() => NoeudCarte.extend({ niveau: NiveauCapacite, statut: StatutCapacite, enfants: z.array(NoeudOrphelin) }))
export const SortieCarteCapacites = z.object({
  totaux: z.object({ zones: z.number(), quartiers: z.number(), ilots: z.number(), capacitesMetier: z.number() }),
  orphelines: z.array(NoeudOrphelin),
  zones: z.array(NoeudCarte.extend({
    quartiers: z.array(NoeudCarte.extend({
      ilots: z.array(NoeudCarte.extend({ capacitesMetier: z.array(NoeudCarte) })),
    })),
  })),
  alertes: z.object({
    orphelines: z.array(z.object({ id: CapId, titre: z.string(), niveau: NiveauCapacite })),
    sansApplication: z.array(z.object({ id: CapId, titre: z.string(), niveau: NiveauAlerte, gapsSansInitiative: z.array(GapId) })),
    redondances: z.array(z.object({ id: CapId, titre: z.string(), niveau: NiveauAlerte, nbApplications: z.number() })),
    criticiteARisque: z.array(z.object({ id: CapId, titre: z.string(), niveau: NiveauAlerte, applications: z.array(z.object({ id: AppId, titre: z.string(), time: ClassementTime.nullable() })) })),
  }),
}) satisfies z.ZodType<CarteCapacites>

const note = z.number().nullable()
const PointTime = z.object({ id: AppId, titre: z.string(), adequationFonctionnelle: note, santeTechnique: note, ecart: z.boolean() })
export const SortieMatriceTime = z.object({
  total: z.number(),
  quadrants: z.object({ migrate: z.array(PointTime), invest: z.array(PointTime), eliminate: z.array(PointTime), tolerate: z.array(PointTime) }),
  nonClassees: z.array(PointTime),
}) satisfies z.ZodType<MatriceTime>

export const SortieDecisionsEnAttente = z.array(z.object({
  cle: z.string().nullable(),
  adrs: z.array(z.object({
    adr: DecisionId, titre: z.string(), attenteJours: z.number(), initiative: IniId.nullable(), bloquant: z.boolean(), requisAvant: z.string().nullable(),
  })),
})) satisfies z.ZodType<readonly GroupeDecisionsEnAttente[]>

/** Historique d'un objet : versions enregistrées, de la plus ancienne à la plus récente (ordre du dépôt ; l'affichage inverse). */
export const SortieVersions = z.array(z.object({ id: ObjetId, ref: z.string(), date: z.string(), auteur: z.string(), horsApplication: z.boolean() })) satisfies z.ZodType<readonly Version[]>

export const SortiePortefeuilles = z.object({
  origines: z.array(CodeParametre),
  /** `instanceLien` : l'instance du portefeuille résolue en objet (ID et libellé) quand le texte du fichier est un ID connu (L4-E07). */
  portefeuilles: z.array(Portefeuille.pick({ code: true, libelle: true, proprietaire: true, instance: true, plafondP1: true }).extend({ instanceLien: z.object({ id: InstanceId, titre: z.string() }).nullable(), coutJourSquad: z.number().int().nullable().optional(), enveloppes: z.array(EnveloppeExercice).optional() })),
  unitePlanification: z.literal('trimestre'),
  horizonMois: z.number().int(),
  /** Extension Budget : absent tant qu'elle est inactive. */
  budget: ParametresBudget.optional(),
  erreur: z.string().nullable(),
  source: z.enum(['fichier', 'defaut']),
})

/** Paramétrage du budget (UX-E03-F01) : global, puis coût du j·h et enveloppes de chaque portefeuille. */
export const SortieParametrageBudget = z.object({
  budget: ParametresBudget,
  portefeuilles: z.array(z.object({ code: CodeParametre, libelle: z.string(), coutJourSquad: champsBudgetPortefeuille.coutJourSquad, enveloppes: champsBudgetPortefeuille.enveloppes })),
  erreur: z.string().nullable(),
})

export const SortieAgenda = z.array(z.object({
  typeInstance: TypeInstance,
  portefeuille: CodeParametre.nullable(),
  seances: z.array(z.object({ id: InstanceId, titre: z.string(), date: DateIso, statut: z.string(), dureeMin: z.number().int(), decisions: z.number().int() })),
  prochaine: InstanceId.nullable(),
}))

export const SortieLots = z.array(z.object({ id: LotIniId, parent: IniId, titre: z.string(), statut: StatutLot }))

const PeriodeSortie = z.object({ debut: Trimestre, fin: Trimestre })
export const SortieLotsInitiative = z.object({
  initiative: IniId,
  etape: z.string(),
  modifiable: z.boolean(),
  demarrage: z.string().nullable(), dureeTrimestres: z.number().int().nullable(), minimum: z.number().int(), reste: z.number().int(),
  lots: z.array(z.object({
    id: LotIniId, titre: z.string(), statut: StatutLot, livrables: z.string().nullable(), dureeTrimestres: z.number().nullable(), liens: z.array(LienLot), taille: TailleMacro.nullable(), chargeJh: z.number().nullable(), confiance: Confiance.nullable(),
    statutsAtteignables: z.array(StatutLot), supprimable: z.boolean(), alertes: z.array(z.enum(ALERTES_LOT)), periode: PeriodeSortie.nullable(),
    alertesDependances: z.array(z.object({ code: z.enum(ALERTES_DEPENDANCE), niveau: z.enum(NIVEAUX_ALERTE), cible: z.string(), classeePar: DecisionId.nullable() })),
  })),
  consolidation: z.object({
    lots: z.array(z.object({ id: z.string().nullable(), statut: StatutLot, implicite: z.boolean(), periode: PeriodeSortie.nullable(), alerte: z.enum(NIVEAUX_ALERTE).nullable() })),
    implicite: z.boolean(),
    periode: PeriodeSortie.nullable(),
    avancement: z.object({ livres: z.number().int(), total: z.number().int() }),
    etat: z.enum(ETATS_EXECUTION),
    alerte: z.enum(NIVEAUX_ALERTE).nullable(),
  }),
})

// --- Scénarios (L4-E08) ---------------------------------------------------------------------------------------------------
export const SortieScenarios = z.array(z.object({
  id: ScnId, titre: z.string(), statut: StatutScenario, portefeuille: z.string(), placements: z.number().int(), eluPar: DecisionId.nullable(), alertes: z.number().int(),
}))

export const SortieVueScenario = z.object({
  scenario: Objet,
  lignes: z.array(z.object({
    lot: z.string(), initiative: IniId.nullable(), titreInitiative: z.string().nullable(), titreLot: z.string().nullable(), debut: Trimestre, duree: z.number().int(), periode: PeriodeSortie,
  })),
  bac: z.array(z.object({ cle: z.string(), initiative: IniId, titre: z.string().nullable(), statut: StatutLot, implicite: z.boolean(), titreInitiative: z.string() })),
  alertes: z.array(z.object({ code: z.enum(ALERTES_SCENARIO), lot: z.string() })),
  plusieursElus: z.boolean(),
  modifiable: z.boolean(),
  election: z.object({ decision: DecisionId, statut: z.string() }).nullable(),
})

// --- Planification (L4-E04) -----------------------------------------------------------------------------------------------------
const CodeAlerteScenario = z.enum(ALERTES_SCENARIO)
const Insight = z.object({
  code: z.enum(CODES_INSIGHT),
  ton: z.enum(['ok', 'neutre', 'info', 'alerte']),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.array(z.string())])),
})
const Occupation = z.object({ enParallele: z.array(z.number().int()), livraisons: z.array(z.number().int()) })
export const SortieVuePlanification = z.object({
  scenario: z.object({ id: ScnId, titre: z.string(), statut: StatutScenario, portefeuille: z.string(), eluPar: DecisionId.nullable() }),
  modifiable: z.boolean(),
  fenetre: z.object({ annee: z.number().int(), trimestres: z.array(Trimestre), annees: z.array(z.number().int()) }),
  initiatives: z.array(z.object({
    initiative: IniId, titre: z.string(), origine: z.string().nullable(), priorite: Priorite, rang: z.number().int().nullable(), debut: Trimestre, duree: z.number().int(), fin: Trimestre, souhaite: Trimestre.nullable(), ligne: z.number().int(),
    reste: z.number().int(), minimum: z.number().int(),
    lots: z.array(z.object({ cle: z.string(), debut: Trimestre, duree: z.number().int() })), alertes: z.array(CodeAlerteScenario), nonTenu: z.enum(NIVEAUX_ALERTE).nullable(), horsFenetre: z.boolean(),
  })),
  lots: z.array(z.object({
    cle: z.string(), initiative: IniId, titreInitiative: z.string(), titreLot: z.string().nullable(), implicite: z.boolean(), origine: z.string().nullable(),
    debut: Trimestre, duree: z.number().int(), fin: Trimestre, alertes: z.array(CodeAlerteScenario), nonTenu: z.enum(NIVEAUX_ALERTE).nullable(),
  })),
  lignes: z.number().int(),
  bac: z.array(z.object({ cle: z.string(), initiative: IniId, titreInitiative: z.string(), titreLot: z.string().nullable(), implicite: z.boolean(), origine: z.string().nullable(), priorite: Priorite, rang: z.number().int().nullable(), souhaite: Trimestre.nullable(), duree: z.number().int() })),
  occupation: z.object({ initiatives: Occupation, lots: Occupation }),
  insights: z.object({ bandeau: z.array(Insight), lecture: z.array(Insight) }),
  dependances: z.object({
    lignes: z.array(z.object({ cle: z.string(), chaine: z.string(), genre: z.enum(['chaine', 'libre']), titre: z.string(), initiatives: z.array(z.string()), lots: z.array(z.string()), tailleChaine: z.number().int() })),
    liens: z.array(z.object({ source: z.string(), cible: z.string(), nonTenu: z.enum(NIVEAUX_ALERTE).nullable() })),
    externes: z.array(z.object({ source: z.string(), cible: z.string(), cibleInitiative: IniId, cibleTitre: z.string().nullable(), portefeuille: z.string(), nonTenu: z.enum(NIVEAUX_ALERTE).nullable() })),
    insights: z.object({ bandeau: z.array(Insight), lecture: z.array(Insight) }),
  }),
  alertes: z.array(z.object({ code: CodeAlerteScenario, lot: z.string() })),
  etatRoadmap: z.enum(ETATS_ROADMAP).nullable(),
  election: z.object({ decision: DecisionId, statut: z.string() }).nullable(),
}) satisfies z.ZodType<VuePlanification>

// --- Roadmap agrégée : vues simplifiée et dépendances (L4-E09) -----------------------------------------------------------------
const NiveauSortie = z.enum(NIVEAUX_ALERTE)
const InsightsSortie = z.object({ bandeau: z.array(Insight), lecture: z.array(Insight) })
export const SortieVueRoadmap = z.object({
  etat: z.enum(ETATS_ROADMAP),
  raisons: z.object({ simules: z.array(z.string()), nonArbitres: z.array(z.string()) }),
  composition: z.object({ id: CmpId, titre: z.string() }).nullable(),
  choix: z.array(z.object({ portefeuille: z.string(), scenarios: z.array(z.object({ id: ScnId, titre: z.string(), statut: StatutScenario })) })),
  selection: z.array(SelectionPortefeuille),
  fenetre: z.object({ annee: z.number().int(), trimestres: z.array(Trimestre), annees: z.array(z.number().int()) }),
  filtres: z.object({ origine: z.string().nullable(), maturite: z.enum(MATURITES_CHIFFRAGE).nullable(), priorite: Priorite.nullable() }),
  bandes: z.array(z.object({
    portefeuille: z.string(),
    source: z.discriminatedUnion('type', [
      z.object({ type: z.literal('scenario'), id: ScnId, statut: StatutScenario, titre: z.string() }),
      z.object({ type: z.literal('souhaite') }),
    ]),
    elu: ScnId.nullable(),
    alerte: z.literal('choix_invalide').nullable(),
    lignes: z.number().int(),
    lignesMetro: z.number().int(),
    horsFenetre: z.number().int(),
    barres: z.array(z.object({
      initiative: IniId, titre: z.string(), origine: z.string().nullable(), maturite: z.enum(MATURITES_CHIFFRAGE), priorite: Priorite, rang: z.number().int().nullable(), debut: Trimestre, duree: z.number().int(), fin: Trimestre,
      reste: z.number().int(),
      ligne: z.number().int(), ligneMetro: z.number().int(), horsFenetre: z.boolean(), pointille: z.boolean(), nonTenu: NiveauSortie.nullable(), adherences: z.number().int(), enRelation: z.boolean(),
      losanges: z.array(z.object({ porte: CodePorte, etat: z.enum(['franchie', 'prevue']), date: DateIso, mois: z.number().nullable() })),
    })),
  })),
  affichees: z.number().int(),
  total: z.number().int(),
  masquees: z.number().int(),
  insights: z.object({ simplifiee: InsightsSortie, dependances: InsightsSortie }),
  correspondances: z.array(z.object({
    cle: z.string(), fournit: IniId, attend: IniId, fournitPortefeuille: z.string(), attendPortefeuille: z.string(), fournitTitre: z.string(), attendTitre: z.string(),
    source: z.string(), cible: z.string(), nature: z.enum(NATURES_DEPENDANCE), criticite: z.enum(CRITICITES_DEPENDANCE), etat: z.enum(ETATS_CORRESPONDANCE), niveau: NiveauSortie.nullable(),
    ecartTrimestres: z.number().int().nullable(), ecartMois: z.number().int().nullable(), ecartJours: z.number().int().nullable(), dateTenable: Trimestre.nullable(),
    margeTrimestres: z.number().int().nullable(), margeMois: z.number().int().nullable(), finFournit: Trimestre.nullable(), debutAttend: Trimestre.nullable(), decision: DecisionId.nullable(),
  })),
  noeuds: z.array(z.object({ initiative: IniId, correspondances: z.number().int(), adherences: z.number().int() })),
  flux: z.object({
    portefeuilles: z.array(z.string()),
    cellules: z.array(z.object({ fournit: z.string(), attend: z.string(), n: z.number().int(), nonTenues: z.number().int(), tenues: z.number().int() })),
    centre: z.object({ portefeuille: z.string(), attend: z.array(z.string()), attendu: z.array(z.string()) }).nullable(),
  }),
})

/** Export pptx de la roadmap : le fichier part dans la réponse (base64), rien n'est stocké. */
export const SortieExportReferentiel = z.object({
  nom: z.string(), type: z.string(), contenuBase64: z.string(), taille: z.number().int(), genereLe: z.string(), totalObjets: z.number().int(), fichiers: z.number().int(), ignores: z.number().int(),
})
export const SortieExportRoadmap = z.object({ nom: z.string(), type: z.string(), contenuBase64: z.string() })

// --- Compositions et état de la roadmap (L4-E08-F02) -------------------------------------------------------------------------
const Placement = z.object({ lot: z.string(), debut: Trimestre, duree: z.number().int() })
export const SortieRoadmap = z.object({
  portefeuilles: z.array(z.object({
    portefeuille: z.string(),
    source: z.discriminatedUnion('type', [
      z.object({ type: z.literal('scenario'), id: ScnId, statut: StatutScenario, titre: z.string() }),
      z.object({ type: z.literal('souhaite') }),
    ]),
    elu: ScnId.nullable(),
    alerte: z.literal('choix_invalide').nullable(),
    placements: z.array(Placement),
  })),
  etat: z.enum(ETATS_ROADMAP),
  raisons: z.object({ simules: z.array(z.string()), nonArbitres: z.array(z.string()) }),
  composition: z.object({ id: CmpId, titre: z.string() }).nullable(),
  choix: z.array(z.object({ portefeuille: z.string(), scenarios: z.array(z.object({ id: ScnId, titre: z.string(), statut: StatutScenario })) })),
})
export const SortieCompositions = z.array(z.object({ id: CmpId, titre: z.string(), auteur: z.string(), date: DateIso }))
export const SortieComposition = z.object({ id: CmpId, titre: z.string(), auteur: z.string(), date: DateIso, selection: z.array(SelectionPortefeuille) })

// --- Clichés et comparaison (L4-E08-F03) -------------------------------------------------------------------------------------
export { Cliche as SortieCliche } from '@cadre/domaine'
const ResumeClicheSortie = z.object({ id: ClicheId, date: DateIso, auteur: z.string(), motif: z.string(), etat: z.enum(ETATS_ROADMAP) })
export const SortieCliches = z.array(ResumeClicheSortie)
const PlacementComparaison = z.object({ portefeuille: z.string(), debut: Trimestre, duree: z.number().int(), fin: Trimestre })
export const SortieComparaison = z.object({
  cliche: ResumeClicheSortie,
  comparaison: z.object({
    apparus: z.array(PlacementComparaison.extend({ lot: z.string() })),
    disparus: z.array(PlacementComparaison.extend({ lot: z.string() })),
    glisses: z.array(z.object({ lot: z.string(), avant: PlacementComparaison, apres: PlacementComparaison, ecartDebut: z.number().int(), ecartFin: z.number().int() })),
    inchanges: z.number().int(),
    etat: z.object({ avant: z.enum(ETATS_ROADMAP), apres: z.enum(ETATS_ROADMAP) }),
  }),
})

// --- Validation (L4-E10) --------------------------------------------------------------------------------------------------
const StatutAttenduSortie = z.enum(['fourni', 'partiel', 'non_demarre'])
const RefDecision = z.object({ id: DecisionId, statut: z.string() })
export const SortieValidation = z.object({
  initiative: IniId,
  validation: ValidationInitiative,
  modifiable: z.boolean(),
  complexite: z.object({ valeur: z.string().nullable(), proposee: z.string().nullable(), validePar: z.string().nullable(), choix: z.array(z.string()) }),
  maturiteChiffrage: z.enum(MATURITES_CHIFFRAGE),
  parcours: z.array(z.object({ code: z.enum(['idee', 'porte_a', 'avant_projet', 'porte_b', 'construction', 'livree']), etat: z.enum(['fait', 'courant', 'a_venir']) })),
  portes: z.array(z.object({
    code: CodePorte, libelle: z.string(), etat: z.enum(ETATS_PORTE), issue: IssuePorte.nullable(), issuesPermises: z.array(IssuePorte),
    prevue: DateIso.nullable(), franchieLe: DateIso.nullable(), instance: TypeInstance, decision: DecisionId.nullable(), decisionOuverte: RefDecision.nullable(),
    attendus: z.array(z.object({ code: z.string(), statut: StatutAttenduSortie, calcule: z.boolean(), note: z.string().nullable() })),
    score: z.object({ fournis: z.number().int(), total: z.number().int(), pourcent: z.number().int() }),
    avis: z.object({
      requis: z.boolean(), decision: DecisionId.nullable(), avis: AvisArchitecture.nullable(), demande: RefDecision.nullable(),
      prochaineSeance: z.object({ id: InstanceId, date: DateIso }).nullable(),
    }).nullable(),
  })),
  alertes: z.array(z.object({ code: z.enum([...ALERTES_VALIDATION, ...ALERTES_DEPENDANCE]), niveau: z.enum(['rouge', 'orange']), cible: z.string().optional(), classeePar: DecisionId.optional() })),
})

// --- Dépendances (L4-E02) ----------------------------------------------------------------------------------------------------
const DependanceVue = z.object({
  id: z.string(), source: z.string(), sourceInitiative: IniId, sourceGenre: z.enum(['lot', 'implicite', 'initiative']), sourceTitre: z.string().nullable(),
  cible: z.string(), cibleType: z.enum(['noeud', 'decision', 'inconnue']), cibleResolue: z.string().nullable(), cibleInitiative: IniId.nullable(), cibleTitre: z.string().nullable(),
  nature: z.enum(NATURES_DEPENDANCE), criticite: z.enum(CRITICITES_DEPENDANCE), justification: z.string().nullable(), livrableAttendu: z.string().nullable(), aConfirmer: z.boolean(),
  etat: z.enum(ETATS_DEPENDANCE),
  alerte: z.object({ code: z.enum(ALERTES_DEPENDANCE), niveau: z.enum(NIVEAUX_ALERTE) }).nullable(),
  classeePar: DecisionId.nullable(), cycle: z.array(z.string()).nullable(), entrePortefeuilles: z.boolean(),
  ecartTrimestres: z.number().int().nullable(), ecartJours: z.number().int().nullable(), dateTenable: Trimestre.nullable(),
  periodeSource: PeriodeSortie.nullable(), periodeCible: PeriodeSortie.nullable(), sourcePortefeuille: z.string().nullable(), sourceOrigine: z.string().nullable(),
})

export const SortieDependancesInitiative = z.object({
  initiative: IniId,
  modifiable: z.boolean(),
  noeuds: z.array(z.object({
    noeud: z.string(), genre: z.enum(['lot', 'implicite', 'initiative']), titre: z.string(), statut: StatutLot, dependDe: z.array(DependanceVue), requisPar: z.array(DependanceVue),
  })),
})

export const SortieDependancesNonTenues = z.object({ dependances: z.array(DependanceVue), rouges: z.number().int(), oranges: z.number().int(), classees: z.number().int() })

export const SortieResultatDependance = z.object({ initiative: Objet, cycle: z.array(z.string()).nullable() })

// --- Adhérences (L4-E03) -----------------------------------------------------------------------------------------------------
const SignalSortie = z.object({ code: z.enum(SIGNAUX_ADHERENCE), poids: z.number().int(), elements: z.array(z.string()) })

export const AdherenceVue = z.object({
  a: IniId, b: IniId, lotA: z.string().nullable(), lotB: z.string().nullable(), signaux: z.array(SignalSortie), score: z.number().int(),
  etat: z.enum(ETATS_ADHERENCE), qualification: z.enum(QUALIFICATIONS_ADHERENCE).nullable(), nouveauxSignaux: z.array(z.enum(SIGNAUX_ADHERENCE)),
  parLots: z.array(z.object({ a: z.string(), b: z.string(), score: z.number().int(), signaux: z.array(SignalSortie) })),
  aTitre: z.string(), bTitre: z.string(), aPortefeuille: z.string().nullable(), bPortefeuille: z.string().nullable(), entrePortefeuilles: z.boolean(),
  qualifiee: z.object({ qualifiePar: z.string(), date: DateIso, decision: DecisionId.nullable(), score: z.number().int(), signaux: z.array(z.enum(SIGNAUX_ADHERENCE)) }).nullable(),
})

export const SortieAdherences = z.object({ seuil: z.number().int(), adherences: z.array(AdherenceVue) })

export const SortieParametrageAdherences = z.object({
  parametrage: z.object({ seuil: z.number().int(), poidsSansRecouvrement: z.number().int(), poids: z.array(z.object({ signal: z.enum(SIGNAUX_ADHERENCE), poids: z.number().int() })) }),
})

export const SortieQualificationAdherence = z.object({
  lien: z.object({ type: z.literal('adherence'), cible: IniId, qualification: z.enum(QUALIFICATIONS_ADHERENCE), signaux: z.array(z.enum(SIGNAUX_ADHERENCE)), score: z.number().int(), qualifiePar: z.string(), date: DateIso, decision: DecisionId.nullable() }),
  initiative: Objet,
  decision: Objet.nullable(),
  inscrite: z.boolean(),
  dependance: z.object({ source: z.string(), cible: z.string(), cycle: z.array(z.string()).nullable() }).nullable(),
  options: z.array(z.object({ code: z.enum(['fusionner', 'abandonner']), initiative: IniId, vers: IniId.nullable() })),
  adherence: AdherenceVue.nullable(),
})

export const SortiePropositionAdherence = z.object({
  proposition: z.object({ qualification: z.enum(QUALIFICATIONS_ADHERENCE), justification: z.string() }).nullable(),
  raison: z.enum(['assistant_inactif', 'indisponible']).nullable(),
})

export const SortieNoteArbitrage = z.object({ version: z.number().int(), piece: PieceJointe })

export const SortieMatriceAdherences = z.object({
  seuil: z.number().int(), total: z.number().int(), filtreObligatoire: z.boolean(), limite: z.number().int(), portefeuilles: z.array(z.string()), origines: z.array(z.string()),
  initiatives: z.array(z.object({
    id: IniId, titre: z.string(), statut: z.string(), portefeuille: z.string().nullable(), origine: z.string().nullable(), priorite: Priorite, rang: z.number().int().nullable(), periode: PeriodeSortie.nullable(), scoreCumule: z.number().int(), annulee: z.boolean(),
    lots: z.array(z.object({ id: z.string(), titre: z.string(), statut: StatutLot })),
  })),
  adherences: z.array(AdherenceVue.extend({ conflitOuvert: z.boolean(), statutDecision: z.string().nullable() })),
  dependances: z.array(z.object({
    source: z.string(), sourceInitiative: IniId, cible: z.string(), cibleResolue: z.string().nullable(), cibleInitiative: IniId, criticite: z.enum(CRITICITES_DEPENDANCE), nature: z.enum(NATURES_DEPENDANCE),
    etat: z.enum(ETATS_DEPENDANCE), nonTenue: z.boolean(),
  })),
  bandeau: z.object({
    nonQualifiees: z.number().int(), dependancesNonTenues: z.number().int(), conflitsOuverts: z.number().int(),
    plusAdherentes: z.array(z.object({ id: IniId, titre: z.string(), score: z.number().int() })),
  }),
})

// --- Priorisation (L4-E05) ---

const LignePriorisation = z.object({
  id: IniId, titre: z.string(), statut: z.string(), portefeuille: z.string().nullable(), origine: z.string().nullable(), priorite: Priorite, rang: z.number().int().nullable(),
  valeur: z.object({ nature: z.array(z.string()), valeurAttendue: z.string().nullable() }),
  cout: z.object({ build: z.number(), runAnnuel: z.number(), devise: z.string() }).nullable(),
  periode: PeriodeSortie.nullable(),
  dependances: z.object({ recues: z.number().int(), emises: z.number().int() }),
  scoreAdherence: z.number().int(), decisionsBloquantes: z.number().int(),
  wsjf: z.object({ notes: Wsjf.nullable(), coutDuRetard: z.number().nullable(), score: z.number().nullable() }),
  alertes: z.array(z.enum(ALERTES_PRIORISATION)),
})
const ClasseDeclasse = z.object({ id: IniId, priorite: z.enum(['p2', 'p3']) })
export const SortieVuePriorisation = z.object({
  portefeuille: z.string(),
  portefeuilles: z.array(z.object({ code: z.string(), libelle: z.string(), nombreP1: z.number().int(), depasse: z.boolean() })),
  plafond: z.object({ portefeuille: z.string(), plafond: z.number().int(), nombre: z.number().int(), depasse: z.boolean(), excedent: z.number().int() }),
  classees: z.array(LignePriorisation), nonClassees: z.array(LignePriorisation), autres: z.array(LignePriorisation),
  brouillon: z.object({ id: DecisionId, generePar: z.literal('assistant').nullable(), ordre: z.array(IniId), declasses: z.array(ClasseDeclasse) }).nullable(),
  evaluation: z.object({
    ordre: z.array(IniId), declasses: z.array(ClasseDeclasse), depuisBrouillon: z.boolean(),
    changements: z.array(z.object({
      id: IniId, nature: z.enum(NATURES_CHANGEMENT),
      avant: z.object({ priorite: Priorite, rang: z.number().int().nullable() }), apres: z.object({ priorite: Priorite, rang: z.number().int().nullable() }),
    })),
    alertes: z.array(z.object({ code: z.enum(ALERTES_CLASSEMENT), id: IniId, avec: IniId })),
  }),
  ordreWsjf: z.array(IniId),
  decisionEnAttente: z.object({ id: DecisionId, statut: z.string() }).nullable(),
  assistantActif: z.boolean(),
})
export const SortieResultatIaPriorisation = z.object({ decision: Objet.nullable(), mode: z.enum(['propose', 'indisponible']) })

// --- Capacité (L5-E01) ---------------------------------------------------------------------------------------------------
const ParametresCafSortie = ParametresCaf
const GabaritSortie = z.object({
  code: CodeParametre, libelle: z.string().nullable(), nominal: z.record(z.string(), z.number().int()), coutAnnuel: z.number(), coutExtensionPersonneAn: z.number(),
  effectifNominal: z.number(), effectifEtendu: z.number(), cafNominalJh: z.number(), cafEtendueJh: z.number(), parametresEffectifs: ParametresCafSortie,
})
export const SortieParametresCapacite = z.object({
  parametres: ParametresCafSortie,
  portefeuilles: z.array(z.object({ code: CodeParametre, libelle: z.string(), enveloppeSquads: z.number().int().nullable(), accompagnementPct: z.number().nullable(), gabarits: z.array(GabaritSortie) })),
  equipesTransverses: z.array(EquipeTransverse),
  erreur: z.string().nullable(),
})

const EtatVerdictSortie = z.enum(ETATS_VERDICT)
const CibleSortie = z.object({ initiative: z.string(), titre: z.string(), lots: z.array(z.string()) })
const NouvelleSquadSortie = z.object({ debut: Trimestre, debutMois: MoisAnnee, finMois: MoisAnnee, nombre: z.number().int(), occupation: z.number() })
export const SortieVueCapacite = z.object({
  parametres: ParametresCafSortie,
  gabarit: z.string().nullable(),
  enveloppe: z.number().int().nullable(),
  scenarioElu: z.boolean(),
  trimestres: z.array(z.object({
    trimestre: Trimestre, besoin: z.number(), etat: EtatVerdictSortie, renfort: z.number(), excedent: z.number(), inoccupee: z.number(), squads: z.number(),
    capaciteNominale: z.number(), capaciteEtendue: z.number(), occupation: z.number().nullable(), jh: z.number(),
  })),
  verdict: EtatVerdictSortie,
  nouvellesSquads: z.array(NouvelleSquadSortie),
  propositions: z.array(z.object({ type: z.enum(TYPES_PROPOSITION), trimestres: z.array(Trimestre), cibles: z.array(CibleSortie), squads: z.object({ nombre: z.number().int(), debut: Trimestre }).optional() })),
  squads: z.array(z.object({
    code: z.string(), debut: MoisAnnee, fin: MoisAnnee, finEffective: MoisAnnee, etat: z.enum(['engagee', 'proposee']), empruntee: z.boolean(), pretePar: z.string().nullable(), decision: z.string().nullable(), liberable: Trimestre.nullable(),
  })),
  confiance: z.object({ moyenne: z.number().nullable(), niveau: Confiance.nullable(), lotsPris: z.number().int(), sansConfiance: z.number().int() }),
  nonChiffres: z.array(z.object({ cle: z.string(), initiative: z.string() })),
  aPlacer: z.array(z.object({ cle: z.string(), initiative: z.string() })),
  recrutement: z.object({
    squads: z.array(z.object({ annee: z.number().int(), debut: Trimestre, nombre: z.number().int() })),
    renforts: z.array(z.object({ trimestre: Trimestre, profil: z.string(), personnes: z.number().int() })),
    totalSquads: z.number().int(), picRenforts: z.number().int(),
  }),
  cout: z.object({
    parTrimestre: z.array(z.object({ trimestre: Trimestre, existantes: z.number(), extensions: z.number(), nouvelles: z.number(), total: z.number() })),
    total: z.object({ existantes: z.number(), extensions: z.number(), nouvelles: z.number(), total: z.number() }),
    engagementNouvelles: z.number(),
  }),
  alertes: z.array(z.object({ code: z.enum(CODES_ALERTE_CAPACITE), objet: z.string().nullable(), nombre: z.number().int().optional() })),
})

export const SortieCapaciteScenario = z.object({
  scenario: z.object({ id: z.string(), titre: z.string(), statut: StatutScenario, portefeuille: z.string() }),
  portefeuille: z.object({ code: z.string(), libelle: z.string().nullable() }),
  annee: z.number().int(),
  annees: z.array(z.number().int()),
  vue: SortieVueCapacite,
  lots: z.array(z.object({
    cle: z.string(), initiative: z.string(), titreInitiative: z.string(), titreLot: z.string().nullable(), statut: z.string(), priorite: z.string(), chargeJh: z.number().nullable(), confiance: z.string().nullable(),
    placement: z.object({ debut: z.string(), duree: z.number().int() }).nullable(),
  })),
  saisies: z.array(z.object({
    id: z.string(), titre: z.string(), statut: z.string(), priorite: z.string(), taille: z.string().nullable(), chargeJh: z.number().nullable(), devParTrimestre: z.number().nullable(), confiance: z.string().nullable(), accompagnementPct: z.number().nullable(), modifiable: z.boolean(),
    lots: z.array(z.object({ id: z.string(), titre: z.string(), statut: z.string(), taille: z.string().nullable(), chargeJh: z.number().nullable(), devParTrimestre: z.number().nullable(), confiance: z.string().nullable() })),
  })),
  hypothetique: z.boolean(),
  coutDevTrimestre: z.number().nullable(),
})

export const SortieComparaisonCapacite = z.object({
  annee: z.number().int(),
  lignes: z.array(z.object({
    scenario: z.string(), titre: z.string(), statut: StatutScenario, portefeuille: z.string(), verdict: EtatVerdictSortie, trimestresNeRentrentPas: z.number().int(), trimestresEtendus: z.number().int(),
    picBesoin: z.number(), squadsProposees: z.number().int(), recrutement: SortieVueCapacite.shape.recrutement, coutTotal: z.number(), confiance: SortieVueCapacite.shape.confiance, propositions: z.array(z.string()),
  })),
})

export const SortieVueLissage = z.object({
  scenario: z.object({ id: z.string(), titre: z.string(), portefeuille: z.string() }),
  squads: z.number().int(),
  tolerance: z.number().int(),
  lots: z.array(z.object({
    cle: z.string(), initiative: z.string(), debut: Trimestre, duree: z.number().int(), debutIdeal: Trimestre, retard: z.number().int(), horsTolerance: z.boolean(), fixe: z.boolean(), nonChiffre: z.boolean(),
    extension: z.boolean(), depasseCapacite: z.boolean(), titreInitiative: z.string(), titreLot: z.string().nullable(), priorite: z.string(), placementSource: z.object({ debut: z.string(), duree: z.number().int() }).nullable(),
  })),
  stats: z.object({
    squads: z.number().int(), besoinPic: z.number(), besoinPicSimultane: z.number(), squadsAuPic: z.number().int(), squadsAuPicSimultane: z.number().int(), retardMax: z.number(), retardMoyen: z.number(),
    horsTolerance: z.number().int(), occupationMoyenne: z.number(), occupationMinimale: z.number(), nonChiffres: z.number().int(),
  }),
  stable: z.object({
    squads: z.number().int().nullable(), essais: z.array(z.object({ squads: z.number().int(), retardMax: z.number(), horsTolerance: z.number().int() })), squadsAuPicSimultane: z.number().int(), retardMax: z.number().nullable(),
  }),
})

export const SortiePlacementLisse = z.object({
  scenario: Objet,
  stats: SortieVueLissage.shape.stats,
  horsTolerance: z.array(z.string()),
})
export const SortieDecisionLissage = z.object({ decision: Objet, mode: z.enum(['propose', 'indisponible']) })

// --- Équipes transverses, export et import xlsx (L5-E01-F05 et F06) ---------------------------------------------------------------
const NiveauOccupationSortie = z.enum(NIVEAUX_OCCUPATION)
export const SortieVueTransverse = z.object({
  scenario: z.object({ id: z.string(), titre: z.string(), portefeuille: z.string() }),
  annee: z.number().int(),
  trimestres: z.array(Trimestre),
  equipes: z.array(z.object({
    code: z.string(), libelle: z.string().nullable(), capaciteJTrimestre: z.number(), mode: z.enum(['pourcentage', 'forfait']),
    trimestres: z.array(z.object({
      trimestre: Trimestre, besoin: z.number(), capacite: z.number(), occupation: z.number().nullable(), niveau: NiveauOccupationSortie,
      contributions: z.array(z.object({ initiative: z.string(), jours: z.number(), demarre: z.boolean() })),
    })),
  })),
  alertes: z.array(z.object({ code: z.enum(CODES_ALERTE_TRANSVERSE), initiative: z.string(), equipe: z.string().nullable() })),
  insights: z.array(z.object({ equipe: z.string(), trimestre: Trimestre, pourcentage: z.number(), niveau: z.enum(['orange', 'rouge']), initiatives: z.array(z.string()), demarrent: z.number().int() })),
  titres: z.record(z.string(), z.string()),
  surcharges: z.array(z.object({ initiative: z.string(), equipe: z.string(), pourcentage: z.number().nullable(), jours: z.number().nullable(), justification: z.string() })),
})

export const SortieExportCapacite = z.object({
  nom: z.string(), type: z.string(), contenuBase64: z.string(), taille: z.number().int(), feuilles: z.record(z.string(), z.number().int()),
})
const ValeurEchangeSortie = z.union([z.string(), z.number(), z.null()])
export const SortieAnalyseImport = z.object({
  ecarts: z.array(z.object({ id: z.string(), feuille: z.enum(['tailles', 'squads', 'placements']), cle: z.string(), champ: z.string(), avant: ValeurEchangeSortie, apres: ValeurEchangeSortie, ligne: z.number().int() })),
  erreurs: z.array(z.object({ feuille: z.string(), ligne: z.number().int(), code: z.enum(['valeur_invalide', 'objet_introuvable', 'non_modifiable', 'en_double', 'feuille_trop_longue']), champ: z.string().nullable() })),
  feuilles: z.record(z.string(), z.number().int()),
  ignorees: z.array(z.string()),
})
export const SortieApplicationImport = z.object({ appliques: z.number().int(), ecartes: z.number().int(), objets: z.array(z.string()) })

// --- Vues capacitaires de la planification et de la roadmap (L5-E01b) ---------------------------------------------------------
const InsightCapaciteSortie = z.object({ code: z.string(), ton: z.enum(['ok', 'neutre', 'info', 'alerte']), params: z.record(z.string(), z.union([z.string(), z.number(), z.array(z.string())])) })
const BlocSquadSortie = z.object({
  cle: z.string(), initiative: z.string(), titreInitiative: z.string(), titreLot: z.string().nullable(), debut: Trimestre, duree: z.number().int(), priorite: Priorite, rang: z.number().int().nullable(),
  chargeJh: z.number(), dev: z.number(), relais: z.array(z.string()), voie: z.number().int(),
})
export const SortieCapacitaireSquads = z.object({
  scenario: z.object({ id: z.string(), titre: z.string(), statut: StatutScenario, portefeuille: z.string() }),
  annee: z.number().int(),
  trimestres: z.array(Trimestre),
  verdict: EtatVerdictSortie,
  repartition: z.object({
    lignes: z.array(z.object({
      code: z.string(), numero: z.number().int(), origine: z.enum(['enveloppe', 'scenario']), etat: z.enum(['engagee', 'proposee']).nullable(), empruntee: z.boolean(), occupation: z.number().nullable(), pic: z.number().nullable(), voies: z.number().int(),
      parTrimestre: z.array(z.object({ trimestre: Trimestre, charge: z.number(), nominal: z.number(), etendue: z.number(), etat: z.enum([...ETATS_VERDICT, 'absente']) })),
      blocs: z.array(BlocSquadSortie),
    })),
    horsCapacite: z.array(BlocSquadSortie.extend({ cause: z.enum(['capacite', 'fragmentation']) })),
    voiesHorsCapacite: z.number().int(),
    relais: z.number().int(),
    nonChiffres: z.array(z.string()), aPlacer: z.array(z.string()), horsFenetre: z.array(z.string()),
    alertes: z.array(z.object({ code: z.enum(['non_chiffres', 'a_placer', 'hors_fenetre', 'aucune_squad']), nombre: z.number().int() })),
  }),
  origines: z.record(z.string(), z.string().nullable()),
  insights: z.array(InsightCapaciteSortie),
  bandeau: z.array(InsightCapaciteSortie),
  enveloppe: z.number().int().nullable(),
})

export const SortieCapacitaireRoadmap = z.object({
  etat: z.enum(ETATS_ROADMAP),
  fenetre: z.object({ annee: z.number().int(), trimestres: z.array(Trimestre) }),
  resume: z.object({ squads: z.number().int(), squadsAn: z.number(), coutTotal: z.number() }),
  bandes: z.array(z.object({
    portefeuille: z.string(),
    source: z.union([z.object({ type: z.literal('scenario'), id: z.string(), statut: z.string(), titre: z.string() }), z.object({ type: z.literal('souhaite') })]),
    vue: SortieVueCapacite,
    insights: z.array(InsightCapaciteSortie),
  })),
  transverse: SortieVueTransverse.pick({ equipes: true, alertes: true, insights: true, titres: true }),
})

/** Vue capacitaire au trimestre de la roadmap (UX-E03-F04) : codes neutres, un bloc par portefeuille, jamais d'agrégat de besoin entre portefeuilles. */
const VerdictVueCapacitaireSortie = z.enum(VERDICTS_VUE_CAPACITAIRE)
export const SortieVueCapacitaire = z.object({
  exercice: z.number().int(),
  fenetre: z.object({ annee: z.number().int(), trimestres: z.array(Trimestre) }),
  seuils: z.object({ seuilAllongerTrimestres: z.number().int(), seuilStafferTrimestres: z.number().int() }),
  portefeuilles: z.array(z.object({
    portefeuille: z.string(),
    enveloppe: z.object({ squads: z.number().int(), developpeurs: z.number().int(), composition: z.array(z.number().int()) }),
    trimestres: z.array(z.object({
      trimestre: Trimestre, besoin: z.number(), ecart: z.number(), auDessus: z.boolean(), depassement: z.number(), coutDepassement: z.number().nullable(), engagement: z.enum(['engagee', 'a_renouveler']),
    })),
    besoinSoutenu: z.number().int(), ecartSoutenu: z.number(), trimestresAuDessus: z.number().int(), suiteAuDessus: z.number().int(), pic: z.number(), coutDepassement: z.number().nullable(),
    verdict: VerdictVueCapacitaireSortie, coutSquads: z.number().nullable(),
  })),
  bandeau: z.object({
    portefeuilles: z.array(z.object({
      portefeuille: z.string(), squads: z.number().int(), developpeurs: z.number().int(), besoinSoutenu: z.number().int(), ecartSoutenu: z.number(),
      trimestresAuDessus: z.number().int(), pic: z.number(), coutDepassement: z.number().nullable(), verdict: VerdictVueCapacitaireSortie, coutSquads: z.number().nullable(),
    })),
    squads: z.number().int(), developpeurs: z.number().int(), coutSquads: z.number().nullable(), coutDepassement: z.number().nullable(),
  }),
})

const SortieEcartBrouillon =z.object({ initiative: z.string(), debut: z.string().nullable(), fin: z.string().nullable(), annulee: z.boolean() })
const SortiePostit = z.object({ id: z.string(), initiative: z.string().nullable(), texte: z.string(), x: z.number().nullable(), y: z.number().nullable(), auteur: z.string(), date: z.string() })
const SortieParametresVue = z.object({
  annee: z.number().nullable(), exercice: z.number().nullable(), composition: z.string().nullable(),
  selection: z.array(z.object({ portefeuille: z.string(), choix: z.string() })),
  origine: z.string().nullable(), maturite: z.string().nullable(), priorite: z.string().nullable(), vue: z.string(), mode: z.string(),
})
/** Brouillon de roadmap (UX-E02-F01) ; `null` quand aucun brouillon n'est ouvert. `base` et `parametres` : UX-E03-F07 (absents des brouillons antérieurs). */
export const SortieBrouillonRoadmap = z.object({
  nom: z.string(), creePar: z.string(), creeLe: z.string(), modifieLe: z.string(), version: z.number(), curseur: z.number(),
  ecarts: z.array(SortieEcartBrouillon),
  empreinteVigueur: z.string(),
  base: SortieParametresVue.optional(), parametres: SortieParametresVue.optional(),
  journal: z.array(z.discriminatedUnion('type', [
    z.object({ type: z.literal('ecart'), groupe: z.number().nullable(), initiative: z.string(), avant: SortieEcartBrouillon.nullable(), apres: SortieEcartBrouillon.nullable(), date: z.string(), auteur: z.string() }),
    z.object({ type: z.literal('postit'), groupe: z.number().nullable(), id: z.string(), avant: SortiePostit.nullable(), apres: SortiePostit.nullable(), date: z.string(), auteur: z.string() }),
  ])),
  postits: z.array(SortiePostit),
}).nullable()

const SortieLigneImpact = z.object({ id: z.string(), a: z.string(), b: z.string(), niveau: z.enum(['rouge', 'orange']).nullable(), aTitre: z.string(), bTitre: z.string() })
const SortiePaireAdherence = z.object({ a: z.string(), b: z.string(), aTitre: z.string(), bTitre: z.string(), score: z.number() })
const SortieCompteur = z.object({ vigueur: z.number(), brouillon: z.number(), ecart: z.number() })
/** Ce que le brouillon change (UX-E02-F04) ; `null` sans brouillon. */
export const SortieImpactBrouillon = z.object({
  nom: z.string(), dependancesNonTenues: SortieCompteur, adherencesProposees: SortieCompteur,
  nouvelles: z.array(SortieLigneImpact), resolues: z.array(SortieLigneImpact), caduques: z.array(SortieLigneImpact),
  adherencesNouvelles: z.array(SortiePaireAdherence), adherencesResolues: z.array(SortiePaireAdherence), annulees: z.array(z.string()),
}).nullable()
const SortiePlan = z.object({
  scenarios: z.array(z.object({ portefeuille: z.string(), titre: z.string(), placements: z.array(z.object({ lot: z.string(), debut: z.string(), duree: z.number() })), notes: z.array(z.string()) })),
  abandons: z.array(z.object({ initiative: z.string(), titre: z.string() })), dejaFinales: z.array(z.string()), dependancesNonTenues: z.number(), roadmapChangee: z.boolean(),
})
export const SortiePlanValidation = SortiePlan
export const SortieValidationBrouillon = z.object({ scenarios: z.array(z.string()), abandonnees: z.array(z.string()), plan: SortiePlan })

const SortiePeriodeLigne = z.object({ debut: z.string(), fin: z.string() })
/** Lignes de la roadmap en brouillon (UX-E02-F02) ; `null` sans brouillon. */
export const SortieVueBrouillon = z.object({
  lignes: z.array(z.object({ initiative: z.string(), titre: z.string(), portefeuille: z.string().nullable(), vigueur: SortiePeriodeLigne.nullable(), brouillon: SortiePeriodeLigne.nullable(), annulee: z.boolean(), modifiee: z.boolean(), notes: z.number() })),
}).nullable()

// Extension Budget (UX-E03-F02)
const MontantTrimestreSortie = z.object({ trimestre: Trimestre, montant: z.number() })
const PlacementBudgetSortie = z.object({ debut: Trimestre, duree: z.number().int() })
export const SortieBudgetInitiative = z.object({
  initiative: z.object({ id: IniId, titre: z.string(), portefeuille: z.string().nullable() }),
  devise: z.string(),
  coutJourSquad: z.number(),
  /** Chiffrage en développeurs (UX-E03-F06) : paramètres du coût d'un trimestre. */
  coefficientProjet: z.number(),
  joursProductifsTrimestre: z.number(),
  origine: z.enum(['dev', 'taille', 'mixte']).nullable(),
  estime: z.boolean(),
  capex: z.number().nullable(),
  opexAnnuel: z.number().nullable(),
  chargeJh: z.number().nullable(),
  coutTroisAns: z.number().nullable(),
  periode: PlacementBudgetSortie.nullable(),
  source: z.enum(['scenario', 'souhaite']).nullable(),
  exercices: z.array(z.object({ exercice: z.number().int(), capex: z.number(), opex: z.number(), enveloppeCapex: z.number().nullable(), partEnveloppe: z.number().nullable() })),
  partEnveloppe: z.object({ exercice: z.number().int(), part: z.number().nullable(), enveloppe: z.number().nullable() }).nullable(),
  lots: z.array(z.object({ id: z.string().nullable(), titre: z.string().nullable(), statut: z.string(), devParTrimestre: z.number().nullable(), origine: z.enum(['dev', 'taille']).nullable(), chargeJh: z.number().nullable(), cout: z.number().nullable(), placement: PlacementBudgetSortie.nullable(), capexParTrimestre: z.array(MontantTrimestreSortie) })),
  ecartLots: z.object({ build: z.number(), sommeLots: z.number(), ecart: z.number(), lotsNonChiffres: z.number().int(), signale: z.boolean() }).nullable(),
  capexParTrimestre: z.array(MontantTrimestreSortie),
  opexParTrimestre: z.array(MontantTrimestreSortie),
}) satisfies z.ZodType<BudgetInitiative>

// Extension Budget (UX-E03-F03) : budget de la roadmap pour un exercice
const MontantNullableTrimestreSortie = z.object({ trimestre: Trimestre, montant: z.number().nullable() })
const SortieLigneBudgetInitiative = z.object({
  initiative: z.string(), titre: z.string(), portefeuille: z.string(), priorite: z.string().nullable(), periode: PlacementBudgetSortie, estime: z.boolean(), chargeJh: z.number().nullable(),
  capex: z.number().nullable(), runAnnuel: z.number().nullable(), capexExercice: z.number().nullable(), opexExercice: z.number().nullable(), coutTroisAns: z.number().nullable(),
})
export const SortieBudgetRoadmap = z.object({
  exercice: z.number().int(),
  exercices: z.array(z.number().int()),
  debutExerciceMois: DebutExercice,
  trimestres: z.array(Trimestre),
  devise: z.string(),
  avecEnveloppes: z.boolean(),
  global: z.object({
    capex: z.number(), opex: z.number(), revex: z.number().nullable(), total: z.number(),
    enveloppe: z.object({ capex: z.number().nullable(), opex: z.number().nullable(), revex: z.number().nullable(), total: z.number().nullable() }),
    partCapex: z.number().nullable(), partOpex: z.number().nullable(), partTotal: z.number().nullable(), ecartCapex: z.number().nullable(), ecartOpex: z.number().nullable(),
    depasseCapex: z.boolean(), depasseOpex: z.boolean(), chargeJh: z.number().nullable(), coutJourSquad: z.number(),
    capexParTrimestre: z.array(MontantTrimestreSortie), opexParTrimestre: z.array(MontantTrimestreSortie), revexParTrimestre: z.array(MontantNullableTrimestreSortie),
  }),
  portefeuilles: z.array(z.object({
    portefeuille: z.string(), capex: z.number(), opex: z.number(), enveloppeCapex: z.number().nullable(), enveloppeOpex: z.number().nullable(), ecartCapex: z.number().nullable(), ecartOpex: z.number().nullable(),
    depasseCapex: z.boolean(), depasseOpex: z.boolean(), partCapex: z.number().nullable(), partOpex: z.number().nullable(), runAnnuel: z.number(), chargeJh: z.number().nullable(),
    squads: z.object({ nombre: z.number().int(), dev: z.number() }).nullable(),
    capexParTrimestre: z.array(MontantTrimestreSortie), opexParTrimestre: z.array(MontantTrimestreSortie),
    initiatives: z.array(SortieLigneBudgetInitiative), nonChiffrees: z.number().int(),
  })),
}) satisfies z.ZodType<BudgetRoadmapVue>

// Budget et capacité sur le brouillon de roadmap (UX-E03-F05) : le calcul du brouillon (mêmes formes que F03 et F04) et ses écarts avec la roadmap en vigueur.
const SortieEcartLigneBudget = z.object({ montant: z.number(), depassement: z.number().nullable() })
export const SortieBudgetBrouillon = z.object({
  nom: z.string(),
  budget: z.object({
    brouillon: SortieBudgetRoadmap,
    ecarts: z.object({
      global: z.object({ capex: SortieEcartLigneBudget, opex: SortieEcartLigneBudget, total: z.number() }),
      portefeuilles: z.array(z.object({ portefeuille: z.string(), capex: SortieEcartLigneBudget, opex: SortieEcartLigneBudget })),
      modifie: z.boolean(),
    }),
  }),
  capacite: z.object({
    brouillon: SortieVueCapacitaire,
    ecarts: z.object({
      portefeuilles: z.array(z.object({
        portefeuille: z.string(), trimestresAuDessus: z.number().int(), suiteAuDessus: z.number().int(), besoinSoutenu: z.number(), pic: z.number(),
        verdictVigueur: VerdictVueCapacitaireSortie, verdictBrouillon: VerdictVueCapacitaireSortie, verdictChange: z.boolean(),
      })),
      modifie: z.boolean(),
    }),
  }).nullable(),
}).nullable()

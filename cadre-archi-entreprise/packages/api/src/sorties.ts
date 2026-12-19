import type { ApercuDepreciationEnjeu, ArbreEnjeuxApi, CarteCapacites, NoeudOrphelin as NoeudOrphelinCarte, MatriceTime, Fiche, Flash, GroupeDecisionsEnAttente, LigneListe, LigneEnjeuServi, MatriceGaps, ResumeObjet, ResumeReference, Version, ValidationVue, MatriceAdherences } from '@cadre/application'
import { SortieNoms, LIENS_ENJEU_SERVI, ChoixEquipeVue, EquipeLue, LectureRoadmap, SENS_DEPENDANCE, SortieEquipes as SortieEquipesApplication } from '@cadre/application'
import { ApercuChargement, PersonneDesignee, CODES_ETAPE_PARCOURS, MeteoCode, RaisonMeteo, Confiance, TailleMacro, Priorite, StatutInitiative, DecisionId, InstanceId, TypeInstance, AppId, CapId, ClassementTime, COUVERTURES_CAPACITE, Criticite, NiveauFinDeSupport, DateIso, EnjId, GapId, IniId, NoteModification, ChangementChamp, Lien, NiveauCapacite, Objet, ObjetId, QUESTIONS_QUALIFICATION, StatutCapacite, TYPES_LIEN, TypeObjet, CodeParametre, LotIniId, Portefeuille, StatutLot, LienLot, ALERTES_LOT, ETATS_EXECUTION, NIVEAUX_ALERTE, Trimestre, ValidationInitiative, MATURITES_CHIFFRAGE, TypeRevue, ALERTES_VALIDATION, ALERTES_DEPENDANCE, ETATS_DEPENDANCE, NATURES_DEPENDANCE, CRITICITES_DEPENDANCE, SIGNAUX_ADHERENCE, QUALIFICATIONS_ADHERENCE, ETATS_ADHERENCE, PieceJointe, CodeCalcul, ModeMesure, NiveauEnjeu, UniteResultat, FlashProfil, PerimetreDeUtilisateur } from '@cadre/domaine'
import { z } from 'zod'
import { SortieRevues } from './routes-revues-sorties.ts'

/**
 * Schémas de sortie des requêtes. Une partie est liée au type du use case par `satisfies z.ZodType<…>` : si le type
 * change, la compilation échoue ici. Les autres (dont `sorties-budget.ts` et les schémas en ligne de `routes.ts`) ne le
 * sont pas encore : un écart s'y voit à l'exécution (`sortie_invalide`, 500), pas à la compilation. À généraliser.
 */
const Resume = z.object({ id: ObjetId, type: TypeObjet, titre: z.string(), statut: z.string() }) satisfies z.ZodType<ResumeObjet>

const ResumeModifiable = Resume.extend({ statutsAtteignables: z.array(z.string()) })

/** Résumé d'objet ; un enjeu porte son code calculé (S1, O1.1). */
const ResumeAvecCode = Resume.extend({ code: z.string().optional(), /** Trouvé par un synonyme du client : `V360 → CRM` (UX-E33-F03). */ via: z.string().optional() })

export const SortieResumes = z.array(ResumeAvecCode)

/** Suggestion d'un champ de recherche d'objet lié : `date` et `instance` pour une revue seulement. */
export const SortieReferences = z.array(
  ResumeAvecCode.extend({ date: DateIso.optional(), instance: z.string().optional(), chemin: z.string().optional() }),
) satisfies z.ZodType<readonly ResumeReference[]>

const ResumeCapacite = z.object({ id: CapId, titre: z.string(), niveau: NiveauCapacite, statut: StatutCapacite })

/** Fin de support d'une application (liste et fiche) : calculée par le serveur à la date du jour, depuis la version de technologie. */
const SortieFinSupport = z.object({ le: DateIso.nullable(), atteinte: z.boolean(), niveau: NiveauFinDeSupport.nullable(), niveauLibelle: z.string().nullable(), delaiLibelle: z.string().nullable(), technologie: z.object({ id: z.string(), titre: z.string() }).nullable() })

export const SortieFiche = z.object({
  objet: Objet,
  sortants: z.array(z.object({ lien: Lien, cible: ResumeModifiable.nullable(), criticite: Criticite.optional(), time: ClassementTime.nullable().optional() })),
  entrants: z.array(z.object({ source: ResumeModifiable, lien: Lien })),
  modifiable: z.array(z.string()),
  statutsAtteignables: z.array(z.string()),
  liensGerables: z.array(z.object({ lien: z.enum(TYPES_LIEN), cibles: z.array(TypeObjet) })),
  hierarchie: z.object({ ancetres: z.array(ResumeCapacite), enfants: z.array(ResumeCapacite), orpheline: z.boolean() }).nullable(),
  empreinte: z.string(),
  noms: SortieNoms,
  calendrier: z.object({ debut: Trimestre.nullable(), duree: z.number().int(), fin: Trimestre.nullable(), provisoire: z.boolean(), lotsFinissentLe: Trimestre.nullable() }).nullable(),
  calcules: z.object({ chargeInterneJh: z.number().optional(), chargeTransverseJh: z.number().optional(), coutDemande: z.number().optional(), taille: TailleMacro.optional(), accompagnementPct: z.number().optional() }).nullable(),
  maturiteChiffrage: z.enum(MATURITES_CHIFFRAGE).nullable(),
  qualificationDeduite: z.object({ sponsor: z.string().optional(), nature: z.string().optional() }).nullable(),
  finDeSupport: SortieFinSupport.nullable(),
  etats: z.record(z.string(), z.unknown()).nullable(),
  alertesLiens: z.array(z.object({ lien: z.string(), cible: z.string(), titre: z.string(), code: z.string().nullable(), depreciele: DateIso, motif: z.string() })),
  notations: z.array(z.object({ application: z.string(), titre: z.string(), niveau: z.string() })).nullable(),
  gestesEnjeu: z.object({ deprecier: z.boolean(), retablir: z.boolean(), supprimer: z.boolean() }).nullable(),
  depreciation: z.object({ le: DateIso, par: z.string(), motif: z.string() }).nullable(),
}) satisfies z.ZodType<Fiche>

/** Signal d'une ligne de liste (UX-E33) : présent seulement quand la liste est demandée avec `signal`. */
const SignalLigne = z.discriminatedUnion('code', [
  z.object({ code: z.literal('en_retard'), motif: z.enum(['echeance_depassee', 'lot_en_retard']), depuis: Trimestre, lot: LotIniId.optional() }),
  z.object({ code: z.literal('hors_support') }),
  z.object({ code: z.literal('porte_bloquee'), motif: z.enum(['ajournee', 'decision_bloquante', 'avis_manquant']), decision: z.string().optional() }),
  z.object({ code: z.literal('sans_initiative_active') }),
])

export const SortieListe = z.array(ResumeModifiable.extend({ modifiable: z.array(z.string()) }).extend({ extrait: z.record(z.string(), z.union([z.string(), z.number(), z.null()])), tags: z.array(z.string()), designees: z.record(z.string(), z.string()), signaux: z.array(SignalLigne).optional(), finSupport: SortieFinSupport.optional(), libelles: z.record(z.string(), z.string()).optional() })) satisfies z.ZodType<readonly LigneListe[]>

export const SortieFlash = z.object({
  indicateurs: z.object({
    initiativesEnInstruction: z.number(),
    decisionsAArbitrer: z.object({ total: z.number(), plusDe30Jours: z.number() }),
    revuesEcartsEchues: z.number(),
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
      sansInitiative: z.boolean(),
      cellules: z.record(z.string(), z.enum(['reduit', 'contribue'])),
    })),
  })),
  initiatives: z.array(z.object({ id: IniId, titre: z.string(), statut: z.string(), portefeuille: z.string().nullable(), priorite: Priorite })),
  portefeuilles: z.array(z.string()),
  statuts: z.array(StatutInitiative),
  totalInitiatives: z.number().int(),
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
const PointTime = z.object({ id: AppId, titre: z.string(), adequationFonctionnelle: note, santeTechnique: note, ecart: z.boolean(), etat: z.enum(['a_qualifier', 'en_cours', 'qualifiee']) })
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
export const SortieHistoriqueObjet = z.object({
  entrees: z.array(z.object({
    instant: z.string(), auteur: z.string(), horsApplication: z.boolean(), note: NoteModification.nullable(), changements: z.array(ChangementChamp), corpsModifie: z.boolean(),
  })),
  noms: SortieNoms,
})

export const SortieVersions = z.array(z.object({ id: ObjetId, ref: z.string(), date: z.string(), auteur: z.string(), horsApplication: z.boolean(), note: NoteModification.nullable() })) satisfies z.ZodType<readonly Version[]>

export const SortiePortefeuilles = z.object({
  origines: z.array(CodeParametre),
  /** `instanceLien` : l'instance du portefeuille résolue en objet (ID et libellé) quand le texte du fichier est un ID connu (L4-E07). */
  portefeuilles: z.array(Portefeuille.pick({ code: true, libelle: true, proprietaire: true, instance: true, plafondP1: true, tjmInterne: true, tjmExterne: true }).extend({ instanceLien: z.object({ id: InstanceId, titre: z.string() }).nullable() })),
  unitePlanification: z.literal('trimestre'),
  horizonMois: z.number().int(),
  erreur: z.string().nullable(),
  source: z.enum(['fichier', 'defaut']),
})

export const SortieAgenda = z.array(z.object({
  typeInstance: TypeInstance,
  portefeuille: CodeParametre.nullable(),
  seances: z.array(z.object({ id: InstanceId, titre: z.string(), date: DateIso, statut: z.string(), dureeMin: z.number().int(), decisions: z.number().int(), pleine: z.boolean() })),
  prochaine: InstanceId.nullable(),
}))

export const SortieEcheancesInstances = z.object({
  aujourdhui: DateIso,
  jusquau: DateIso,
  horizonJours: z.number().int(),
  seances: z.array(z.object({
    id: InstanceId, titre: z.string(), date: DateIso, statut: z.string(), dureeMin: z.number().int(), typeInstance: TypeInstance, portefeuille: CodeParametre.nullable(),
    decisions: z.array(z.object({ id: DecisionId, titre: z.string(), statut: z.string() })), pleine: z.boolean(),
  })),
})

export const SortieLots = z.array(z.object({ id: LotIniId, parent: IniId, titre: z.string(), statut: StatutLot }))

const PeriodeSortie = z.object({ debut: Trimestre, fin: Trimestre })
export const SortieLotsInitiative = z.object({
  initiative: IniId,
  etape: z.string(),
  modifiable: z.boolean(),
  demarrage: z.string().nullable(), dureeTrimestres: z.number().int().nullable(), minimum: z.number().int(), reste: z.number().int(),
  lots: z.array(z.object({
    id: LotIniId, titre: z.string(), statut: StatutLot, livrables: z.string().nullable(), dureeTrimestres: z.number().nullable(), liens: z.array(LienLot), demarrage: Trimestre.nullable(), equipe: z.string().nullable(), equipePropre: EquipeLue.nullable(), equipeEffective: EquipeLue.nullable(), taille: TailleMacro.nullable(), chargeJh: z.number().nullable(), budget: z.number().nullable(), confiance: Confiance.nullable(),
    statutsAtteignables: z.array(StatutLot), supprimable: z.boolean(), alertes: z.array(z.enum(ALERTES_LOT)), suiteDe: LotIniId.nullable(), periode: PeriodeSortie.nullable(),
    alertesDependances: z.array(z.object({ code: z.enum(ALERTES_DEPENDANCE), niveau: z.enum(NIVEAUX_ALERTE), cible: z.string() })),
  })),
  consolidation: z.object({
    lots: z.array(z.object({ id: z.string().nullable(), statut: StatutLot, implicite: z.boolean(), periode: PeriodeSortie.nullable(), alerte: z.enum(NIVEAUX_ALERTE).nullable() })),
    implicite: z.boolean(),
    periode: PeriodeSortie.nullable(),
    avancement: z.object({ livres: z.number().int(), total: z.number().int() }),
    etat: z.enum(ETATS_EXECUTION),
    alerte: z.enum(NIVEAUX_ALERTE).nullable(),
  }),
  /** Équipe affectée à l'initiative et équipes proposées à la saisie (référentiel des équipes). */
  equipeInitiative: EquipeLue.nullable(),
  choixEquipes: z.array(ChoixEquipeVue),
  estimationJours: z.boolean(),
})

/** Référentiel des équipes : le schéma zod est celui de l'application, une seule source. */
export const SortieEquipes = SortieEquipesApplication

// --- Roadmap en lecture seule (UX-E12-F03) : le schéma zod est celui de l'application, une seule source ---------------------------
export const SortieVueRoadmap = LectureRoadmap

// --- Aperçu de la charge des équipes d'un projet en cours de saisie (UX-E40, W2) ---------------------------------------------------
export const SortieApercuChargeEquipes = z.object({
  joursProductifsTrimestre: z.number(),
  surcharge: z.boolean(),
  equipes: z.array(z.object({
    equipe: z.string(), libelle: z.string(), personnes: z.number(), surcharge: z.boolean(),
    trimestres: z.array(z.object({ trimestre: Trimestre, joursProjet: z.number(), joursAutres: z.number(), capaciteJours: z.number(), taux: z.number().nullable(), niveau: z.enum(['normal', 'orange', 'rouge']).nullable() })),
  })),
  build: z.object({ montant: z.number().nullable(), origine: z.enum(['lots', 'saisi']), lotsSansBudget: z.number() }),
  coherence: z.array(z.object({ code: z.enum(['lot_sans_budget', 'charge_sans_equipe', 'lot_hors_calendrier']), lots: z.array(z.string()), geste: z.enum(['caler_lots', 'affecter_equipe', 'revoir_chiffrage']), nombre: z.number() })),
})

// --- Aperçu de l'assistant de création (UX-E40, W2) : lecture seule -----------------------------------------------------------------
export const SortieApercuCreation = z.object({
  etapes: z.array(z.object({ code: z.enum(['quoi', 'que_fait_on', 'pourquoi', 'combien', 'recapitulatif']), complete: z.boolean(), manque: z.array(z.string()) })),
  qualification: z.object({ repondues: z.number(), total: z.number(), manquantes: z.array(z.object({ question: z.string(), origine: z.string() })) }),
  voisines: z.array(z.object({ id: z.string(), titre: z.string(), statut: z.string(), proximite: z.enum(['tres', 'peu']) })),
  applications: z.array(z.object({ id: z.string(), titre: z.string() })),
  placement: z.object({ niveau: z.number().nullable(), cout: z.number().nullable(), quadrant: z.enum(['quick_wins', 'projets_majeurs', 'petits_gains', 'a_questionner']).nullable(), points: z.array(z.object({ cout: z.number(), valeur: z.number() })) }),
  trimestresProposes: z.array(Trimestre),
  dureeMax: z.number(),
  directions: z.array(z.object({ code: z.string(), libelle: z.string() })),
  titreReprise: z.object({ id: z.string(), titre: z.string() }).nullable(),
  etapeReprise: z.enum(['quoi', 'que_fait_on', 'pourquoi', 'combien', 'recapitulatif']).nullable(),
})

/** Export pptx de la roadmap : le fichier part dans la réponse (base64), rien n'est stocké. */
export const SortieExportReferentiel = z.object({
  nom: z.string(), type: z.string(), contenuBase64: z.string(), taille: z.number().int(), genereLe: z.string(), totalObjets: z.number().int(), fichiers: z.number().int(), ignores: z.number().int(),
})
/** Chargement d'un jeu de données (UX-E19) : aperçu = `ApercuChargement` du domaine ; la sauvegarde éventuelle est rendue comme l'export. */
export const SortieApercuJeuDonnees = ApercuChargement
export const SortieChargementJeu = z.object({ charges: z.number().int(), supprimes: z.number().int(), sauvegarde: SortieExportReferentiel.optional() })
export const SortieExportRoadmap = z.object({ nom: z.string(), type: z.string(), contenuBase64: z.string() })

// --- Validation (L4-E10) --------------------------------------------------------------------------------------------------
export const SortieValidation = z.object({
  initiative: IniId,
  validation: ValidationInitiative,
  modifiable: z.boolean(),
  complexite: z.object({ valeur: z.string().nullable(), proposee: z.string().nullable(), validePar: z.string().nullable(), choix: z.array(z.string()) }),
  parcours: z.array(z.object({ code: z.enum(['idee', 'porte_a', 'avant_projet', 'porte_b', 'construction', 'livree']), etat: z.enum(['fait', 'courant', 'a_venir']) })),
  alertes: z.array(z.object({ code: z.enum([...ALERTES_VALIDATION, ...ALERTES_DEPENDANCE]), niveau: z.enum(['rouge', 'orange']), cible: z.string().optional() })),
  gouvernance: z.object({
    etape: z.enum(CODES_ETAPE_PARCOURS).nullable(),
    prochaine: z.object({ porte: TypeRevue, date: DateIso, jours: z.number().int(), pourcent: z.number().int() }).nullable(),
    meteo: MeteoCode,
    raison: RaisonMeteo,
  }),
  noms: SortieNoms,
  valeurDeclaree: z.object({ valeur: z.number().nullable(), comptees: z.number().int(), total: z.number().int(), decrite: z.boolean() }),
  // Revues d'engagement (UX-E21) : cartes de l'onglet Gouvernance, lots couverts, maturité, phrase de situation, prochaine action de la frise.
  revues: SortieRevues.shape.revues,
  lotsCouverts: SortieRevues.shape.lotsCouverts,
  maturite: SortieRevues.shape.maturite,
  situation: SortieRevues.shape.situation,
  prochaineAction: SortieRevues.shape.prochaineAction,
  decisionsLiees: z.array(z.object({ id: z.string(), titre: z.string(), statut: z.string(), typeDecision: z.string().nullable(), date: z.string().nullable(), seance: z.string().nullable() })),
}) satisfies z.ZodType<ValidationVue>

// --- Dépendances (L4-E02) ----------------------------------------------------------------------------------------------------
const DependanceVue = z.object({
  id: z.string(), source: z.string(), sourceInitiative: IniId, sourceGenre: z.enum(['lot', 'implicite', 'initiative']), sourceTitre: z.string().nullable(),
  cible: z.string(), cibleType: z.enum(['noeud', 'decision', 'inconnue']), cibleResolue: z.string().nullable(), cibleInitiative: IniId.nullable(), cibleTitre: z.string().nullable(),
  nature: z.enum(NATURES_DEPENDANCE), criticite: z.enum(CRITICITES_DEPENDANCE), justification: z.string().nullable(), livrableAttendu: z.string().nullable(), aConfirmer: z.boolean(),
  etat: z.enum(ETATS_DEPENDANCE),
  alerte: z.object({ code: z.enum(ALERTES_DEPENDANCE), niveau: z.enum(NIVEAUX_ALERTE) }).nullable(),
  cycle: z.array(z.string()).nullable(), entrePortefeuilles: z.boolean(),
  ecartTrimestres: z.number().int().nullable(), ecartJours: z.number().int().nullable(), dateTenable: Trimestre.nullable(),
  periodeSource: PeriodeSortie.nullable(), periodeCible: PeriodeSortie.nullable(), sourcePortefeuille: z.string().nullable(), sourceOrigine: z.string().nullable(),
})

export const SortieDependancesInitiative = z.object({
  initiative: IniId,
  modifiable: z.boolean(),
  noeuds: z.array(z.object({
    noeud: z.string(), genre: z.enum(['lot', 'implicite', 'initiative']), titre: z.string(), statut: StatutLot, dependDe: z.array(DependanceVue), requisPar: z.array(DependanceVue),
  })),
  periodesEstimees: z.record(z.string(), PeriodeSortie),
})

export const SortieDependancesNonTenues = z.object({ dependances: z.array(DependanceVue), rouges: z.number().int(), oranges: z.number().int() })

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
  proposition: z.object({
    qualification: z.enum(QUALIFICATIONS_ADHERENCE), justification: z.string(),
    /** Dépendance suggérée : `sens` relatif à (`a`, `b`) de la demande, à renvoyer tel quel à `qualifierAdherence` ; `source` et `cible` posés par le code. */
    dependance: z.object({ sens: z.enum(SENS_DEPENDANCE), source: IniId, cible: IniId, nature: z.enum(NATURES_DEPENDANCE), criticite: z.enum(CRITICITES_DEPENDANCE) }).nullable(),
  }).nullable(),
  raison: z.enum(['assistant_inactif', 'indisponible', 'aucune_autre']).nullable(),
})

export const SortieNoteArbitrage = z.object({ version: z.number().int(), piece: PieceJointe })

export const SortieMatriceAdherences = z.object({
  seuil: z.number().int(), assistantActif: z.boolean(), total: z.number().int(), filtreObligatoire: z.boolean(), limite: z.number().int(), portefeuilles: z.array(z.string()), origines: z.array(z.string()),
  initiatives: z.array(z.object({
    id: IniId, titre: z.string(), statut: z.string(), portefeuille: z.string().nullable(), origine: z.string().nullable(), priorite: Priorite, periode: PeriodeSortie.nullable(), scoreCumule: z.number().int(),
    lots: z.array(z.object({ id: z.string(), titre: z.string(), statut: StatutLot })),
  })),
  adherences: z.array(AdherenceVue.extend({
    conflitOuvert: z.boolean(), statutDecision: z.string().nullable(), eleve: z.boolean(),
    parLots: z.array(z.object({ a: z.string(), b: z.string(), score: z.number().int(), signaux: z.array(SignalSortie), eleve: z.boolean() })),
  })),
  dependances: z.array(z.object({
    source: z.string(), sourceInitiative: IniId, cible: z.string(), cibleResolue: z.string().nullable(), cibleInitiative: IniId, criticite: z.enum(CRITICITES_DEPENDANCE), nature: z.enum(NATURES_DEPENDANCE),
    etat: z.enum(ETATS_DEPENDANCE), nonTenue: z.boolean(), conflitPriorite: z.boolean(),
    justification: z.string().nullable(), livrableAttendu: z.string().nullable(), aConfirmer: z.boolean(),
  })),
  conflitsPriorite: z.array(z.object({ source: IniId, cible: IniId, prioriteSource: Priorite, prioriteCible: Priorite })),
  arbitragesOuverts: z.array(z.object({ decision: z.string(), initiatives: z.array(IniId) })),
  bandeau: z.object({
    nonQualifiees: z.number().int(), dependancesNonTenues: z.number().int(), conflitsOuverts: z.number().int(),
    plusAdherentes: z.array(z.object({ id: IniId, titre: z.string(), score: z.number().int() })),
  }),
}) satisfies z.ZodType<MatriceAdherences>

/** UX-E42 : données de l'état déprécié : quand, par qui, pourquoi ; `cascade` : enjeu dont la dépréciation l'a emporté ; `avant` (enjeu) : statut rendu par « Rétablir ». */
const SortieDepreciation = z.object({ le: DateIso, par: z.string(), motif: z.string(), cascade: z.string().nullable(), avant: z.enum(['propose', 'valide']).optional() })
const ResultatCleApi = z.object({
  id: z.string(), code: z.string(), libelle: z.string(), mode: ModeMesure, unite: UniteResultat,
  depart: z.number().nullable(), actuel: z.number().nullable(), cible: z.number().nullable(), echeance: DateIso.nullable(),
  calcul: CodeCalcul.nullable(), progression: z.number().int().min(0).max(100).nullable(), misAJourLe: DateIso.nullable(),
  statut: z.enum(['actif', 'deprecie']), depreciation: SortieDepreciation.nullable(), alertes: z.array(z.enum(['cible_egale_depart', 'valeur_negative'])),
})
const AlerteEnjeu = z.enum(['non_rattache', 'sans_resultat_cle', 'resultat_sans_valeur', 'sans_gap'])
const EnjeuOperationnel = z.object({
  id: EnjId, titre: z.string(), porteur: PersonneDesignee.nullable(), horizon: z.number().int().nullable(), statut: z.string(), nbGaps: z.number().int(),
  resultatsCles: z.array(ResultatCleApi), resultatsClesDeprecies: z.array(ResultatCleApi), alertes: z.array(AlerteEnjeu),
})
/** Arbre des enjeux en OKR (LLD enjeux-okr § 2.6) : codes d'affichage, progression et valeurs calculées par le serveur. */
export const SortieArbreEnjeux = z.object({
  maxStrategiques: z.number().int(),
  strategiques: z.array(z.object({
    code: z.string(), id: EnjId, titre: z.string(), porteur: PersonneDesignee.nullable(), horizon: z.number().int().nullable(), statut: z.string(),
    operationnels: z.array(EnjeuOperationnel.extend({ code: z.string() })),
  })),
  nonRattaches: z.array(EnjeuOperationnel),
  deprecies: z.array(z.object({ id: z.string(), titre: z.string(), niveau: NiveauEnjeu, strategique: z.string().nullable(), depreciation: SortieDepreciation })),
  plafondAtteint: z.boolean(),
  noms: SortieNoms,
}) satisfies z.ZodType<ArbreEnjeuxApi>

/** UX-E42 : aperçu servi à la fenêtre « Déprécier » / « Supprimer » d'un enjeu. */
const ResumeEnjeuApercu = z.object({ id: z.string(), titre: z.string(), code: z.string().nullable() })
export const SortieApercuDepreciationEnjeu = z.object({
  id: z.string(), niveau: NiveauEnjeu, deprecie: z.boolean(),
  operationnels: z.array(ResumeEnjeuApercu), strategiquesCibles: z.array(ResumeEnjeuApercu),
  liesActifs: z.array(z.object({ id: z.string(), type: z.string(), titre: z.string(), lien: z.string() })),
  supprimable: z.boolean(), bloquants: z.array(z.object({ type: z.string(), id: z.string() })),
}) satisfies z.ZodType<ApercuDepreciationEnjeu>

// Enjeux servis, tags du parc, transformation de tags et export de la liste (LLD initiative-enjeu-tags).
/** Enjeux servis d'une initiative : `code` (S1, O1.2) nul pour un enjeu hors de l'arbre (abandonné, non rattaché). */
export const SortieEnjeuxServis = z.object({
  lignes: z.array(z.object({ id: EnjId, code: z.string().nullable(), titre: z.string(), niveau: z.string(), statut: z.string(), lien: z.enum(LIENS_ENJEU_SERVI) })),
}) satisfies z.ZodType<{ lignes: readonly LigneEnjeuServi[] }>
export const SortieParcTags = z.object({
  familles: z.array(z.object({ famille: z.string(), nombre: z.number().int(), valeurs: z.array(z.object({ valeur: z.string(), nombre: z.number().int() })) })),
})
export const SortieTransformerTags = z.object({ modifies: z.number().int() })
export const SortieExportListe = z.object({ nom: z.string(), type: z.string(), contenuBase64: z.string(), taille: z.number().int(), lignes: z.number().int() })

// Flash par profil (LLD flash-profil) : la forme est celle du schéma du domaine.
export const SortieFlashProfil = FlashProfil

// Périmètres déclarés du Flash (LLD flash-profil 2.3) : `erreur` est un code neutre quand le fichier est invalide (jamais son contenu).
export const SortiePerimetres = z.object({ utilisateurs: z.array(PerimetreDeUtilisateur), erreur: z.string().nullable().optional() })

/** Directions proposées au champ sponsor (UX-E40, RG-PB-08) ; `erreur` : code neutre quand le fichier est invalide. */
export const SortieDirections = z.object({ directions: z.array(z.object({ code: z.string(), libelle: z.string(), active: z.boolean() })), erreur: z.string().nullable().optional() })

/** Borne de durée d'un lot et d'une initiative (UX-E40, RG-LOT-04) ; `erreur` : code neutre quand le fichier est invalide. */
export const SortiePlanning = z.object({
  dureeMaxTrimestres: z.number().int(),
  seuilDepassementKeur: z.number().nullable(),
  seuilDepassementPct: z.number().nullable(),
  seuilsEffectifs: z.object({ keur: z.number().nullable(), pct: z.number().nullable() }),
  erreur: z.string().nullable().optional(),
})

/** Dernière visite du Flash notée (LLD flash-profil 2.5) : le jour noté. */
export { SortieNoterVisite } from '@cadre/domaine'

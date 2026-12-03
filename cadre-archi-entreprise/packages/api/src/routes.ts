import {
  composerUseCases,
  SENS_DEPENDANCE,
  FICHIER_TRANSCRIPTION_MAX,
  FORMATS_DOSSIER,
  MAX_CARACTERES,
  MAX_DOCUMENTS,
  NATURES_DOCUMENT,
} from '@cadre/application'
import {
  ActionRevue, DecisionId, AppId, CapId, NiveauCapacite, Commentaire, DateIso, EnjId, FamilleRegle, ForceRegle, GapId, GraviteNc, HebergementApplication, OrganeInstance, IniId,
  IssueDecision, Lien, NatureApplication, NcId, NiveauRegle, OrigineEnjeu, PrioriteGap, RequisAvant, InstanceId, SourceNc, StatutApplication, StatutRegle,
  ClassementTime, Criticite, VerificationRegle, Objet, ObjetId, PieceJointe, QUESTIONS_QUALIFICATION,
  RegId, StatutInitiative, CategorieInitiative, TypeObjet, ClassementInitiative, Echeance, Valeur, SourceReponse,
  ComparablesProposes, ContenuSchema, Disposition, Jurisprudence, FournisseurTranscription, Transcription, PropositionsRevue, TacheProposee, NiveauSchema, SourceSchema, LotImport, ObjetPrepare, ResumeLot, TYPES_IMPORTABLES, PreferencesNotifications, ReglagesNotifications,
  ok, VueSante, VueLicence,
  TYPES_LIEN,
  Priorite, Wsjf, Demarrage, DemarrageSaisi, CodeParametre, ClicheId, MATURITES_CHIFFRAGE, NATURES_DEPENDANCE, CRITICITES_DEPENDANCE, CmpId, SelectionPortefeuille, DateSouhaitee, LienLot, LotIniId, StatutLot, ScnId, StatutScenario, Trimestre, ALERTES_RATTACHEMENT, ALERTES_DECISION, EXTENSIONS, NatureEcart, TypeDecision, TypeInstance, CodePorte, IssuePorte, AvisArchitecture, StatutAttendu, QualificationAdherence, SquadScenario, TailleMacro, ChargeJh, DevParTrimestre, Confiance, AccompagnementPct,
} from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { corpsErreur, statutHttp } from './erreurs.ts'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'
import { enregistrerRoutesChat } from './chat.ts'
import { limiteStricte } from './limite.ts'
import { SortieBudgetInitiative, SortieVueCapacitaire, SortieCapacitaireRoadmap, SortieCapacitaireSquads, SortieVueTransverse, SortieExportCapacite, SortieAnalyseImport, SortieApplicationImport, SortieVueLissage, SortiePlacementLisse, SortieDecisionLissage, SortieParametresCapacite, SortieCapaciteScenario, SortieComparaisonCapacite, SortieCliche, SortieCliches, SortieComparaison, SortieRoadmap, SortieCompositions, SortieComposition, SortieBrouillonRoadmap, SortieImpactBrouillon, SortieVueBrouillon, SortiePlanValidation, SortieValidationBrouillon, SortieScenarios, SortieVueScenario, SortieVuePlanification, SortieVueRoadmap, SortieExportRoadmap, SortieExportReferentiel, SortieAgenda, SortiePortefeuilles, SortieLots, SortieLotsInitiative, SortieDependancesInitiative, SortieDependancesNonTenues, SortieResultatDependance, SortieAdherences, SortieParametrageAdherences, SortieQualificationAdherence, SortiePropositionAdherence, SortieNoteArbitrage, SortieMatriceAdherences, SortieVuePriorisation, SortieResultatIaPriorisation, SortieValidation, SortieDecisionsEnAttente, SortieCarteCapacites, SortieReferences, SortieFiche, SortieFlash, SortieListe, SortieMatrice, SortieMatriceTime, SortieResumes, SortieVersions, SortieParametrageBudget, SortieBudgetRoadmap, SortieBudgetBrouillon } from './sorties.ts'
import { champsBudgetPortefeuille, ParametresBudget } from '@cadre/domaine'

/** Plafond du corps d'un appel IA : 200 000 caractères au plus, jusqu'à 4 octets chacun une fois échappés, plus l'enveloppe. */
export const CORPS_MAX_IA = MAX_CARACTERES * 4 + 64 * 1024

const sortieObjet = Objet
const sortieAbandon = z.object({ initiative: Objet, decision: Objet })
const sortieReactivation = z.object({ initiative: Objet })
const ZIP = 'application/zip'
const PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
const optionnel = <T extends z.ZodType>(s: T) => s.optional()

const Id = ObjetId

export type { DepsRoutes } from './routes-aide.ts'

export const enregistrerRoutes = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  enregistrerRoutesChat(serveur, deps)
  const tailleMax = deps.tailleMaxDocument ?? 20 * 1024 * 1024
  const strict = z.strictObject

  // Administration et historique
  commande(serveur, deps, 'reindexer', strict({}), z.object({ objets: z.number() }), (c) => c.reindexer())
  // Page de santé (L5-E02) : lecture seule, réservée à l'administrateur (l'architecte, contrôlé dans le use case) ; fenêtre en minutes validée par le use case
  lecture(serveur, deps, '/observabilite/sante', z.object({ fenetre: optionnel(z.coerce.number().int()) }), VueSante, (c, e) => c.lireSante({ fenetre: e.fenetre }))
  // Comptage des contributeurs pour la licence (L6-E01) : lecture seule, aucune entrée, réservé à l'administrateur (contrôlé dans le use case) ; sortie validée : agrégats seulement, aucun identifiant de personne
  lecture(serveur, deps, '/licence', z.object({}), VueLicence, (c) => c.lireLicence())
  // Export complet du référentiel (L4-E06-F01, RG-TRV-02) : aucune entrée (aucun chemin ne vient du client), réservé à l'architecte, débit strict ; archive zip en base64 dans la réponse, rien n'est stocké
  commande(serveur, deps, 'exporterReferentiel', strict({}), SortieExportReferentiel, async (c) => {
    const r = await c.exporterReferentiel()
    return r.ok ? ok({ nom: r.valeur.nom, type: ZIP, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64'), taille: r.valeur.contenu.length, genereLe: r.valeur.manifeste.genereLe, totalObjets: r.valeur.manifeste.totalObjets, fichiers: r.valeur.manifeste.fichiers.length, ignores: r.valeur.manifeste.ignores }) : r
  }, { bodyLimit: 1024, config: limiteStricte(3, 60_000) })

  // Modification à la main : champs validés par la liste blanche du type et le schéma, dans le use case
  const cibleLien = z.strictObject({ type: z.enum(TYPES_LIEN), cible: Id })
  commande(serveur, deps, 'changerStatut', strict({ id: Id, vers: z.string().max(40), empreinte: optionnel(z.string().max(32)), motif: optionnel(z.string().max(4000)) }), sortieObjet, (c, e) => c.changerStatut({ id: e.id, vers: e.vers, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }), ...(e.motif === undefined ? {} : { motif: e.motif }) }))
  commande(serveur, deps, 'gererLien', z.union([
    strict({ id: Id, action: z.literal('ajouter'), lien: Lien, empreinte: optionnel(z.string().max(32)) }),
    strict({ id: Id, action: z.literal('retirer'), lien: cibleLien, empreinte: optionnel(z.string().max(32)) }),
  ]), sortieObjet, (c, e) => c.gererLien(e.action === 'ajouter' ? { id: e.id, action: 'ajouter', lien: e.lien, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) } : { id: e.id, action: 'retirer', lien: e.lien, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) }))
  commande(serveur, deps, 'modifierObjet', strict({ id: Id, champs: z.record(z.string().max(64), z.unknown()), empreinte: optionnel(z.string().max(32)) }), sortieObjet, (c, e) => c.modifierObjet({ id: e.id, champs: e.champs, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) }))

  // Portefeuilles, origines et lots (L4-E01)
  const nul = <T extends z.ZodType>(x: T) => x.nullable().optional()
  commande(serveur, deps, 'rattacherInitiative', strict({ id: IniId, portefeuille: nul(CodeParametre), origine: nul(CodeParametre), dateSouhaitee: nul(DateSouhaitee) }), sortieObjet, (c, e) => c.rattacherInitiative(e))
  commande(serveur, deps, 'ajouterLot', strict({ initiative: IniId, titre: z.string().max(200), livrables: nul(z.string().max(2000)), dureeTrimestres: nul(z.number().int().min(1).max(40)), liens: optionnel(z.array(LienLot).max(50)) }), sortieObjet, (c, e) => c.ajouterLot(e))
  commande(serveur, deps, 'modifierLot', strict({ lot: LotIniId, titre: optionnel(z.string().max(200)), livrables: nul(z.string().max(2000)), dureeTrimestres: nul(z.number().int().min(1).max(40)), liens: optionnel(z.array(LienLot).max(50)) }), sortieObjet, (c, e) => c.modifierLot(e))
  commande(serveur, deps, 'changerStatutLot', strict({ lot: LotIniId, vers: StatutLot }), sortieObjet, (c, e) => c.changerStatutLot(e))
  commande(serveur, deps, 'supprimerLot', strict({ lot: LotIniId }), sortieObjet, (c, e) => c.supprimerLot(e))
  commande(serveur, deps, 'creerPortefeuille', strict({ code: CodeParametre, libelle: z.string().max(120), proprietaire: nul(z.string().max(120)), instance: nul(z.string().max(40)), plafondP1: nul(z.number().int().min(0)) }), z.object({ code: CodeParametre, libelle: z.string(), proprietaire: z.string().nullable(), instance: z.string().nullable(), plafondP1: z.number().nullable() }), async (c, e) => {
    const r = await c.creerPortefeuille(e)
    return r.ok ? ok({ code: r.valeur.code, libelle: r.valeur.libelle, proprietaire: r.valeur.proprietaire, instance: r.valeur.instance, plafondP1: r.valeur.plafondP1 }) : r
  })
  lecture(serveur, deps, '/portefeuilles', z.object({}), SortiePortefeuilles, (c) => c.lirePortefeuilles())
  // Extension Budget (UX-E03-F01) : paramétrage de l'exercice fiscal, du coût du j·h, des enveloppes et des seuils ; extension exigée par les use cases
  lecture(serveur, deps, '/budget/parametrage', z.object({}), SortieParametrageBudget, (c) => c.lireParametrageBudget())
  commande(serveur, deps, 'definirParametrageBudget', strict({ budget: ParametresBudget, portefeuilles: optionnel(z.array(z.strictObject({ code: CodeParametre, ...champsBudgetPortefeuille })).max(100)) }), SortieParametrageBudget, (c, e) => c.definirParametrageBudget(e))
  lecture(serveur, deps, '/objets/:id/alertes', z.object({ id: IniId }), z.object({ alertes: z.array(z.enum(ALERTES_RATTACHEMENT)) }), (c, e) => c.alertesInitiative(e))
  lecture(serveur, deps, '/objets/:id/lots', z.object({ id: IniId }), SortieLotsInitiative, (c, e) => c.lireLotsInitiative(e))
  lecture(serveur, deps, '/lots', z.object({ initiative: optionnel(IniId), statut: optionnel(StatutLot) }), SortieLots, (c, e) => c.listerLots(e))

  // Extension Capacité (L5-E01) : chaque use case exige l'extension active ; les lectures de l'initiative et du lot n'exposent rien sans elle (filtre de sortie)
  const squad = SquadScenario
  const charge = { taille: nul(TailleMacro), chargeJh: nul(ChargeJh), confiance: nul(Confiance), devParTrimestre: nul(DevParTrimestre) }
  // Extension Budget (UX-E03) : le préfixe /budget est celui de l'extension (aucune trace quand elle est inactive)
  lecture(serveur, deps, '/budget/initiatives/:id', z.object({ id: IniId }), SortieBudgetInitiative, (c, e) => c.lireBudgetInitiative(e))
  lecture(serveur, deps, '/capacite/parametres',z.object({}), SortieParametresCapacite, (c) => c.lireParametresCapacite())
  commande(serveur, deps, 'definirChargeInitiative', strict({ id: IniId, ...charge, accompagnementPct: nul(AccompagnementPct) }), sortieObjet, (c, e) => c.definirChargeInitiative(e))
  commande(serveur, deps, 'definirChargeLot', strict({ lot: LotIniId, ...charge }), sortieObjet, (c, e) => c.definirChargeLot(e))
  commande(serveur, deps, 'ajouterSquadScenario', strict({ id: ScnId, squad }), sortieObjet, (c, e) => c.ajouterSquadScenario(e))
  commande(serveur, deps, 'retirerSquadScenario', strict({ id: ScnId, code: z.string().max(20) }), sortieObjet, (c, e) => c.retirerSquadScenario(e))
  // Bac à sable : les hypothèses (JSON) sont transitoires, validées par zod dans le use case, jamais écrites
  commande(serveur, deps, 'lireCapacite', strict({ scenario: ScnId, annee: optionnel(z.number().int().min(2000).max(2100)), hypotheses: optionnel(z.record(z.string(), z.unknown())) }), SortieCapaciteScenario, (c, e) => c.lireCapacite(e))
  lecture(serveur, deps, '/capacite/:scenario/lissage', z.object({ scenario: ScnId, squads: optionnel(z.coerce.number().int()), tolerance: optionnel(z.coerce.number().int()) }), SortieVueLissage, (c, e) => c.lireLissage(e))
  commande(serveur, deps, 'proposerPlacementLisse', strict({ scenario: ScnId, squads: optionnel(z.number().int()), tolerance: optionnel(z.number().int()) }), SortiePlacementLisse, (c, e) => c.proposerPlacementLisse(e))
  commande(serveur, deps, 'proposerDecisionLissage', strict({ scenario: ScnId }), SortieDecisionLissage, (c, e) => c.proposerDecisionLissage(e), { bodyLimit: 4096, config: limiteStricte(10, 60_000) })
  lecture(serveur, deps, '/capacite/:scenario/transverse', z.object({ scenario: ScnId, annee: optionnel(z.coerce.number().int()) }), SortieVueTransverse, (c, e) => c.lireTransverse(e))
  // Vues capacitaires de la planification (une ligne par squad) et de la roadmap (courbe par portefeuille) : lectures calculées du moteur, extension exigée
  lecture(serveur, deps, '/capacite/:scenario/squads', z.object({ scenario: ScnId, annee: optionnel(z.coerce.number().int()) }), SortieCapacitaireSquads, (c, e) => c.lireCapacitaireSquads(e))
  commande(serveur, deps, 'definirSurchargeTransverse', strict({ id: IniId, equipe: CodeParametre, pourcentage: nul(z.number()), jours: nul(z.number()), justification: optionnel(z.string().max(300)) }), sortieObjet, (c, e) => c.definirSurchargeTransverse(e))
  commande(serveur, deps, 'retirerSurchargeTransverse', strict({ id: IniId, equipe: CodeParametre }), sortieObjet, (c, e) => c.retirerSurchargeTransverse(e))
  // Export et import xlsx de la campagne budgétaire : fichier en base64 dans la réponse (rien n'est stocké) ; le dépôt est plafonné comme l'import par gabarits
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  const tailleEchange = deps.tailleMaxImport ?? 10 * 1024 * 1024
  commande(serveur, deps, 'exporterCapacite', strict({ portefeuille: CodeParametre, annee: optionnel(z.number().int()) }), SortieExportCapacite, async (c, e) => {
    const r = await c.exporterCapacite(e)
    return r.ok ? ok({ nom: r.valeur.nom, type: XLSX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64'), taille: r.valeur.contenu.length, feuilles: r.valeur.feuilles }) : r
  }, { bodyLimit: 1024, config: limiteStricte(10, 60_000) })
  commande(serveur, deps, 'previsualiserImportCapacite', strict({ nom: z.string().max(255), contenuBase64: z.string() }), SortieAnalyseImport,
    (c, e) => c.previsualiserImportCapacite({ nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')) }), { bodyLimit: Math.ceil(tailleEchange * 1.4) + 4096, config: limiteStricte(5, 60_000) })
  commande(serveur, deps, 'appliquerImportCapacite', strict({ nom: z.string().max(255), contenuBase64: z.string(), retenus: optionnel(z.array(z.string().max(200)).max(20000)) }), SortieApplicationImport,
    (c, e) => c.appliquerImportCapacite({ nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')), retenus: e.retenus }), { bodyLimit: Math.ceil(tailleEchange * 1.4) + 4096 + 20000 * 210, config: limiteStricte(5, 60_000) })
  lecture(serveur, deps, '/capacite/:scenario', z.object({ scenario: ScnId, annee: optionnel(z.coerce.number().int()) }), SortieCapaciteScenario, (c, e) => c.lireCapacite({ scenario: e.scenario, annee: e.annee }))

  // Dépendances (L4-E02) : déclarées par l'architecte ou le porteur ; les alertes sont calculées à la lecture, rien ne bloque (sauf l'auto-dépendance)
  const dependance = { source: z.union([LotIniId, IniId]), cible: z.union([LotIniId, IniId, DecisionId]) }
  commande(serveur, deps, 'declarerDependance', strict({
    ...dependance, nature: optionnel(z.enum(NATURES_DEPENDANCE)), criticite: optionnel(z.enum(CRITICITES_DEPENDANCE)), justification: nul(z.string().max(1000)), livrableAttendu: nul(z.string().max(500)), aConfirmer: optionnel(z.boolean()),
  }), SortieResultatDependance, (c, e) => c.declarerDependance(e))
  commande(serveur, deps, 'retirerDependance', strict(dependance), SortieResultatDependance, (c, e) => c.retirerDependance(e))
  commande(serveur, deps, 'proposerDerogationDependance', strict({ source: z.union([LotIniId, IniId]), dependance: nul(z.union([LotIniId, IniId, DecisionId])), motif: z.string().max(4000) }), sortieObjet, (c, e) => c.proposerDerogationDependance(e))
  lecture(serveur, deps, '/objets/:id/dependances', z.object({ id: IniId }), SortieDependancesInitiative, (c, e) => c.lireDependancesInitiative(e))
  lecture(serveur, deps, '/dependances/non-tenues', z.object({ portefeuille: optionnel(CodeParametre), origine: optionnel(CodeParametre) }), SortieDependancesNonTenues, (c, e) => c.lireDependancesNonTenues(e))

  // Validation (L4-E10) : portes A et B, attendus, avis d'architecture, complexité ; rien ne bloque, les alertes sont calculées à la lecture
  lecture(serveur, deps, '/objets/:id/validation', z.object({ id: IniId }), SortieValidation, (c, e) => c.lireValidation(e))
  commande(serveur, deps, 'planifierPorte', strict({ id: IniId, porte: CodePorte, prevue: nul(DateIso), instance: nul(TypeInstance) }), sortieObjet, (c, e) => c.planifierPorte(e))
  commande(serveur, deps, 'renseignerAttendu', strict({ id: IniId, porte: CodePorte, code: CodeParametre, statut: StatutAttendu, note: nul(z.string().max(500)) }), sortieObjet, (c, e) => c.renseignerAttendu(e))
  commande(serveur, deps, 'proposerComplexite', strict({ id: IniId }), z.object({ propose: CodeParametre.nullable(), justification: z.string().nullable(), mode: z.enum(['propose', 'indisponible']) }), (c, e) => c.proposerComplexite(e), { bodyLimit: 16 * 1024 })
  commande(serveur, deps, 'validerComplexite', strict({ id: IniId, complexite: CodeParametre }), sortieObjet, (c, e) => c.validerComplexite(e))
  commande(serveur, deps, 'proposerPorte', strict({ id: IniId, porte: CodePorte, issue: nul(IssuePorte), decideur: optionnel(z.string().max(200)) }), sortieObjet, (c, e) => c.proposerPorte(e))
  commande(serveur, deps, 'demanderAvisArchitecture', strict({ id: IniId, decideur: optionnel(z.string().max(200)) }), sortieObjet, (c, e) => c.demanderAvisArchitecture(e))
  commande(serveur, deps, 'preparerDossierPorte', strict({ initiative: IniId, porte: CodePorte }), z.object({ degrade: z.boolean(), version: z.number().int(), piece: PieceJointe }), (c, e) => c.preparerDossierPorte(e), { bodyLimit: 16 * 1024 })
  commande(serveur, deps, 'marquerInitiativeLivree', strict({ id: IniId }), sortieObjet, (c, e) => c.marquerInitiativeLivree(e))

  // Priorisation (L4-E05) : le rang n'a aucune route d'écriture (il ne change que par une décision acceptée)
  commande(serveur, deps, 'definirPriorite', strict({ id: IniId, priorite: Priorite }), sortieObjet, (c, e) => c.definirPriorite(e))
  commande(serveur, deps, 'noterWsjf', strict({ id: IniId, wsjf: Wsjf.nullable() }), sortieObjet, (c, e) => c.noterWsjf(e))
  // Démarrage décidé (UX-E03-F08) : une ou plusieurs initiatives ; chaque issue est rendue (modifiée, inchangée, refusée avec son motif)
  commande(serveur, deps, 'definirDemarrage', strict({ ids: z.array(IniId).min(1).max(500), demarrage: DemarrageSaisi.nullable() }), z.object({
    resultats: z.array(z.object({ id: IniId, issue: z.enum(['modifiee', 'inchangee', 'refusee']), code: z.enum(['role_insuffisant', 'objet_introuvable', 'initiative_demarree', 'ecriture']).nullable(), avant: Demarrage.nullable() })),
  }), (c, e) => c.definirDemarrage(e))
  const classement = { portefeuille: CodeParametre, ordre: z.array(IniId).min(1).max(500), declasses: optionnel(z.array(z.strictObject({ id: IniId, priorite: z.enum(['p2', 'p3']) })).max(500)) }
  commande(serveur, deps, 'enregistrerBrouillonPriorisation', strict(classement), sortieObjet, (c, e) => c.enregistrerBrouillonPriorisation(e))
  commande(serveur, deps, 'validerBrouillonPriorisation', strict({ id: DecisionId, motif: optionnel(z.string().max(4000)) }), sortieObjet, (c, e) => c.validerBrouillonPriorisation(e))
  commande(serveur, deps, 'proposerClassement', strict({ portefeuille: CodeParametre }), SortieResultatIaPriorisation, (c, e) => c.proposerClassement(e), { bodyLimit: 16 * 1024, config: limiteStricte(10, 60_000) })
  commande(serveur, deps, 'redigerPriorisation', strict({ id: DecisionId }), SortieResultatIaPriorisation, (c, e) => c.redigerPriorisation(e), { bodyLimit: 16 * 1024, config: limiteStricte(10, 60_000) })

  // Adhérences (L4-E03)
  commande(serveur, deps, 'qualifierAdherence', strict({
    a: IniId, b: IniId, qualification: QualificationAdherence, sens: optionnel(z.enum(SENS_DEPENDANCE)), nature: optionnel(z.enum(NATURES_DEPENDANCE)), criticite: optionnel(z.enum(CRITICITES_DEPENDANCE)), justification: nul(z.string().max(1000)), aConfirmer: optionnel(z.boolean()),
  }), SortieQualificationAdherence, (c, e) => c.qualifierAdherence(e))
  commande(serveur, deps, 'abandonnerInitiative', strict({ initiative: IniId, autre: optionnel(IniId), motif: z.string().max(1000) }), sortieAbandon, (c, e) => c.abandonnerInitiative(e))
  commande(serveur, deps, 'reactiverInitiative', strict({ initiative: IniId }), sortieReactivation, (c, e) => c.reactiverInitiative(e))
  commande(serveur, deps, 'proposerQualificationAdherence', strict({ a: IniId, b: IniId }), SortiePropositionAdherence, (c, e) => c.proposerQualificationAdherence(e))
  commande(serveur, deps, 'genererNoteArbitrage', strict({ a: IniId, b: IniId }), SortieNoteArbitrage, (c, e) => c.genererNoteArbitrage(e))
  // Matrice (L4-E03-F03) : filtres en listes séparées par des virgules
  const listeCsv = <T extends z.ZodType>(x: T) =>
    z.string().max(2000).transform((texte, ctx) => {
      const lu = z.array(x).max(100).safeParse(texte.split(',').filter((v) => v !== ''))
      if (!lu.success) {
        ctx.addIssue({ code: 'custom', message: 'liste_invalide' })
        return z.NEVER
      }
      return lu.data
    })
  // Écran d'arbitrage (L4-E05) : le classement de travail (`ordre`, `declasses` sous la forme `INI-001:p2`) est évalué sans rien écrire
  lecture(serveur, deps, '/priorisation', z.object({
    portefeuille: CodeParametre, ordre: optionnel(listeCsv(IniId)), declasses: optionnel(listeCsv(z.string().regex(/^INI-\d{3,}:p[23]$/))),
  }), SortieVuePriorisation, (c, e) => c.lirePriorisation({
    portefeuille: e.portefeuille,
    ...(e.ordre === undefined ? {} : { ordre: e.ordre }),
    ...(e.declasses === undefined ? {} : { declasses: e.declasses.map((d) => ({ id: IniId.parse(d.split(':')[0]), priorite: d.endsWith(':p2') ? ('p2' as const) : ('p3' as const) })) }),
  }))
  lecture(serveur, deps, '/adherences/matrice', z.object({ portefeuilles: optionnel(listeCsv(CodeParametre)), origines: optionnel(listeCsv(CodeParametre)), statuts: optionnel(listeCsv(StatutInitiative)), priorites: optionnel(listeCsv(Priorite)), brouillon: optionnel(z.enum(['true', 'false']).transform((v) => v === 'true')) }), SortieMatriceAdherences, (c, e) => c.lireMatriceAdherences(e))
  lecture(serveur, deps, '/adherences', z.object({ parmi: optionnel(IniId) }), SortieAdherences, (c, e) => c.lireAdherences(e))
  lecture(serveur, deps, '/adherences/parametrage', z.object({}), SortieParametrageAdherences, (c) => c.lireParametrageAdherences())
  // Scénarios (L4-E08) : placements des lots d'un portefeuille, élection par une décision de planification
  commande(serveur, deps, 'creerScenario', strict({
    portefeuille: CodeParametre, titre: z.string().max(200), mode: optionnel(z.enum(['vide', 'souhaitees', 'copie'])), copieDe: optionnel(ScnId), corps: optionnel(z.string().max(100_000)),
  }), sortieObjet, (c, e) => c.creerScenario(e))
  commande(serveur, deps, 'placerLot', strict({ id: ScnId, lot: z.string().max(40), debut: Trimestre, duree: z.number().int().min(1).max(40) }), sortieObjet, (c, e) => c.placerLot(e))
  commande(serveur, deps, 'retirerPlacement', strict({ id: ScnId, lot: z.string().max(40) }), sortieObjet, (c, e) => c.retirerPlacement(e))
  commande(serveur, deps, 'changerStatutScenario', strict({ id: ScnId, vers: z.enum(['brouillon', 'soumis', 'archive']) }), sortieObjet, (c, e) => c.changerStatutScenario(e))
  commande(serveur, deps, 'proposerElection', strict({ scenario: ScnId, decideur: optionnel(z.string().max(200)) }), sortieObjet, (c, e) => c.proposerElection(e))
  lecture(serveur, deps, '/scenarios', z.object({ portefeuille: optionnel(CodeParametre), statut: optionnel(StatutScenario) }), SortieScenarios, (c, e) => c.listerScenarios(e))
  lecture(serveur, deps, '/scenarios/:id', z.object({ id: ScnId }), SortieVueScenario, (c, e) => c.lireScenario(e))
  // Planification (L4-E04) : lecture calculée de l'écran (blocs, bac, insights) ; les écritures sont les commandes de scénario ci-dessus
  lecture(serveur, deps, '/planification/:id', z.object({ id: ScnId, annee: optionnel(z.coerce.number().int().min(2000).max(2100)) }), SortieVuePlanification, (c, e) => c.lirePlanification({ scenario: e.id, ...(e.annee === undefined ? {} : { annee: e.annee }) }))
  lecture(serveur, deps, '/capacite/comparaison', z.object({ scenarios: listeCsv(ScnId), annee: optionnel(z.coerce.number().int()) }), SortieComparaisonCapacite, (c, e) => c.comparerCapacite({ scenarios: e.scenarios, annee: e.annee }))

  // Roadmap composée (L4-E08-F02) : `selection` = `portefeuille:choix` séparés par des virgules (rien n'est écrit) ; état toujours calculé
  const selectionDeRequete = z.string().max(4000).transform((texte, ctx) => {
    const lignes = texte === '' ? [] : texte.split(',').map((x) => {
      const [portefeuille, choix, ...reste] = x.split(':')
      return reste.length === 0 ? { portefeuille, choix } : { portefeuille: '', choix: '' }
    })
    const lu = z.array(SelectionPortefeuille).max(100).safeParse(lignes)
    if (!lu.success) ctx.addIssue({ code: 'custom', message: 'selection_invalide' })
    return lu.success ? lu.data : z.NEVER
  })
  lecture(serveur, deps, '/roadmap', z.object({ selection: optionnel(selectionDeRequete), composition: optionnel(CmpId) }), SortieRoadmap, (c, e) => c.lireRoadmap(e))
  // Vue capacitaire de la roadmap (extension Capacité) : même composition et même fenêtre que `/roadmap/vues`
  lecture(serveur, deps, '/capacitaire/roadmap', z.object({ selection: optionnel(selectionDeRequete), composition: optionnel(CmpId), annee: optionnel(z.coerce.number().int().min(2000).max(2100)) }), SortieCapacitaireRoadmap, (c, e) => c.lireCapacitaireRoadmap(e))
  // Vue capacitaire au trimestre (UX-E03-F04, extensions Capacité et Budget) : besoin par trimestre et verdict de chaque portefeuille
  lecture(serveur, deps, '/capacite/vue-trimestre', z.object({ selection: optionnel(selectionDeRequete), composition: optionnel(CmpId), annee: optionnel(z.coerce.number().int().min(2000).max(2100)), exercice: optionnel(z.coerce.number().int().min(2000).max(2200)) }), SortieVueCapacitaire, (c, e) => c.lireVueCapacitaire(e))
  // Budget de la roadmap (UX-E03-F03) : capex, opex, revex d'un exercice, par portefeuille et global, comparés aux enveloppes
  lecture(serveur, deps, '/budget/roadmap', z.object({ selection: optionnel(selectionDeRequete), composition: optionnel(CmpId), annee: optionnel(z.coerce.number().int().min(2000).max(2100)), exercice: optionnel(z.coerce.number().int().min(2000).max(2200)) }), SortieBudgetRoadmap, (c, e) => c.lireBudgetRoadmap(e))
  // Budget et capacité sur le brouillon de roadmap (UX-E03-F05) : sous le préfixe de l'extension Budget ; null sans brouillon
  lecture(serveur, deps, '/budget/roadmap/brouillon', z.object({ annee: optionnel(z.coerce.number().int().min(2000).max(2100)), exercice: optionnel(z.coerce.number().int().min(2000).max(2200)) }), SortieBudgetBrouillon, (c, e) => c.lireBudgetBrouillon(e))
  lecture(serveur, deps, '/roadmap/vues', z.object({
    selection: optionnel(selectionDeRequete), composition: optionnel(CmpId), annee: optionnel(z.coerce.number().int().min(2000).max(2100)), origine: optionnel(CodeParametre), maturite: optionnel(z.enum(MATURITES_CHIFFRAGE)), priorite: optionnel(Priorite),
  }), SortieVueRoadmap, (c, e) => c.lireRoadmapVues(e))
  // Export pptx de la roadmap (L4-E09-F04) : rend la même lecture que l'écran en fichier, base64 dans la réponse ; rien n'est écrit ni stocké
  commande(serveur, deps, 'exporterRoadmap', strict({
    selection: optionnel(z.array(SelectionPortefeuille).max(100)), composition: optionnel(CmpId), annee: optionnel(z.number().int().min(2000).max(2100)), origine: optionnel(CodeParametre), maturite: optionnel(z.enum(MATURITES_CHIFFRAGE)), priorite: optionnel(Priorite),
    vues: optionnel(z.array(z.enum(['simplifiee', 'dependances', 'capacitaire'])).min(1).max(3)),
  }), SortieExportRoadmap, async (c, e) => {
    const r = await c.exporterRoadmap(e)
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 64 * 1024 })
  lecture(serveur, deps, '/compositions', z.object({}), SortieCompositions, (c) => c.listerCompositions())
  commande(serveur, deps, 'enregistrerComposition', strict({ titre: z.string().max(200), selection: z.array(SelectionPortefeuille).max(100) }), SortieComposition, (c, e) => c.enregistrerComposition(e))
  // Brouillon de roadmap (UX-E02-F01) : un seul, enregistré automatiquement
  lecture(serveur, deps, '/roadmap/brouillon', z.object({}), SortieBrouillonRoadmap, (c) => c.lireBrouillonRoadmap())
  const parametresVue = z.object({
    annee: z.number().int().min(2000).max(2100).nullable(), exercice: z.number().int().min(2000).max(2200).nullable(), composition: CmpId.nullable(),
    selection: z.array(SelectionPortefeuille).max(100), origine: CodeParametre.nullable(), maturite: z.enum(MATURITES_CHIFFRAGE).nullable(), priorite: Priorite.nullable(),
    vue: z.enum(['simplifiee', 'dependances', 'capacitaire']), mode: z.enum(['planning', 'capacite']),
  }).partial()
  commande(serveur, deps, 'creerBrouillonRoadmap', strict({ nom: z.string().max(200), base: optionnel(parametresVue.strict()) }), SortieBrouillonRoadmap, (c, e) => c.creerBrouillonRoadmap(e))
  commande(serveur, deps, 'jeterBrouillonRoadmap', strict({}), z.object({ jete: z.literal(true) }), (c) => c.jeterBrouillonRoadmap())
  commande(serveur, deps, 'modifierEcartBrouillon', strict({ initiative: IniId, debut: optionnel(Trimestre.nullable()), fin: optionnel(Trimestre.nullable()), annulee: optionnel(z.boolean()) }), SortieBrouillonRoadmap, (c, e) => c.modifierEcartBrouillon(e))
  commande(serveur, deps, 'retirerEcartBrouillon', strict({ initiative: IniId }), SortieBrouillonRoadmap, (c, e) => c.retirerEcartBrouillon(e))
  commande(serveur, deps, 'annulerGesteBrouillon', strict({}), SortieBrouillonRoadmap, (c) => c.annulerGesteBrouillon())
  commande(serveur, deps, 'retablirGesteBrouillon', strict({}), SortieBrouillonRoadmap, (c) => c.retablirGesteBrouillon())
  commande(serveur, deps, 'modifierParametresBrouillon', strict({ parametres: parametresVue.strict(), confirmer: optionnel(z.boolean()) }), SortieBrouillonRoadmap, (c, e) => c.modifierParametresBrouillon(e))
  commande(serveur, deps, 'reinitialiserBrouillon', strict({}), SortieBrouillonRoadmap, (c) => c.reinitialiserBrouillon())
  commande(serveur, deps, 'poserPostit', strict({ texte: z.string().max(2000), initiative: optionnel(IniId), x: optionnel(z.number().int()), y: optionnel(z.number().int()) }), SortieBrouillonRoadmap, (c, e) => c.poserPostit(e))
  commande(serveur, deps, 'modifierPostit', strict({ id: z.string().max(20), texte: optionnel(z.string().max(2000)), x: optionnel(z.number().int()), y: optionnel(z.number().int()) }), SortieBrouillonRoadmap, (c, e) => c.modifierPostit(e))
  commande(serveur, deps, 'supprimerPostit', strict({ id: z.string().max(20) }), SortieBrouillonRoadmap, (c, e) => c.supprimerPostit(e))
  lecture(serveur, deps, '/roadmap/brouillon/vue', z.object({ origine: optionnel(CodeParametre), maturite: optionnel(z.enum(MATURITES_CHIFFRAGE)), priorite: optionnel(Priorite) }), SortieVueBrouillon, (c, e) => c.lireVueBrouillon(e))
  lecture(serveur, deps, '/roadmap/brouillon/impact', z.object({}), SortieImpactBrouillon, (c) => c.lireImpactBrouillon())
  lecture(serveur, deps, '/roadmap/brouillon/validation', z.object({}), SortiePlanValidation, (c) => c.previsualiserValidationBrouillon())
  commande(serveur, deps, 'validerBrouillonRoadmap', strict({ confirmer: z.boolean() }), SortieValidationBrouillon, (c, e) => c.validerBrouillonRoadmap(e))

  // Clichés (L4-E08-F03) : écrits une fois, motif obligatoire, création manuelle ; comparaison à la roadmap d'aujourd'hui
  commande(serveur, deps, 'creerCliche', strict({ motif: z.string().max(500), selection: optionnel(z.array(SelectionPortefeuille).max(100)), composition: optionnel(CmpId) }), SortieCliche, (c, e) => c.creerCliche(e), { bodyLimit: 64 * 1024 })
  lecture(serveur, deps, '/cliches', z.object({}), SortieCliches, (c) => c.listerCliches())
  lecture(serveur, deps, '/cliches/:id', z.object({ id: ClicheId }), SortieCliche, (c, e) => c.lireCliche(e))
  lecture(serveur, deps, '/cliches/:id/comparaison', z.object({ id: ClicheId, selection: optionnel(selectionDeRequete), composition: optionnel(CmpId) }), SortieComparaison, (c, e) => c.comparerAvecCliche(e))

  // Commentaires et pièces jointes
  commande(serveur, deps, 'ajouterCommentaire', strict({ id: Id, texte: z.string() }), Commentaire, (c, e) => c.ajouterCommentaire(e))
  commande(
    serveur, deps, 'joindreDocument',
    strict({ id: Id, nom: z.string().max(255), contenuBase64: z.string() }),
    PieceJointe,
    (c, e) => c.joindreDocument({ id: e.id, nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')) }),
    // Base64 : un tiers de plus que le fichier, plus l'enveloppe JSON.
    { bodyLimit: Math.ceil(tailleMax * 1.4) + 4096 },
  )
  serveur.get('/objets/:id/documents', async (req, reponse) => {
    const requete = z.object({ id: Id }).safeParse(req.params)
    const chemin = z.object({ chemin: z.string().min(1).max(512) }).safeParse(req.query)
    if (!requete.success || !chemin.success) return reponse.code(400).send({ erreur: { code: 'validation', chemin: 'requete', detail: 'invalide' } })
    const r = await composerUseCases({ ...deps, identite: req.identite }).telechargerPieceJointe({ id: requete.data.id, chemin: chemin.data.chemin })
    if (!r.ok) return reponse.code(statutHttp(r.erreur)).send(corpsErreur(r.erreur))
    // Jamais affiché dans le navigateur : toujours en téléchargement, nom assaini pour l'en-tête.
    const nom = r.valeur.nom.replaceAll(/[^\w.\- ()]/g, '_')
    return reponse
      .header('content-disposition', `attachment; filename="${nom}"`)
      .header('content-type', r.valeur.type)
      .send(Buffer.from(r.valeur.contenu))
  })

  // Registre des décisions (L4-E07) : les ADR sont des décisions de type `adr`
  commande(serveur, deps, 'redigerBrouillonDecision', strict({
    typeDecision: optionnel(TypeDecision), typeInstance: optionnel(TypeInstance), portefeuille: optionnel(CodeParametre),
    titre: z.string(), decideur: z.string(), corps: optionnel(z.string()),
    initiative: optionnel(strict({ id: IniId, bloquant: z.boolean(), requisAvant: optionnel(RequisAvant) })),
    regles: optionnel(z.array(strict({ regle: RegId, action: z.enum(['cree', 'modifie', 'deroge']) }))),
  }), sortieObjet, (c, e) => c.redigerBrouillonDecision(e))
  commande(serveur, deps, 'proposerArbitrage', strict({
    nature: NatureEcart, initiatives: z.tuple([IniId, IniId]), ecartJours: z.number().int().min(1).max(100_000).nullable().optional(),
    portefeuille: CodeParametre.nullable().optional(), decideur: optionnel(z.string().max(200)),
  }), z.object({ decision: Objet, corps: z.enum(['redige', 'vide']) }), (c, e) => c.proposerArbitrage(e), { bodyLimit: 16 * 1024 })
  commande(serveur, deps, 'soumettreDecision', strict({ id: DecisionId, motif: optionnel(z.string().max(4000)) }), sortieObjet, (c, e) => c.soumettreDecision(e))
  commande(serveur, deps, 'desinscrireAdr', strict({ revue: InstanceId, adr: DecisionId }), sortieObjet, (c, e) => c.desinscrireAdr(e))
  commande(serveur, deps, 'inscrireAdrARevue', strict({
    id: DecisionId, revue: InstanceId, ordre: optionnel(z.number().int().min(1)), dureeMin: optionnel(z.number().int().min(1)),
  }), sortieObjet, (c, e) => c.inscrireAdrARevue(e))
  const tacheNouvelle = strict({ libelle: z.string().max(4000), responsable: z.string().max(200), echeance: DateIso })
  commande(serveur, deps, 'deciderAdr', strict({
    id: DecisionId, revue: optionnel(InstanceId), issue: IssueDecision, motif: z.string().max(4000), dateRevue: optionnel(DateIso), taches: optionnel(z.array(tacheNouvelle).max(20)),
    issuePorte: optionnel(IssuePorte), avis: optionnel(AvisArchitecture),
  }), sortieObjet, (c, e) => c.deciderAdr({
    id: e.id, issue: e.issue, motif: e.motif, ...(e.revue === undefined ? {} : { revue: e.revue }), ...(e.dateRevue === undefined ? {} : { dateRevue: e.dateRevue }), ...(e.taches === undefined ? {} : { taches: e.taches }),
    ...(e.issuePorte === undefined ? {} : { issuePorte: e.issuePorte }), ...(e.avis === undefined ? {} : { avis: e.avis }),
  }))
  commande(serveur, deps, 'gererTacheAdr', z.union([
    strict({ adr: DecisionId, operation: z.literal('ajouter'), tache: tacheNouvelle }),
    strict({ adr: DecisionId, operation: z.literal('modifier'), id: z.string().max(10), tache: strict({ libelle: optionnel(z.string().max(4000)), responsable: optionnel(z.string().max(200)), echeance: optionnel(DateIso) }) }),
    strict({ adr: DecisionId, operation: z.literal('statut'), id: z.string().max(10), statut: z.enum(['todo', 'abandonnee', 'done']), motif: optionnel(z.string().max(4000)) }),
  ]), sortieObjet, (c, e) => c.gererTacheAdr(e as never))
  commande(serveur, deps, 'genererSlideDecision', strict({ id: DecisionId }), PieceJointe, (c, e) => c.genererSlideDecision({ adr: e.id }))
  commande(serveur, deps, 'genererPackRevue', strict({ id: InstanceId }), PieceJointe, (c, e) => c.genererPackRevue({ revue: e.id }))
  commande(serveur, deps, 'remplacerAdr', strict({ id: DecisionId, remplacePar: DecisionId }), sortieObjet, (c, e) => c.remplacerAdr(e))

  // Notifications (architecte ; préférences : tout rôle)
  commande(serveur, deps, 'envoyerAlertes', strict({}), z.object({
    alertes: z.number(), alertesEnvoyees: z.number(), resumesEnvoyes: z.number(), sansAdresse: z.array(z.string()), coupes: z.number(), echecs: z.number(), interrompu: z.boolean(),
  }), (c) => c.envoyerAlertes())
  commande(serveur, deps, 'configurerNotifications', ReglagesNotifications, ReglagesNotifications, (c, e) => c.configurerNotifications(e))
  commande(serveur, deps, 'definirPreferencesNotifications', PreferencesNotifications, PreferencesNotifications, (c, e) => c.definirPreferencesNotifications(e))
  lecture(serveur, deps, '/notifications/reglages', z.object({}), ReglagesNotifications, (c) => c.lireReglagesNotifications())
  lecture(serveur, deps, '/notifications/preferences', z.object({}), PreferencesNotifications, (c) => c.lirePreferencesNotifications())

  // Séances des instances (comité de portefeuille, comité DSI, revue d'architecture)
  lecture(serveur, deps, '/extensions', z.object({}), z.object({ actives: z.array(z.enum(EXTENSIONS)) }), (c) => c.lireExtensions())
  lecture(serveur, deps, '/agenda', z.object({ typeInstance: optionnel(TypeInstance), portefeuille: optionnel(CodeParametre) }), SortieAgenda, (c, e) => c.lireAgenda(e))
  lecture(serveur, deps, '/decisions/:id/alertes', z.object({ id: DecisionId }), z.object({ alertes: z.array(z.enum(ALERTES_DECISION)) }), (c, e) => c.lireAlertesDecision(e))
  commande(serveur, deps, 'planifierRevue', strict({
    typeInstance: optionnel(TypeInstance), organe: optionnel(OrganeInstance), portefeuille: optionnel(CodeParametre), date: DateIso, dureeMin: z.number().int().min(1), membres: optionnel(z.array(z.string())), titre: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.planifierRevue(e))
  commande(serveur, deps, 'proposerOrdreDuJour', strict({ revue: InstanceId }), z.object({
    revue: InstanceId,
    sujets: z.array(z.object({
      type: z.enum(['decision', 'initiative']), id: z.string(), titre: z.string(), raisons: z.array(z.enum(['requis_avant', 'propose_ancien', 'derogation_echue', 'nc_majeure', 'reporte_precedent'])), tachesOuvertes: z.number(),
      statut: z.string().optional(), attenteJours: z.number().optional(), reports: z.number(), signale: z.boolean(), references: z.array(z.string()),
    })),
  }), (c, e) => c.proposerOrdreDuJour(e))
  commande(serveur, deps, 'validerOrdreDuJour', strict({
    revue: InstanceId,
    sujets: z.array(strict({ id: z.union([DecisionId, IniId]), ordre: z.number().int().min(1), dureeMin: optionnel(z.number().int().min(1)) })),
  }), z.object({ revue: Objet, adrNonPrets: z.array(DecisionId) }), (c, e) => c.validerOrdreDuJour(e))
  commande(serveur, deps, 'cloreRevue', strict({
    revue: InstanceId, actions: z.array(ActionRevue).max(100), compteRendu: optionnel(z.string().max(100_000)),
  }), sortieObjet, (c, e) => c.cloreRevue(e))

  const actionRevue = ActionRevue
  commande(serveur, deps, 'gererActionRevue', z.union([
    strict({ revue: InstanceId, operation: z.literal('ajouter'), action: actionRevue }),
    strict({ revue: InstanceId, operation: z.literal('modifier'), index: z.number().int().min(0), action: actionRevue }),
    strict({ revue: InstanceId, operation: z.literal('retirer'), index: z.number().int().min(0) }),
  ]), sortieObjet, (c, e) => c.gererActionRevue(e))

  commande(serveur, deps, 'redigerCompteRendu', strict({ revue: InstanceId, compteRendu: z.string().max(100_000) }), sortieObjet, (c, e) => c.redigerCompteRendu(e))

  // Non-conformités
  commande(serveur, deps, 'ouvrirNc', strict({
    titre: z.string(), regle: RegId, concerne: z.union([IniId, AppId]), gravite: GraviteNc, source: SourceNc,
    responsable: optionnel(z.string()), echeance: optionnel(DateIso), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.ouvrirNc(e))
  commande(serveur, deps, 'accepterNcParDerogation', strict({ nc: NcId, adr: DecisionId, dateRevue: optionnel(DateIso) }), sortieObjet, (c, e) => c.accepterNcParDerogation(e))
  commande(serveur, deps, 'rattacherNcAGap', strict({ nc: NcId, gap: GapId }), sortieObjet, (c, e) => c.rattacherNcAGap(e))
  commande(serveur, deps, 'leverNc', strict({ nc: NcId }), sortieObjet, (c, e) => c.leverNc(e))

  // Référentiel
  const champsRegle = {
    titre: z.string(), niveau: NiveauRegle, force: ForceRegle, verification: VerificationRegle, critere: z.string(),
    applicabilite: z.array(z.string().regex(/^[a-z][a-z0-9_]*$/)), source: z.string().nullable(), corps: z.string(),
  }
  commande(serveur, deps, 'creerRegle', strict({
    famille: FamilleRegle, statut: optionnel(z.enum(['brouillon', 'active'])),
    ...champsRegle, applicabilite: optionnel(champsRegle.applicabilite), source: optionnel(champsRegle.source), corps: optionnel(champsRegle.corps),
  }), sortieObjet, (c, e) => c.creerRegle(e))
  commande(serveur, deps, 'modifierRegle', strict({
    id: RegId, statut: optionnel(StatutRegle),
    titre: optionnel(champsRegle.titre), niveau: optionnel(NiveauRegle), force: optionnel(ForceRegle), verification: optionnel(VerificationRegle),
    critere: optionnel(champsRegle.critere), applicabilite: optionnel(champsRegle.applicabilite), source: optionnel(champsRegle.source), corps: optionnel(champsRegle.corps),
  }), sortieObjet, (c, e) => c.modifierRegle(e))
  commande(serveur, deps, 'creerGap', strict({
    titre: z.string(), priorite: PrioriteGap, etatActuel: z.string(), etatCible: z.string(),
    enjeu: optionnel(EnjId), applications: optionnel(z.array(AppId)), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.creerGap(e))
  commande(serveur, deps, 'creerEnjeu', strict({
    titre: z.string(), origine: OrigineEnjeu, porteur: optionnel(z.string()), indicateur: optionnel(z.string()),
    horizon: optionnel(z.number().int()), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.creerEnjeu(e))
  commande(serveur, deps, 'creerCapacite', strict({
    titre: z.string(), niveau: NiveauCapacite, parent: optionnel(CapId), responsableMetier: optionnel(z.string()),
    maturiteActuelle: optionnel(z.number().int()), maturiteCible: optionnel(z.number().int()), criticite: optionnel(Criticite), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.creerCapacite(e))
  // Capacités orphelines (ADR projet) : suppression sans cascade, rattachement d'une orpheline
  commande(serveur, deps, 'supprimerCapacite', strict({ id: CapId }), z.object({ id: CapId, enfantsDetaches: z.array(CapId) }), (c, e) => c.supprimerCapacite(e))
  commande(serveur, deps, 'rattacherCapacite', strict({ id: CapId, parent: CapId }), sortieObjet, (c, e) => c.rattacherCapacite(e))
  const texteOuNull = optionnel(z.string().nullable())
  const note = optionnel(z.number().int().nullable())
  commande(serveur, deps, 'mettreAJourApplication', strict({
    id: AppId, titre: optionnel(z.string()), statut: optionnel(StatutApplication), domaine: texteOuNull, responsableMetier: texteOuNull,
    responsableIt: texteOuNull, nature: optionnel(NatureApplication), editeur: texteOuNull, version: texteOuNull, stack: optionnel(z.array(z.string())),
    hebergement: optionnel(HebergementApplication), finSupport: note, time: optionnel(ClassementTime.nullable()), timeJustification: texteOuNull,
    criticite: optionnel(Criticite), adequationFonctionnelle: note, santeTechnique: note, corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.mettreAJourApplication(e))

  // Requêtes
  lecture(serveur, deps, '/objets/:id/versions', z.object({ id: Id }), SortieVersions, (c, e) => c.listerVersions(e))
  lecture(serveur, deps, '/objets/:id', z.object({ id: Id }), SortieFiche, (c, e) => c.lireFiche(e))
  lecture(serveur, deps, '/objets', z.object({ type: TypeObjet, statut: optionnel(z.string()), enjeu: optionnel(EnjId) }).catchall(z.string()), SortieListe, (c, e) => {
    const { type, statut, enjeu, ...filtres } = e
    return c.listerObjets({ type, statut, enjeu, filtres })
  })
  lecture(serveur, deps, '/flash', z.object({}), SortieFlash, (c) => c.flash())
  lecture(serveur, deps, '/carte-capacites', z.object({}), SortieCarteCapacites, (c) => c.carteCapacites())
  lecture(serveur, deps, '/matrice-time', z.object({}), SortieMatriceTime, (c) => c.matriceTime())
  lecture(serveur, deps, '/matrice-gaps', z.object({}), SortieMatrice, (c) => c.matriceGaps())
  lecture(serveur, deps, '/decisions-en-attente', z.object({ groupe: z.enum(['enjeu', 'instance']) }), SortieDecisionsEnAttente, (c, e) => c.decisionsEnAttente(e))
  // Suggestions d'un champ de recherche d'objet lié : types obligatoires (`types=regle,gap`), statuts facultatifs, 20 résultats au plus.
  const liste = (max: number) => z.string().max(200).transform((v) => v.split(',').map((x) => x.trim()).filter((x) => x !== '')).pipe(z.array(z.string()).max(max))
  lecture(serveur, deps, '/references', z.object({
    texte: z.string().max(100).default(''),
    types: liste(8).pipe(z.array(TypeObjet).min(1)),
    statuts: liste(10).optional(),
    limite: z.coerce.number().int().min(1).max(20).optional(),
    niveaux: liste(4).pipe(z.array(NiveauCapacite)).optional(),
    pour: z.literal('ordre_du_jour').optional(),
  }), SortieReferences, (c, e) => c.chercherReferences({
    texte: e.texte, types: e.types, ...(e.statuts === undefined ? {} : { statuts: e.statuts }), ...(e.limite === undefined ? {} : { limite: e.limite }), ...(e.niveaux === undefined ? {} : { niveaux: e.niveaux }), ...(e.pour === undefined ? {} : { pour: e.pour }),
  }))
  lecture(serveur, deps, '/recherche', z.object({ texte: z.string() }), SortieResumes, (c, e) => c.rechercher(e))

  // Initiatives
  const valeur = Valeur.partial()
  commande(serveur, deps, 'creerInitiative', strict({
    titre: z.string(), categorie: CategorieInitiative,
    sponsor: optionnel(z.string()), porteur: optionnel(z.string()), echeance: optionnel(Echeance),
    portefeuille: optionnel(CodeParametre), origine: optionnel(CodeParametre), dateSouhaitee: optionnel(DateSouhaitee),
    tags: optionnel(z.array(z.string())), corps: optionnel(z.string()), valeur: optionnel(valeur),
  }), sortieObjet, (c, e) => c.creerInitiative(e))
  commande(serveur, deps, 'repondreQualification', strict({
    id: IniId, question: z.enum(QUESTIONS_QUALIFICATION), reponse: z.string().nullable(), source: optionnel(SourceReponse), valide: z.boolean(),
  }), sortieObjet, (c, e) => c.repondreQualification(e))
  commande(serveur, deps, 'lierInitiative', strict({
    id: IniId, action: z.enum(['ajouter', 'retirer']),
    lien: Lien.refine((l): l is Extract<typeof l, { type: 'vise' | 'touche' }> => l.type === 'vise' || l.type === 'touche', { message: 'lien_non_modifiable' }),
  }), sortieObjet, (c, e) => c.lierInitiative({ id: e.id, action: e.action, lien: e.lien }))
  commande(serveur, deps, 'evaluerRegle', strict({
    id: IniId, regle: RegId, evaluation: z.enum(['conforme', 'ecart', 'a_confirmer']),
  }), sortieObjet, (c, e) => c.evaluerRegle(e))
  commande(serveur, deps, 'classerInitiative', strict({
    id: IniId, classement: ClassementInitiative, echeance: optionnel(Echeance),
  }), sortieObjet, (c, e) => c.classerInitiative(e))
  commande(serveur, deps, 'changerEtapeInitiative', strict({ id: IniId, vers: StatutInitiative }), sortieObjet, (c, e) => c.changerEtapeInitiative(e))
  commande(serveur, deps, 'renseignerValeur', strict({ id: IniId, valeur }), sortieObjet, (c, e) => c.renseignerValeur(e))

  // Import par gabarits (architecte) : le dépôt est limité plus strictement que le reste de l'API
  const tailleImport = deps.tailleMaxImport ?? 10 * 1024 * 1024
  commande(
    serveur, deps, 'importerDocuments',
    strict({ nom: z.string().max(255), contenuBase64: z.string() }),
    LotImport,
    (c, e) => c.importerDocuments({ nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')) }),
    { bodyLimit: Math.ceil(tailleImport * 1.4) + 4096, config: limiteStricte(5, 60_000) },
  )

  // IA embarquée : appels coûteux, donc limités plus strictement ; le corps est plafonné (413 au-delà).
  commande(
    serveur, deps, 'qualifierDepuisEdb',
    strict({
      id: IniId,
      documents: z.array(strict({ nom: z.string().max(255), nature: z.enum(NATURES_DOCUMENT), texte: z.string().max(MAX_CARACTERES) })).max(MAX_DOCUMENTS),
    }),
    z.object({
      degrade: z.boolean(),
      appliquees: z.array(z.object({ question: z.enum(QUESTIONS_QUALIFICATION), source: z.enum(NATURES_DOCUMENT), extrait: z.string() })),
      ignorees: z.array(z.enum(QUESTIONS_QUALIFICATION)),
      contradictions: z.array(z.object({ question: z.enum(QUESTIONS_QUALIFICATION), detail: z.string() })),
    }),
    (c, e) => c.qualifierDepuisEdb(e),
    { bodyLimit: CORPS_MAX_IA, config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'genererBrouillonAdr',
    strict({ initiative: IniId, decideur: z.string().max(200), titre: optionnel(z.string().max(300)), bloquant: z.boolean(), requisAvant: optionnel(RequisAvant) }),
    z.object({ adr: Objet, degrade: z.boolean() }),
    (c, e) => c.genererBrouillonAdr(e),
    { config: limiteStricte(10, 60_000) },
  )
  // Import de documents par l'assistant (L2-E03) : jusqu'à 5 documents dans un corps plafonné, appel IA donc limite stricte
  commande(
    serveur, deps, 'extraireDepuisDocuments',
    strict({
      documents: z.array(strict({ nom: z.string().max(255), contenuBase64: z.string() })).min(1).max(MAX_DOCUMENTS),
      types: optionnel(z.array(z.enum(TYPES_IMPORTABLES)).max(TYPES_IMPORTABLES.length)),
    }),
    z.object({ degrade: z.boolean(), lot: LotImport.nullable() }),
    (c, e) => c.extraireDepuisDocuments({ documents: e.documents.map((d) => ({ nom: d.nom, contenu: new Uint8Array(Buffer.from(d.contenuBase64, 'base64')) })), ...(e.types === undefined ? {} : { types: e.types }) }),
    { bodyLimit: Math.ceil(tailleImport * 1.4) + 4096 * MAX_DOCUMENTS, config: limiteStricte(5, 60_000) },
  )
  // Schémas C1 et C2 (L2-E04) : l'assistant propose la structure, le service dessine ; générer est coûteux, donc limité
  const sortieSchema = z.object({ degrade: z.boolean(), source: SourceSchema, pieces: z.array(PieceJointe) })
  commande(
    serveur, deps, 'genererSchema',
    strict({ initiative: IniId, niveau: NiveauSchema, precision: optionnel(z.string().max(1000)) }),
    sortieSchema,
    (c, e) => c.genererSchema({ initiative: e.initiative, niveau: e.niveau, ...(e.precision === undefined ? {} : { precision: e.precision }) }),
    { config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'regenererSchema',
    strict({ initiative: IniId, niveau: NiveauSchema, contenu: optionnel(ContenuSchema) }),
    sortieSchema,
    (c, e) => c.regenererSchema({ initiative: e.initiative, niveau: e.niveau, ...(e.contenu === undefined ? {} : { contenu: e.contenu }) }),
    { bodyLimit: 256 * 1024, config: limiteStricte(20, 60_000) },
  )
  lecture(
    serveur, deps, '/schemas/:initiative/:niveau', strict({ initiative: IniId, niveau: NiveauSchema }),
    z.object({ schema: z.object({ source: SourceSchema, disposition: Disposition, pptx: PieceJointe.nullable(), fichierSource: PieceJointe }).nullable() }),
    async (c, e) => {
      const r = await c.lireSchema(e)
      return r.ok ? ok({ schema: r.valeur }) : r
    },
  )
  // Dossier d'architecture complet (L2-E04-F02) : photographie versionnée, narration par l'assistant
  commande(
    serveur, deps, 'genererDossier',
    strict({ initiative: IniId, format: z.enum(FORMATS_DOSSIER) }),
    z.object({ degrade: z.boolean(), version: z.number().int().min(1), piece: PieceJointe }),
    (c, e) => c.genererDossier(e),
    { config: limiteStricte(10, 60_000) },
  )
  // Transcription des revues (L2-E05) : le fichier ou la réunion vient de l'architecte, le contenu reste une donnée non fiable
  commande(
    serveur, deps, 'importerTranscription',
    strict({
      revue: InstanceId, fournisseur: FournisseurTranscription, reunion: optionnel(z.string().max(2048)),
      fichier: optionnel(strict({ nom: z.string().max(255), contenuBase64: z.string() })),
    }),
    z.object({
      piece: PieceJointe,
      transcription: z.object({
        fournisseur: FournisseurTranscription, reference: z.string(), importeLe: DateIso, importePar: z.string(), intervenants: z.array(z.string()),
        nombreSegments: z.number().int(), empreinte: z.string(),
      }),
    }),
    (c, e) => c.importerTranscription({
      revue: e.revue, fournisseur: e.fournisseur, ...(e.reunion === undefined ? {} : { reunion: e.reunion }),
      ...(e.fichier === undefined ? {} : { fichier: { nom: e.fichier.nom, contenu: new Uint8Array(Buffer.from(e.fichier.contenuBase64, 'base64')) } }),
    }),
    { bodyLimit: Math.ceil(FICHIER_TRANSCRIPTION_MAX * 1.4) + 4096, config: limiteStricte(10, 60_000) },
  )
  lecture(
    serveur, deps, '/instances/:revue/transcription', strict({ revue: InstanceId }),
    z.object({ vue: z.object({ transcription: Transcription, piece: PieceJointe, empreinte: z.string() }).nullable() }),
    async (c, e) => {
      const r = await c.lireTranscriptionRevue(e)
      return r.ok ? ok({ vue: r.valeur }) : r
    },
  )
  lecture(serveur, deps, '/instances/:revue/invitation', strict({ revue: InstanceId }), z.object({ sujet: z.string(), texte: z.string() }), (c, e) => c.lireInvitationRevue(e))
  lecture(
    serveur, deps, '/transcriptions/fournisseurs', strict({}),
    z.object({ fournisseurs: z.array(FournisseurTranscription), defaut: FournisseurTranscription }),
    (c) => c.lireFournisseursTranscription(),
  )
  // Issues et actions proposées par l'assistant (L2-E05-F02) : l'architecte propose et valide, le décideur applique
  const vueErreurs = z.looseObject({ code: z.string() })
  commande(
    serveur, deps, 'proposerIssuesDepuisTranscription', strict({ revue: InstanceId }),
    z.object({ degrade: z.boolean(), propositions: PropositionsRevue.nullable() }),
    (c, e) => c.proposerIssuesDepuisTranscription(e),
    { config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'validerPropositionsRevue',
    strict({
      revue: InstanceId,
      issues: z.array(strict({
        adr: DecisionId, decision: z.enum(['retenir', 'ecarter']), issue: optionnel(IssueDecision), taches: optionnel(z.array(TacheProposee).max(5)), commentaire: optionnel(z.string().max(1000)),
      })).max(100),
      actions: z.array(strict({
        index: z.number().int().min(0).max(99), decision: z.enum(['retenir', 'ecarter']), libelle: optionnel(z.string().max(1000)),
        responsable: optionnel(z.string().max(200)), echeance: optionnel(z.string().max(10)),
      })).max(100),
    }),
    z.object({ propositions: PropositionsRevue, actionsAjoutees: z.number().int() }),
    (c, e) => c.validerPropositionsRevue({
      revue: e.revue,
      issues: e.issues.map((i) => ({ adr: i.adr, decision: i.decision, ...(i.issue === undefined ? {} : { issue: i.issue }), ...(i.taches === undefined ? {} : { taches: i.taches }), ...(i.commentaire === undefined ? {} : { commentaire: i.commentaire }) })),
      actions: e.actions.map((a) => ({ index: a.index, decision: a.decision, ...(a.libelle === undefined ? {} : { libelle: a.libelle }), ...(a.responsable === undefined ? {} : { responsable: a.responsable }), ...(a.echeance === undefined ? {} : { echeance: a.echeance }) })),
    }),
  )
  commande(
    serveur, deps, 'appliquerIssuesRetenues', strict({ revue: InstanceId }),
    z.object({ appliquees: z.array(DecisionId), refusees: z.array(z.object({ adr: DecisionId, erreur: vueErreurs })) }),
    (c, e) => c.appliquerIssuesRetenues(e),
  )
  lecture(
    serveur, deps, '/instances/:revue/propositions', strict({ revue: InstanceId }),
    z.object({ vue: z.object({ propositions: PropositionsRevue, piece: PieceJointe, obsolete: z.boolean() }).nullable() }),
    async (c, e) => {
      const r = await c.lirePropositionsRevue(e)
      return r.ok ? ok({ vue: r.valeur }) : r
    },
  )
  // Passages de la transcription importés en commentaires (L2-E05-F03)
  commande(
    serveur, deps, 'importerCommentaires',
    strict({
      revue: InstanceId,
      commentaires: z.array(strict({ objet: Id, segments: z.array(z.number().int().min(1).max(20_000)).min(1).max(5), note: optionnel(z.string().max(500)) })).min(1).max(20),
    }),
    z.object({
      importes: z.array(z.object({ objet: Id, segments: z.array(z.number().int()) })),
      ignores: z.array(z.object({ objet: Id, segments: z.array(z.number().int()) })),
    }),
    (c, e) => c.importerCommentaires({ revue: e.revue, commentaires: e.commentaires.map((x) => ({ objet: x.objet, segments: x.segments, ...(x.note === undefined ? {} : { note: x.note }) })) }),
  )
  // Jurisprudence (L2-E06) : lecture ouverte, proposition de l'assistant réservée à l'architecte (limite stricte)
  lecture(serveur, deps, '/jurisprudence/:id', strict({ id: Id }), Jurisprudence, (c, e) => c.lireJurisprudence(e))
  commande(
    serveur, deps, 'proposerDecisionsComparables', strict({ initiative: IniId }), ComparablesProposes,
    (c, e) => c.proposerDecisionsComparables(e),
    { config: limiteStricte(10, 60_000) },
  )
  const cleLot = strict({ lot: z.string().max(32), cle: z.string().max(64) })
  commande(serveur, deps, 'corrigerObjetImporte', strict({
    lot: z.string().max(32), cle: z.string().max(64), corrections: z.record(z.string().max(64), z.string().max(20_000)),
  }), ObjetPrepare, (c, e) => c.corrigerObjetImporte(e))
  commande(serveur, deps, 'validerObjetImporte', cleLot, ObjetPrepare, (c, e) => c.validerObjetImporte(e))
  commande(serveur, deps, 'validerObjetsImportes', strict({ lot: z.string().max(32), cles: z.array(z.string().max(64)).max(5000) }), z.object({
    integres: z.array(z.string()),
    refuses: z.array(z.object({ cle: z.string(), erreur: z.looseObject({ code: z.string() }) })),
  }), (c, e) => c.validerObjetsImportes(e))
  commande(serveur, deps, 'rejeterObjetImporte', cleLot, ObjetPrepare, (c, e) => c.rejeterObjetImporte(e))
  commande(serveur, deps, 'arbitrerObjetImporteParAdr', strict({ lot: z.string().max(32), cle: z.string().max(64), decideur: z.string().max(200), titre: optionnel(z.string().max(300)) }), ObjetPrepare, (c, e) => c.arbitrerObjetImporteParAdr({ lot: e.lot, cle: e.cle, decideur: e.decideur, ...(e.titre === undefined ? {} : { titre: e.titre }) }))
  commande(serveur, deps, 'fusionnerObjetImporte', strict({ lot: z.string().max(32), cle: z.string().max(64), avec: z.string().max(32) }), ObjetPrepare, (c, e) => c.fusionnerObjetImporte(e))
  lecture(serveur, deps, '/import/lots', z.object({}), z.array(ResumeLot), (c) => c.listerLotsImport())
  lecture(serveur, deps, '/import/lots/:lot', z.object({ lot: z.string().max(32) }), LotImport, (c, e) => c.lireLotImport(e))
  serveur.get('/gabarits/:gabarit', async (req, reponse) => {
    const lu = z.object({ gabarit: z.string().max(32), langue: z.string().max(8).optional() }).safeParse({ ...(req.query as object), ...(req.params as object) })
    if (!lu.success) return reponse.code(400).send({ erreur: { code: 'validation', chemin: 'requete', detail: 'invalide' } })
    const r = await composerUseCases({ ...deps, identite: req.identite }).obtenirGabarit(lu.data)
    if (!r.ok) return reponse.code(statutHttp(r.erreur)).send(corpsErreur(r.erreur))
    return reponse
      .header('content-disposition', `attachment; filename="${r.valeur.nom}"`)
      .header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .send(Buffer.from(r.valeur.contenu))
  })

}

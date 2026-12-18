import { z } from 'zod'
import { ExerciceId, IniId } from '../id.ts'
import { CodeParametre } from '../codes.ts'
import { AnneeExercice, DebutExercice, enveloppeCoherente, EtatCampagne, Etp, LigneEnveloppe, MAX_LIGNES_ENVELOPPE, MontantEuros, MontantSigne, NatureRun, PeriodeCampagne, Pourcentage } from '../budget.ts'
import { InstantaneTjm } from '../tjm.ts'
import { ClotureCampagne } from '../budget-bilan.ts'
import { champsCommuns } from './commun.ts'

/** Cycle : ouvert → clos. `clos` n'est posé que par la clôture de l'exercice (UX-E04-F10). */
export const StatutExercice = z.enum(['ouvert', 'clos'])
export type StatutExercice = z.infer<typeof StatutExercice>

/**
 * Une ligne par portefeuille du paramétrage ; tout champ nul = « non saisi ». La cadence (UX-E04-F11) est retirée en L9 (F16 Q1) : une clé `cadence` d'un fichier
 * d'avant est ignorée à la lecture (adaptateur `fichiers`) et n'est plus écrite.
 */
export const ParametresPortefeuilleExercice = z.strictObject({
  portefeuille: CodeParametre,
  /** Nul : le portefeuille puise dans la réserve. */
  enveloppe: MontantEuros.nullable().default(null),
  /** UX-E04-F21 : lignes CAPEX / OPEX de l'enveloppe (le total stocké en est la somme) ; omises du fichier tant qu'elles sont vides. */
  enveloppeLignes: z.array(LigneEnveloppe).max(MAX_LIGNES_ENVELOPPE).default([]),
  // La capacité interne en ETP n'est plus saisie ici (LLD exercice-budgetaire § 2.2) : elle se déduit des équipes du Paramétrage (`capacite-staffee.ts`).
  // Une clé `capacite_etp` d'un fichier d'avant est ignorée à la lecture (adaptateur `fichiers`) et n'est plus écrite.
})
export type ParametresPortefeuilleExercice = z.infer<typeof ParametresPortefeuilleExercice>

/** Fonction transverse (pool) : % du build et capacité en ETP. Libellé nul : celui du code dans les fichiers de langue. */
export const FonctionTransverse = z.strictObject({
  code: CodeParametre,
  libelle: z.string().trim().min(1).max(120).nullable().default(null),
  pourcentage: Pourcentage,
  capaciteEtp: Etp.nullable().default(null),
  /** Désactivée, jamais supprimée. */
  active: z.boolean().default(true),
})
export type FonctionTransverse = z.infer<typeof FonctionTransverse>

/** Fonctions transverses d'un nouvel exercice ; libellés dans `locales/fr` (`budget.transverse.<code>`). */
export const FONCTIONS_TRANSVERSES_PAR_DEFAUT = [
  { code: 'architecture', pourcentage: 5 },
  { code: 'securite', pourcentage: 3 },
  { code: 'devops', pourcentage: 5 },
  { code: 'production', pourcentage: 5 },
  { code: 'data', pourcentage: 3 },
  { code: 'pmo', pourcentage: 2 },
] as const

/** Borne de la trace du run basculé (une ligne par initiative) ; le passage d'exercice la contrôle avant toute écriture. */
export const MAX_RUN_BASCULE = 2000
/** Jours productifs d'un ETP par an, vacances comprises (RG-PB-06 bis) : l'unique définition du défaut. */
export const JOURS_PRODUCTIFS_ETP_AN_DEFAUT = 210

/** Trace du passage d'exercice (UX-E04-F10) : l'exercice d'origine, le run existant reconduit et le run basculé initiative par initiative. */
export const RepriseExercice = z.strictObject({
  depuis: ExerciceId,
  /** Run existant de l'exercice d'origine (0 si nul). */
  runExistantReconduit: MontantEuros,
  runBascule: z.array(z.strictObject({ initiative: IniId, nature: NatureRun, annuel: MontantSigne })).max(MAX_RUN_BASCULE),
})
export type RepriseExercice = z.infer<typeof RepriseExercice>

/**
 * Une campagne de l'exercice (UX-E04-F11) : une ligne par période ouverte ou clôturée, jamais d'avance (Q1). Nature, début et durée se lisent de la période ;
 * l'ID (`EXE-AAAA-T1`) se compose (`idCampagne`). Annuelle : `portefeuilles` vide (tous ceux de l'exercice). `cloture` (F15) : posée à la clôture, retirée
 * à la réouverture ; une campagne clôturée avant L9 n'en a pas.
 */
export const Campagne = z.strictObject({
  periode: PeriodeCampagne,
  /** Vide pour l'annuelle ; non vide pour une campagne de période. Omise du fichier quand elle est vide. */
  portefeuilles: z.array(CodeParametre).max(100).default([]),
  etat: EtatCampagne.default('en_cours'),
  /** UX-E04-F15 V15-1 : bilan figé, snapshots et décision de la clôture ; omise du fichier tant qu'elle est nulle. */
  cloture: ClotureCampagne.nullable().default(null),
})
export type Campagne = z.infer<typeof Campagne>

const defautsTransverses = (): FonctionTransverse[] =>
  FONCTIONS_TRANSVERSES_PAR_DEFAUT.map((f) => ({ code: f.code, libelle: null, pourcentage: f.pourcentage, capaciteEtp: null, active: true }))

const doublons = (codes: readonly string[]): boolean => new Set(codes).size !== codes.length

/** Un exercice budgétaire : le cadre de la campagne (enveloppes, charges fixes, TJ, capacités, transverses, lissage). Montants en euros. */
export const Exercice = z
  .strictObject({
    id: ExerciceId,
    type: z.literal('exercice'),
    statut: StatutExercice,
    /** Année de début ; égale à celle de l'ID (RG-EXE-00). */
    annee: AnneeExercice,
    debutMois: DebutExercice.default(1),
    // Enveloppes et charges fixes
    /** Nulle : fixée avant ou après la collecte, le disponible est alors indéfini. */
    enveloppe: MontantEuros.nullable().default(null),
    /** UX-E04-F21 : lignes CAPEX / OPEX de l'enveloppe globale (le total stocké en est la somme) ; omises du fichier tant qu'elles sont vides. */
    enveloppeLignes: z.array(LigneEnveloppe).max(MAX_LIGNES_ENVELOPPE).default([]),
    /** UX-E04-F21 : saisie en lignes et bandeau CAPEX / OPEX ; omise du fichier tant qu'elle est fausse. */
    ventilation: z.boolean().default(false),
    fraisStructure: MontantEuros.nullable().default(null),
    /** Run existant, **global** (centralisé) : le seul run existant du modèle, aucune ligne par portefeuille. Dont run induit de N-1 (rempli par F10). */
    runExistant: MontantEuros.nullable().default(null),
    // TJ et capacités
    /** Photo des TJM (UX-E34) : posée par la clôture de l'exercice et par la conversion ; nulle = l'exercice hérite du Paramétrage. Omise du fichier tant qu'elle est nulle. */
    tjmFige: InstantaneTjm.nullable().default(null),
    joursProductifsEtpAn: z.number().int().min(1).max(366).default(JOURS_PRODUCTIFS_ETP_AN_DEFAUT),
    // Accompagnement et lissage ; nom distinct de `accompagnementPct` (L5-E01, « faire faire »)
    accompagnementExternePct: Pourcentage.default(15),
    plafondMonteeChargePct: Pourcentage.default(20),
    coutIntegrationEtpJours: z.number().int().min(0).max(365).default(20),
    portefeuilles: z.array(ParametresPortefeuilleExercice).max(100).default([]),
    transverses: z.array(FonctionTransverse).max(30).default(defautsTransverses),
    /** Nulle pour un exercice créé à la main ; posée par `ouvrirExerciceSuivant`. Omise du fichier tant qu'elle est nulle. */
    reprise: RepriseExercice.nullable().default(null),
    /** Campagnes ouvertes ou clôturées (UX-E04-F11) ; omise du fichier tant qu'elle est vide (aucune migration). */
    campagnes: z.array(Campagne).max(7).default([]),
    ...champsCommuns,
  })
  .superRefine((e, ctx) => {
    if (doublons(e.portefeuilles.map((p) => p.portefeuille))) ctx.addIssue({ code: 'custom', path: ['portefeuilles'], message: 'code_en_double' })
    if (!enveloppeCoherente(e.enveloppe, e.enveloppeLignes)) ctx.addIssue({ code: 'custom', path: ['enveloppe'], message: 'enveloppe_incoherente' })
    e.portefeuilles.forEach((p, k) => {
      if (!enveloppeCoherente(p.enveloppe, p.enveloppeLignes)) ctx.addIssue({ code: 'custom', path: ['portefeuilles', k, 'enveloppe'], message: 'enveloppe_incoherente' })
    })
    if (doublons(e.transverses.map((t) => t.code))) ctx.addIssue({ code: 'custom', path: ['transverses'], message: 'code_en_double' })
    if (doublons(e.campagnes.map((c) => c.periode))) ctx.addIssue({ code: 'custom', path: ['campagnes'], message: 'campagne_en_double' })
    e.campagnes.forEach((c, k) => {
      if (c.periode === 'annuelle' && c.portefeuilles.length > 0) ctx.addIssue({ code: 'custom', path: ['campagnes', k, 'portefeuilles'], message: 'portefeuilles_annuelle' })
      if (c.periode !== 'annuelle' && c.portefeuilles.length === 0) ctx.addIssue({ code: 'custom', path: ['campagnes', k, 'portefeuilles'], message: 'portefeuilles_requis' })
      if (c.cloture !== null && c.etat !== 'cloturee') ctx.addIssue({ code: 'custom', path: ['campagnes', k, 'cloture'], message: 'cloture_exige_cloturee' })
      if (doublons(c.portefeuilles)) ctx.addIssue({ code: 'custom', path: ['campagnes', k, 'portefeuilles'], message: 'code_en_double' })
    })
    if (e.id !== `EXE-${String(e.annee).padStart(4, '0')}`) ctx.addIssue({ code: 'custom', path: ['annee'], message: 'annee_incoherente' })
  })
export type Exercice = z.infer<typeof Exercice>

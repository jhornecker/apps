import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { ExerciceId, IniId } from './id.ts'
import { AnneeExercice, DebutExercice, Etp, MontantEuros, MontantSigne, NatureRun, Pourcentage, Tj } from './budget.ts'
import { idExercice } from './budget-exercice.ts'
import { estDatee, perimetre } from './budget-campagne.ts'
import { engagesSurSuivant, runBasculant, type LigneHorizon } from './budget-roadmap.ts'
import { anneeDeExercice } from './budget-montants.ts'
import { comparerIds } from './ordre-ids.ts'
import type { Exercice } from './objets/exercice.ts'
import { comparerCodes } from './ordre-ids.ts'

// Passage d'exercice (UX-E04-F10, RG-PAS-01 à 09) : ouvrir l'exercice suivant à partir de l'état de clôture, sans ressaisie. Fonctions pures et déterministes ;
// la commande de l'application ne fait qu'écrire ce que ces règles décident. Montants arrondis à l'euro en sortie (sommes avant arrondi).

const r = Math.round
const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)

// --- Schémas ---

export const EtatPassage = z.enum(['a_ouvrir', 'deja_ouvert', 'suivant_existant'])
export type EtatPassage = z.infer<typeof EtatPassage>
export const AlertePassage = z.enum(['enveloppes_a_saisir', 'a_placer_restantes', 'snapshot_cloture_existant'])
export type AlertePassage = z.infer<typeof AlertePassage>

export const PassageExercice = z.strictObject({
  depuis: ExerciceId,
  suivant: ExerciceId,
  annee: AnneeExercice,
  etat: EtatPassage,
  parametres: z.strictObject({
    debutMois: DebutExercice,
    fraisStructure: MontantEuros.nullable(),
    tjInterne: Tj,
    joursProductifsEtpAn: z.number().int(),
    accompagnementExternePct: Pourcentage,
    plafondMonteeChargePct: Pourcentage,
    coutIntegrationEtpJours: z.number().int(),
    portefeuilles: z.array(z.strictObject({ code: CodeParametre, tj: Tj.nullable() })),
    transverses: z.array(z.strictObject({ code: CodeParametre, pourcentage: Pourcentage, capaciteEtp: Etp.nullable() })),
  }),
  run: z.strictObject({
    reconduit: MontantEuros,
    bascule: z.array(z.strictObject({ initiative: IniId, titre: z.string(), nature: NatureRun, annuel: MontantSigne })),
    parNature: z.array(z.strictObject({ nature: NatureRun, annuel: MontantSigne })),
    runExistantSuivant: MontantEuros,
  }),
  engagesReconduits: z.array(z.strictObject({ initiative: IniId, titre: z.string(), portefeuille: CodeParametre.nullable(), resteAFaire: MontantEuros, partSuivant: MontantEuros, auDela: MontantEuros })),
  projetes: z.array(z.strictObject({ initiative: IniId, titre: z.string(), resteAFaire: MontantEuros })),
  nonRetenues: z.array(z.strictObject({ initiative: IniId, titre: z.string() })),
  alertes: z.array(AlertePassage),
})
export type PassageExercice = z.infer<typeof PassageExercice>

// --- RG-PAS-01 : l'exercice suivant ---

/** RG-PAS-01 : `annee + 1`, ID `EXE-<annee + 1>`, même `debutMois`. */
export const exerciceSuivant = (e: Pick<Exercice, 'annee' | 'debutMois'>): { readonly id: ExerciceId; readonly annee: number; readonly debutMois: DebutExercice } => {
  const annee = e.annee + 1
  return { id: ExerciceId.parse(idExercice(annee)), annee, debutMois: e.debutMois }
}

/**
 * Dans quel état est le passage de `e` : `a_ouvrir` (rien, ou une reprise commencée par un passage précédent à finir), `deja_ouvert` (le suivant porte une reprise
 * depuis `e` et `e` est clos), `suivant_existant` (le suivant a été créé à la main : la commande refuse, V10-8).
 */
export const etatPassage = (e: Pick<Exercice, 'id' | 'statut'>, suivant: Pick<Exercice, 'reprise'> | null): EtatPassage => {
  if (suivant === null) return 'a_ouvrir'
  if (suivant.reprise === null || suivant.reprise.depuis !== e.id) return 'suivant_existant'
  return e.statut === 'clos' ? 'deja_ouvert' : 'a_ouvrir'
}

// --- RG-PAS-02 : paramètres recopiés ---

/**
 * RG-PAS-02 : recopiés, `debutMois`, `fraisStructure`, TJ interne, jours productifs, accompagnement, plafond de montée, coût d'intégration, portefeuilles (code, TJ ; la capacité vient des équipes)
 * et fonctions transverses (code, pourcentage, capacité). **Vides** : l'enveloppe globale et l'enveloppe de chaque portefeuille (lignes comprises). `ventilation` (UX-E04-F21) est recopiée par `exerciceSuivantACreer`.
 */
export const parametresRecopies = (e: Exercice): PassageExercice['parametres'] => ({
  debutMois: e.debutMois, fraisStructure: e.fraisStructure, tjInterne: e.tjInterne, joursProductifsEtpAn: e.joursProductifsEtpAn, accompagnementExternePct: e.accompagnementExternePct,
  plafondMonteeChargePct: e.plafondMonteeChargePct, coutIntegrationEtpJours: e.coutIntegrationEtpJours,
  portefeuilles: e.portefeuilles.map((p) => ({ code: p.portefeuille, tj: p.tj })),
  transverses: e.transverses.map((t) => ({ code: t.code, pourcentage: t.pourcentage, capaciteEtp: t.capaciteEtp })),
})

// --- RG-PAS-03 : run existant de l'exercice suivant ---

/**
 * RG-PAS-03 : `reconduit = runExistant(N) ?? 0` ; `bascule` = `runBasculant` (RG-ROA-09) pour leur montant **annuel** ; `runExistantSuivant = max(0, reconduit + Σ annuel)` ;
 * `parNature` = Σ par nature (ordre de nature stable).
 */
export const runExistantSuivant = (e: Pick<Exercice, 'runExistant'>, lignes: readonly LigneHorizon[]): PassageExercice['run'] => {
  const reconduit = e.runExistant ?? 0
  const bascule = runBasculant(lignes).map((b) => ({ initiative: b.initiative, titre: b.titre, nature: b.nature, annuel: b.montantAnnuel }))
  const natures = [...new Set(bascule.map((b) => b.nature))].sort(comparerCodes)
  return {
    reconduit: r(reconduit), bascule, parNature: natures.map((nature) => ({ nature, annuel: somme(bascule.filter((b) => b.nature === nature).map((b) => b.annuel)) })),
    runExistantSuivant: Math.max(0, r(reconduit + somme(bascule.map((b) => b.annuel)))),
  }
}

// --- RG-PAS-07 : engagés reconduits et projetés ---

/**
 * RG-PAS-07 : retenues `engagee` (ou reliquats de N) dont le report est positif : `resteAFaire = report`, `partSuivant` = part du build qui tombe dans l'exercice suivant
 * (les quatre derniers trimestres de l'horizon), `auDela` = le reste. `projetes` : datées non engagées avec report. Aperçu seulement : dans N+1, RG-BUD-18 les calcule.
 */
export const engagesReconduits = (lignes: readonly LigneHorizon[]): { readonly engages: PassageExercice['engagesReconduits']; readonly projetes: PassageExercice['projetes'] } => {
  const suite = engagesSurSuivant(lignes)
  const parId = new Map(lignes.map((l) => [l.initiative, l]))
  const engages = suite
    .filter((x) => x.nature === 'engage_reconduit')
    .map((x) => {
      const l = parId.get(x.initiative)
      const part = r(somme((l?.horizon ?? []).slice(4).map((q) => q.build)))
      return { initiative: x.initiative, titre: x.titre, portefeuille: l?.portefeuille ?? null, resteAFaire: x.montant, partSuivant: Math.min(part, x.montant), auDela: Math.max(0, x.montant - part) }
    })
  const projetes = suite.filter((x) => x.nature === 'reste_a_faire_projete').map((x) => ({ initiative: x.initiative, titre: x.titre, resteAFaire: x.montant }))
  return { engages, projetes }
}

/** V10-6 : les non retenues restent dans la campagne ; l'aperçu les liste pour qu'on sache lesquelles reprendre. */
export const nonRetenues = (lignes: readonly LigneHorizon[]): PassageExercice['nonRetenues'] =>
  lignes
    .filter((l) => l.montants.dansLaCampagne && l.montants.statutBudget === 'non_retenue')
    .map((l) => ({ initiative: l.initiative, titre: l.titre }))
    .sort((a, b) => comparerIds(a.initiative, b.initiative))

// --- RG-PAS-09 : alertes ---

/** RG-PAS-09 : jamais bloquantes. `enveloppes_a_saisir` toujours (rappel) ; `a_placer_restantes` s'il reste des retenues non datées ; `snapshot_cloture_existant` si un cliché de clôture existe déjà. */
export const alertesPassage = (lignes: readonly LigneHorizon[], clotureExiste: boolean): AlertePassage[] => {
  const alertes: AlertePassage[] = ['enveloppes_a_saisir']
  if (perimetre(lignes).retenues.some((l) => !l.montants.reliquatEngage && !estDatee(l.montants))) alertes.push('a_placer_restantes')
  if (clotureExiste) alertes.push('snapshot_cloture_existant')
  return alertes
}

/** Assemble l'aperçu du passage (RG-PAS-01 à 03, 07, 09), identique à ce que la commande écrit. */
export const passageExercice = (e: Exercice, suivant: Pick<Exercice, 'reprise'> | null, lignes: readonly LigneHorizon[], clotureExiste: boolean): PassageExercice => {
  const s = exerciceSuivant(e)
  const { engages, projetes } = engagesReconduits(lignes)
  return {
    depuis: e.id, suivant: s.id, annee: s.annee, etat: etatPassage(e, suivant), parametres: parametresRecopies(e), run: runExistantSuivant(e, lignes),
    engagesReconduits: engages, projetes, nonRetenues: nonRetenues(lignes), alertes: alertesPassage(lignes, clotureExiste),
  }
}

/**
 * Le contenu de l'exercice suivant (RG-PAS-02 et 03, V10-4) : paramètres recopiés, enveloppes vides, run existant calculé, `reprise` tracée. L'application y ajoute
 * le titre, la date et l'auteur ; elle valide le tout par le schéma de l'exercice.
 */
export const exerciceSuivantACreer = (e: Exercice, passage: PassageExercice): Record<string, unknown> => ({
  id: passage.suivant, type: 'exercice', statut: 'ouvert', annee: passage.annee, debutMois: e.debutMois, enveloppe: null, ventilation: e.ventilation, fraisStructure: e.fraisStructure,
  runExistant: passage.run.runExistantSuivant, tjInterne: e.tjInterne, joursProductifsEtpAn: e.joursProductifsEtpAn, accompagnementExternePct: e.accompagnementExternePct,
  plafondMonteeChargePct: e.plafondMonteeChargePct, coutIntegrationEtpJours: e.coutIntegrationEtpJours,
  portefeuilles: e.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, enveloppe: null, tj: p.tj })),
  transverses: e.transverses.map((t) => ({ ...t })),
  reprise: { depuis: e.id, runExistantReconduit: passage.run.reconduit, runBascule: passage.run.bascule.map((b) => ({ initiative: b.initiative, nature: b.nature, annuel: b.annuel })) },
})

/**
 * RG-PAS-06 : un étalement posé sur un exercice antérieur à l'exercice regardé est **figé** : il ne se modifie plus (`definirEtalement`, `definirDemarrage`) ;
 * `acterAjustement` reste permise (elle écrit le coût alloué seul et conserve l'étalement).
 */
export const etalementFige = (etalement: { readonly exercice: string } | null, exercice: string): boolean => etalement !== null && anneeDeExercice(etalement.exercice) < anneeDeExercice(exercice)

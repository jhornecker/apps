import { Exercice, Objet, trimestreDe, type ExerciceCalcul, type Initiative, type TjmDesNiveaux } from '../../src/index.ts'

// Jeu de la campagne « Budget 2027 » du prototype (`docs/maquettes/campagne-budgetaire/cadre-proto/assets/data.js`), montants × 1 000 (euros).
// 0 = 2027-T1, 1 = 2027-T2 … 4 = 2028-T1 ; négatif = 2026. Codes de portefeuille : digital, finance, data, socle (le prototype dit DIG, FIN, DAT, SOC).

const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const t = (i: number): string => trimestreDe(2027 * 4 + i)

type Source = {
  id: string; titre: string; ptf: 'digital' | 'finance' | 'data' | 'socle'; statut: 'engagee' | 'qualifiee' | 'entrant_roadmap'; prio: 'p1' | 'p2' | 'p3'
  int: number; ext: number; run: number; runNature: 'licences' | 'tma' | 'hebergement' | 'autre'; runDebut: 'livraison' | 'demarrage'
  souhaite: number; duree: number; demarrage: number | null; deps: string[]
}

const SOURCES: readonly Source[] = [
  { id: 'INI-101', titre: 'Refonte espace client', ptf: 'digital', statut: 'engagee', prio: 'p1', int: 600, ext: 200, run: 60, runNature: 'tma', runDebut: 'livraison', souhaite: -2, duree: 4, demarrage: -2, deps: [] },
  { id: 'INI-102', titre: 'Migration comptabilité fournisseurs', ptf: 'finance', statut: 'engagee', prio: 'p1', int: 300, ext: 300, run: 40, runNature: 'licences', runDebut: 'livraison', souhaite: -1, duree: 3, demarrage: -1, deps: [] },
  { id: 'INI-001', titre: 'Parcours de souscription en ligne', ptf: 'digital', statut: 'qualifiee', prio: 'p1', int: 400, ext: 0, run: 30, runNature: 'tma', runDebut: 'livraison', souhaite: 0, duree: 2, demarrage: 0, deps: [] },
  { id: 'INI-002', titre: 'Application mobile conseillers', ptf: 'digital', statut: 'entrant_roadmap', prio: 'p2', int: 250, ext: 300, run: 50, runNature: 'licences', runDebut: 'livraison', souhaite: 1, duree: 3, demarrage: null, deps: [] },
  { id: 'INI-003', titre: 'Signature électronique généralisée', ptf: 'digital', statut: 'entrant_roadmap', prio: 'p1', int: 80, ext: 120, run: 25, runNature: 'licences', runDebut: 'demarrage', souhaite: 0, duree: 2, demarrage: 1, deps: [] },
  { id: 'INI-004', titre: 'Portail partenaires', ptf: 'digital', statut: 'entrant_roadmap', prio: 'p3', int: 350, ext: 150, run: 40, runNature: 'hebergement', runDebut: 'livraison', souhaite: 1, duree: 3, demarrage: null, deps: ['INI-101'] },
  { id: 'INI-005', titre: 'Chatbot service client', ptf: 'digital', statut: 'entrant_roadmap', prio: 'p3', int: 120, ext: 200, run: 60, runNature: 'licences', runDebut: 'livraison', souhaite: 1, duree: 2, demarrage: null, deps: [] },
  { id: 'INI-018', titre: 'Espace documentaire GED', ptf: 'digital', statut: 'entrant_roadmap', prio: 'p3', int: 150, ext: 250, run: 40, runNature: 'licences', runDebut: 'livraison', souhaite: 4, duree: 3, demarrage: null, deps: [] },
  { id: 'INI-006', titre: 'Refonte du reporting réglementaire', ptf: 'finance', statut: 'qualifiee', prio: 'p1', int: 200, ext: 100, run: 20, runNature: 'tma', runDebut: 'livraison', souhaite: 0, duree: 3, demarrage: 0, deps: [] },
  { id: 'INI-007', titre: 'Outil de prévision de trésorerie', ptf: 'finance', statut: 'entrant_roadmap', prio: 'p3', int: 0, ext: 180, run: 35, runNature: 'licences', runDebut: 'demarrage', souhaite: 1, duree: 2, demarrage: null, deps: [] },
  { id: 'INI-008', titre: 'Dématérialisation des factures entrantes', ptf: 'finance', statut: 'entrant_roadmap', prio: 'p3', int: 90, ext: 150, run: 30, runNature: 'licences', runDebut: 'livraison', souhaite: 1, duree: 2, demarrage: null, deps: ['INI-102'] },
  { id: 'INI-009', titre: 'Plateforme data (lakehouse)', ptf: 'data', statut: 'qualifiee', prio: 'p1', int: 500, ext: 200, run: 120, runNature: 'hebergement', runDebut: 'demarrage', souhaite: 0, duree: 4, demarrage: 0, deps: [] },
  { id: 'INI-010', titre: 'Référentiel client unique', ptf: 'data', statut: 'entrant_roadmap', prio: 'p2', int: 350, ext: 0, run: 20, runNature: 'tma', runDebut: 'livraison', souhaite: 1, duree: 3, demarrage: null, deps: ['INI-009'] },
  { id: 'INI-011', titre: 'Tableaux de bord de direction', ptf: 'data', statut: 'entrant_roadmap', prio: 'p3', int: 150, ext: 0, run: 15, runNature: 'licences', runDebut: 'livraison', souhaite: 3, duree: 2, demarrage: null, deps: ['INI-009'] },
  { id: 'INI-012', titre: "Scoring IA de l'attrition", ptf: 'data', statut: 'entrant_roadmap', prio: 'p3', int: 180, ext: 80, run: 30, runNature: 'hebergement', runDebut: 'livraison', souhaite: 4, duree: 2, demarrage: null, deps: ['INI-010'] },
  { id: 'INI-013', titre: "Décommissionnement de l'ancien CRM", ptf: 'socle', statut: 'entrant_roadmap', prio: 'p3', int: 120, ext: 0, run: -90, runNature: 'licences', runDebut: 'livraison', souhaite: 2, duree: 2, demarrage: null, deps: ['INI-101'] },
  { id: 'INI-014', titre: 'Usine logicielle CI/CD', ptf: 'socle', statut: 'qualifiee', prio: 'p1', int: 220, ext: 60, run: 25, runNature: 'licences', runDebut: 'demarrage', souhaite: 0, duree: 3, demarrage: 0, deps: [] },
  { id: 'INI-015', titre: 'Gateway API', ptf: 'socle', statut: 'entrant_roadmap', prio: 'p3', int: 160, ext: 40, run: 35, runNature: 'licences', runDebut: 'livraison', souhaite: 1, duree: 2, demarrage: null, deps: [] },
  { id: 'INI-016', titre: 'Montée de version base de données', ptf: 'socle', statut: 'qualifiee', prio: 'p1', int: 90, ext: 0, run: 0, runNature: 'autre', runDebut: 'livraison', souhaite: 0, duree: 1, demarrage: 0, deps: [] },
  { id: 'INI-017', titre: 'Bus événementiel Kafka', ptf: 'socle', statut: 'entrant_roadmap', prio: 'p3', int: 200, ext: 100, run: 45, runNature: 'hebergement', runDebut: 'livraison', souhaite: 3, duree: 3, demarrage: null, deps: ['INI-015'] },
]

/** Les TJM de la démonstration (UX-E34) : 700 partout, sauf `data` à 800 (les valeurs d'avant la conversion : aucun chiffre ne change). */
export const TJM_2027: TjmDesNiveaux = { global: { interne: 700, externe: null }, portefeuilles: { data: { interne: 800, externe: null } }, equipes: {} }

/** Un exercice prêt au calcul : l'exercice et les TJM qui s'appliquent à lui (ce que construit `exerciceCalcul` côté application). */
export const calcul = (e: Exercice, tjm: TjmDesNiveaux = TJM_2027): ExerciceCalcul => ({ ...e, tjm })

/** L'exercice sans ses TJM, pour le re-valider par `Exercice.parse` (schéma strict) après l'avoir modifié. */
export const sansTjm = (e: ExerciceCalcul): Exercice => Exercice.parse(Object.fromEntries(Object.entries(e).filter(([cle]) => cle !== 'tjm')))

/** L'exercice de la démonstration : enveloppe 7 200, structure 1 500, run existant 2 600 (K€) ; disponible 2 205, réserve 305 avec 895 de reliquats. */
export const exercice2027 = (): ExerciceCalcul =>
  calcul(Exercice.parse({
    ...communs, id: 'EXE-2027', type: 'exercice', statut: 'ouvert', annee: 2027, titre: 'Budget 2027', joursProductifsEtpAn: 200,
    enveloppe: 7_200_000, fraisStructure: 1_500_000, runExistant: 2_600_000,
    portefeuilles: [
      { portefeuille: 'digital', enveloppe: 900_000 },
      { portefeuille: 'finance', enveloppe: 400_000 },
      { portefeuille: 'data', enveloppe: 600_000 },
      { portefeuille: 'socle' },
    ],
  }))

/** Les 20 initiatives de la démonstration (2 reliquats engagés, 18 nouvelles demandes), avec leurs liens `depend_de`. */
export const initiatives2027 = (): Initiative[] =>
  SOURCES.map((s) => {
    const sousEnveloppes = [
      ...(s.int > 0 ? [{ libelle: null, montant: s.int * 1000, nature: 'capex', source: 'interne' }] : []),
      ...(s.ext > 0 ? [{ libelle: null, montant: s.ext * 1000, nature: 'capex', source: 'externe' }] : []),
    ]
    const o = Objet.parse({
      ...communs, id: s.id, type: 'initiative', statut: 'en_instruction', categorie: 'evolution', titre: s.titre, portefeuille: s.ptf, priorite: s.prio,
      sousEnveloppes, statutBudget: s.statut, run: s.run === 0 ? null : { annuel: s.run * 1000, debut: s.runDebut, nature: s.runNature },
      dateSouhaitee: t(s.souhaite), dureeTrimestres: s.duree, demarrage: s.demarrage === null ? null : t(s.demarrage),
      liens: s.deps.map((cible) => ({ type: 'depend_de', cible })),
    })
    return o as Initiative
  })

export const DEPENDANCES_2027: Readonly<Record<string, readonly string[]>> = Object.fromEntries(SOURCES.map((s) => [s.id, s.deps]))

// --- Calcul de la campagne à partir de la fixture (ce que fait la requête de l'application) ---

import { capacitesDesEquipes, contexteMontants, montantsInitiative, type CapaciteParTrimestre, type Equipe, reliquatsEngages, runNouveauParPortefeuille, syntheseExercice, type ExerciceCalcul as ExerciceType, type LigneCampagne, type SyntheseExercice } from '../../src/index.ts'

export const CODES_PORTEFEUILLES = ['digital', 'finance', 'data', 'socle'] as const

/** Lignes de campagne d'initiatives données (la fixture par défaut). `lots` : nombre de lots actifs par initiative. */
export const lignesCampagne = (
  exercice: ExerciceType = exercice2027(), initiatives: readonly Initiative[] = initiatives2027(), lots: Readonly<Record<string, number>> = {},
): LigneCampagne[] =>
  initiatives.map((i) => {
    const ctx = contexteMontants(exercice, i.portefeuille, i.equipe)
    return {
      initiative: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille, priorite: i.priorite,
      dependances: i.liens.filter((l) => l.type === 'depend_de').map((l) => l.cible),
      lotsActifs: lots[i.id] ?? 0,
      tjInterne: ctx.tj,
      montants: montantsInitiative(i, ctx),
    }
  })

/** Les équipes du Paramétrage de la démonstration : capacité staffée 12 / 4 / 5 / 5 ETP (26 au total), sans période. */
export const EQUIPES_2027: readonly Equipe[] = [
  { code: 'dig_front', libelle: 'Digital front', portefeuille: 'digital', personnes: 8, active: true, tjmInterne: null, tjmExterne: null },
  { code: 'dig_mobile', libelle: 'Digital mobile', portefeuille: 'digital', personnes: 4, active: true, tjmInterne: null, tjmExterne: null },
  { code: 'fin', libelle: 'Finance', portefeuille: 'finance', personnes: 4, active: true, tjmInterne: null, tjmExterne: null },
  { code: 'dat', libelle: 'Data', portefeuille: 'data', personnes: 5, active: true, tjmInterne: null, tjmExterne: null },
  { code: 'soc', libelle: 'Socle', portefeuille: 'socle', personnes: 5, active: true, tjmInterne: null, tjmExterne: null },
  { code: 'dig_ancienne', libelle: 'Ancienne équipe', portefeuille: 'digital', personnes: 3, active: false, tjmInterne: null, tjmExterne: null },
]

/** La capacité staffée par trimestre de la démonstration (ce que l'application déduit des équipes). */
export const capacites2027 = (equipes: readonly Equipe[] = EQUIPES_2027): CapaciteParTrimestre => capacitesDesEquipes(equipes, [...CODES_PORTEFEUILLES])

export const syntheseDe = (exercice: ExerciceType, lignes: readonly LigneCampagne[], capacites: CapaciteParTrimestre = capacites2027()): SyntheseExercice => {
  const brut = lignes.map((l) => ({ ...l.montants, portefeuille: l.portefeuille }))
  const reliquats = reliquatsEngages(brut)
  return syntheseExercice(exercice, {
    reliquatsEngages: reliquats.total, reliquatsParPortefeuille: reliquats.parPortefeuille, runNouveauParPortefeuille: runNouveauParPortefeuille(brut), codesConnus: [...CODES_PORTEFEUILLES], capacites,
  })
}

/**
 * INI-021 (UX-E04-F06) : 1 000 K€ sur 4 trimestres depuis 2027-T2 (build 2027 de 750, report de 250, sans part antérieure). Hors de la liste par défaut :
 * l'ajouter aux 20 initiatives changerait les totaux de la campagne que d'autres tests figent.
 */
export const initiative021 = (): Initiative =>
  Objet.parse({
    ...communs, id: 'INI-021', type: 'initiative', statut: 'en_instruction', categorie: 'evolution', titre: 'Initiative à réduire', portefeuille: 'digital', priorite: 'p2',
    sousEnveloppes: [{ libelle: null, montant: 1_000_000, nature: 'capex', source: 'interne' }], statutBudget: 'qualifiee',
    dateSouhaitee: t(1), dureeTrimestres: 4, demarrage: t(1),
  }) as Initiative

// --- Huit trimestres (UX-E04-F09) ---

import { ligneHorizon, type LigneHorizon } from '../../src/index.ts'

/** Lignes de campagne avec l'horizon de huit trimestres (la requête de l'application les assemble de même). */
export const lignesHorizon = (exercice: ExerciceType = exercice2027(), initiatives: readonly Initiative[] = initiatives2027(), lots: Readonly<Record<string, number>> = {}): LigneHorizon[] => {
  const lignes = lignesCampagne(exercice, initiatives, lots)
  return lignes.map((l, k) => ligneHorizon(l, initiatives[k] as Initiative, contexteMontants(exercice, l.portefeuille, (initiatives[k] as Initiative).equipe)))
}

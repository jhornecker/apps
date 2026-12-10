import type { BlocCampagneApi, RoadmapBudgetApi, RoadmapCampagneApi, RoadmapCapacitaireApi, SerieChargeApi } from '~/utils/roadmap-campagne'

/**
 * Roadmaps fictives de la campagne T1 2027 (UX-E04-F18), cohérentes avec les règles du serveur (application/tests/roadmap-campagne-planifier.test.ts) :
 * Digital, INI-001 (600 k€) et INI-006 (450 k€) retenues en T1, INI-015 projetée à placer en T2 ; capacitaire 17,5 ETP pour 16 (arrondi au demi-ETP supérieur).
 */
export const HORIZON = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']

export const bloc = (initiative: string, surcharge: Partial<BlocCampagneApi> = {}): BlocCampagneApi => ({
  initiative, titre: `Titre ${initiative}`, portefeuille: 'digital', priorite: 'p1', reliquat: false, datee: true, etalee: false, ajustee: false, debut: '2027-T1', fin: '2027-T2', colonne: 0, etendue: 2, coupeAvant: false, coupeApres: false,
  buildExercice: 600_000, totalExercice: 600_000, coutTotalAlloue: 600_000, coutTotalDemande: 600_000, report: 0, chargeInterneJhExercice: 120, dependancesNonTenues: [], annotation: null, empreinte: `emp-${initiative}`, deplacable: true, retenue: true, ...surcharge,
})
export const CAMPAGNE_T1 = { campagne: 'EXE-2027-T1', nature: 'periode' as const, trimestres: ['2027-T1'], portefeuilles: ['digital'] }
export const frise = (): RoadmapCampagneApi => ({
  exercice: 'EXE-2027', trimestres: HORIZON, campagne: CAMPAGNE_T1,
  bandes: [{
    portefeuille: 'digital', aPlacer: 1, sansDate: 0,
    entete: { initiatives: 3, enveloppe: 6_000_000, engage: 1_050_000, projete: 300_000, atterrissage: 6_200_000, ecart: 200_000 },
    blocs: [
      bloc('INI-001', { etendue: 1, fin: '2027-T1', annotation: 'À revoir', dependancesNonTenues: ['INI-012'] }),
      bloc('INI-006', { etendue: 1, fin: '2027-T1', priorite: 'p2', buildExercice: 450_000 }),
      bloc('INI-015', { datee: false, retenue: false, colonne: 1, etendue: 1, debut: '2027-T2', fin: '2027-T2', buildExercice: 300_000 }),
    ],
  }],
})

/**
 * Vue Budget, tirée des règles du serveur (`lireRoadmapBudget`) : en T1, Digital 1 050 k€ (INI-001 600, INI-006 450) et Finance 600 k€ (INI-030), retenues ;
 * repère de chaque trimestre de l'exercice = base Digital 1 500 + base Finance 400 = 1 900 k€ ; écart = total − repère. Annuelle : INI-015 projetée,
 * 300 k€ en T2, en segment clair et dans le total. Lecture : pic T1 1 650 ; moyenne des quatre trimestres de l'exercice, projetées comprises
 * (période : 1 650 / 4 = 412 500 ; annuelle : 1 950 / 4 = 487 500) ; rien d'engagé sur 2028.
 */
const K = 1_000
const T1 = { digital: 1_050 * K, finance: 600 * K }
const BASE = { digital: 1_500 * K, finance: 400 * K }
const REPERE = BASE.digital + BASE.finance
const PROJETE_T2 = 300 * K
export const casesDigital = [0, 1, 2, 3].map((i) => ({ montant: i === 0 ? T1.digital : 0, reference: BASE.digital, depasse: false }))
const casesFinance = [0, 1, 2, 3].map((i) => ({ montant: i === 0 ? T1.finance : 0, reference: BASE.finance, depasse: i === 0 && T1.finance > BASE.finance }))
const casesTotal = [0, 1, 2, 3].map((i) => ({ montant: i === 0 ? T1.digital + T1.finance : 0, reference: REPERE, depasse: false }))
export const budget = (annuelle = false): RoadmapBudgetApi => {
  const projete = (i: number): number => (annuelle && i === 1 ? PROJETE_T2 : 0)
  const total = (i: number): number => (i === 0 ? T1.digital + T1.finance : 0) + projete(i)
  const reference = (i: number): number | null => (i < 4 ? REPERE : null)
  return {
    exercice: 'EXE-2027',
    campagne: annuelle ? { campagne: 'EXE-2027-A', nature: 'annuelle', trimestres: ['2027-T1', '2027-T2', '2027-T3', '2027-T4'], portefeuilles: [] } : CAMPAGNE_T1,
    trimestres: HORIZON.map((q, i) => ({
      trimestre: q, dansExercice: i < 4,
      segments: [
        { cle: 'p-digital', genre: 'portefeuille' as const, portefeuille: 'digital', teinte: 1, valeur: i === 0 ? T1.digital : 0 },
        { cle: 'r-digital', genre: 'reliquats' as const, portefeuille: 'digital', teinte: 1, valeur: 0 },
        ...(annuelle ? [{ cle: 'j-digital', genre: 'projetees' as const, portefeuille: 'digital', teinte: 1, valeur: projete(i) }] : []),
        { cle: 'p-finance', genre: 'portefeuille' as const, portefeuille: 'finance', teinte: 2, valeur: i === 0 ? T1.finance : 0 },
        { cle: 'r-finance', genre: 'reliquats' as const, portefeuille: 'finance', teinte: 2, valeur: 0 },
      ],
      runInduit: 0, total: total(i),
      infobulle: {
        total: total(i), reference: reference(i), ecart: i < 4 ? total(i) - REPERE : null, projete: annuelle ? projete(i) : null,
        groupes: i === 0
          ? [
              { portefeuille: 'digital', teinte: 1, valeur: T1.digital, lignes: [
                { initiative: 'INI-001', titre: 'Parcours client', valeur: 600 * K, reliquat: false, projetee: false, nature: null },
                { initiative: 'INI-006', titre: 'Espace adhérent', valeur: 450 * K, reliquat: false, projetee: false, nature: null },
              ] },
              { portefeuille: 'finance', teinte: 2, valeur: T1.finance, lignes: [{ initiative: 'INI-030', titre: 'Clôture comptable', valeur: T1.finance, reliquat: false, projetee: false, nature: null }] },
            ]
          : annuelle && i === 1 ? [{ portefeuille: 'digital', teinte: 1, valeur: PROJETE_T2, lignes: [{ initiative: 'INI-015', titre: 'Signature électronique', valeur: PROJETE_T2, reliquat: false, projetee: true, nature: null }] }] : [],
        global: [],
      },
    })),
    reperes: HORIZON.map((_, i) => reference(i)),
    legende: [{ portefeuille: 'digital', teinte: 1 }, { portefeuille: 'finance', teinte: 2 }],
    tableauTrimestres: {
      portefeuilles: [
        { portefeuille: 'digital', enveloppe: 6_000 * K, trimestres: casesDigital, total: T1.digital },
        { portefeuille: 'finance', enveloppe: 1_600 * K, trimestres: casesFinance, total: T1.finance },
      ],
      total: { portefeuille: null, enveloppe: 7_600 * K, trimestres: casesTotal, total: T1.digital + T1.finance },
    },
    lecture: { pic: { trimestre: '2027-T1', montant: T1.digital + T1.finance }, moyenne: (T1.digital + T1.finance + (annuelle ? PROJETE_T2 : 0)) / 4, engageSuivant: 0, anneeSuivante: 2028 },
  }
}

/**
 * Série de charge comme la rend le serveur (`seriesCharge`) : arrondi au demi-ETP supérieur, `excedent` = arrondi − capacité, `depasse` s'il est positif ;
 * `projete` (annuelle) à part du besoin des retenues ; `depasseAvecProjetees` : l'arrondi de besoin + projetées dépasse la capacité.
 */
const demi = (v: number): number => Math.ceil(v * 2) / 2
export const serie = (portefeuille: string | null, besoins: number[], capacite: number | null, projetes: number[] | null = null): SerieChargeApi => ({
  portefeuille, capaciteEtp: capacite,
  trimestres: HORIZON.map((q, i) => {
    const b = besoins[i] ?? 0
    const arrondi = demi(b)
    const projete = projetes === null ? null : (projetes[i] ?? 0)
    return {
      trimestre: q, besoin: b, arrondi, capaciteEtp: capacite, depasse: capacite !== null && arrondi > capacite, excedent: capacite === null ? null : arrondi - capacite, projete,
      depasseAvecProjetees: capacite !== null && demi(b + (projete ?? 0)) > capacite, variation: null,
    }
  }),
  stats: { pic: Math.max(...besoins.map(demi)) },
})
/**
 * Vue Capacitaire : Digital 17,5 ETP en T1 pour 16 (excédent 1,5). Annuelle : INI-015 projetée, 5 ETP en T2 (segment clair, hors besoin) ; T1 dépasse déjà,
 * T2 ne dépasse qu'avec les projetées si la capacité est de 4 (`capacite`). Écart de l'infobulle = total − capacité.
 */
export const capacitaire = (lisser = true, annuelle = false, capacite = 16): RoadmapCapacitaireApi => {
  const besoins = [17.5, 0, 0, 0, 0, 0, 0, 0]
  const projetes = annuelle ? [0, 5, 0, 0, 0, 0, 0, 0] : null
  const total = (i: number): number => (besoins[i] ?? 0) + (projetes?.[i] ?? 0)
  return {
    exercice: 'EXE-2027', campagne: annuelle ? { campagne: 'EXE-2027-A', nature: 'annuelle', trimestres: HORIZON.slice(0, 4), portefeuilles: [] } : CAMPAGNE_T1,
    series: [serie('digital', besoins, capacite, projetes)],
    legende: [{ portefeuille: 'digital', teinte: 1 }],
    barres: HORIZON.map((q, i) => ({
      trimestre: q,
      segments: [
        { cle: 'p-digital', genre: 'portefeuille' as const, portefeuille: 'digital', teinte: 1, valeur: besoins[i] ?? 0 },
        ...(projetes === null ? [] : [{ cle: 'j-digital', genre: 'projetees' as const, portefeuille: 'digital', teinte: 1, valeur: projetes[i] ?? 0 }]),
      ],
      infobulle: {
        total: total(i), reference: capacite, ecart: total(i) - capacite, projete: projetes === null ? null : (projetes[i] ?? 0),
        groupes: i === 0 ? [{ portefeuille: 'digital', teinte: 1, valeur: 17.5, lignes: [{ initiative: 'INI-001', titre: 'Parcours client', valeur: 10, reliquat: false, projetee: false, nature: null }, { initiative: 'INI-006', titre: 'Espace adhérent', valeur: 7.5, reliquat: false, projetee: false, nature: null }] }] : [],
        global: [],
      },
    })),
    total: serie(null, besoins, capacite, projetes),
    sansCompensation: besoins[0] !== undefined && demi(besoins[0]) > capacite ? [{ trimestre: '2027-T1', surcharges: ['digital'], sousCharges: [] }] : [],
    transverses: [{ code: 'architecture', pourcentage: 5, capaciteEtp: 1, charge: [0.875, 0, 0, 0, 0, 0, 0, 0], chargeArrondie: [1, 0, 0, 0, 0, 0, 0, 0], depasse: [false, false, false, false, false, false, false, false] }],
    plafondMonteePct: 20, droits: { lisser },
    // Pic et moyenne sur besoin + projetées, arrondis au demi-ETP : (17,5 + 5) / 4 = 5,625 → 6 ; sans projetées 17,5 / 4 = 4,375 → 4,5.
    lecture: { pic: { trimestre: '2027-T1', besoin: 17.5 }, moyenne: annuelle ? 6 : 4.5, engageSuivant: 0, anneeSuivante: 2028 },
  }
}
export const PROPOSITION = {
  proposition: { exercice: 'EXE-2027', decalages: [{ initiative: 'INI-002', de: '2027-T2', a: '2027-T3' }], avant: [serie('digital', [3, 4, 7, 7, 2, 1, 0, 0], 5)], apres: [serie('digital', [3, 3, 5, 5, 4, 1, 0, 0], 5)], restants: [{ portefeuille: 'finance', trimestres: ['2027-T1'], raison: 'aucun_candidat' }] },
  empreintes: { 'INI-002': 'emp-2' }, commentaire: 'Décaler INI-002 apaise le pic.', genereParAssistant: true,
}


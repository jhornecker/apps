import type { BlocCampagneApi, RoadmapBudgetApi, RoadmapCampagneApi, RoadmapCapacitaireApi, SerieChargeApi } from '~/utils/roadmap-campagne'

/**
 * Roadmaps fictives de la campagne T1 2027 (UX-E04-F18), cohérentes avec les règles du serveur : Digital, INI-001 (600 k€) et INI-006 (450 k€) retenues en T1,
 * INI-015 projetée à placer en T2 ; tableau par trimestre 1 050 / 1 500 k€ ; capacitaire 17,5 ETP pour 16 (arrondi au demi-ETP supérieur).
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

export const casesDigital = [{ montant: 1_050_000, reference: 1_500_000, depasse: false }, { montant: 0, reference: 1_500_000, depasse: false }, { montant: 0, reference: 1_500_000, depasse: false }, { montant: 0, reference: 1_500_000, depasse: false }]
export const budget = (annuelle = false): RoadmapBudgetApi => ({
  exercice: 'EXE-2027',
  campagne: annuelle ? { campagne: 'EXE-2027-A', nature: 'annuelle', trimestres: ['2027-T1', '2027-T2', '2027-T3', '2027-T4'], portefeuilles: [] } : CAMPAGNE_T1,
  trimestres: HORIZON.map((q, i) => ({
    trimestre: q, dansExercice: i < 4,
    segments: [
      { cle: 'p-digital', genre: 'portefeuille' as const, portefeuille: 'digital', teinte: 1, valeur: i === 0 ? 1_050_000 : 0 },
      { cle: 'r-digital', genre: 'reliquats' as const, portefeuille: 'digital', teinte: 1, valeur: 0 },
      ...(annuelle ? [{ cle: 'j-digital', genre: 'projetees' as const, portefeuille: 'digital', teinte: 1, valeur: i === 1 ? 300_000 : 0 }] : []),
    ],
    runInduit: 0, total: i === 0 ? 1_050_000 : annuelle && i === 1 ? 300_000 : 0,
    infobulle: {
      total: i === 0 ? 1_050_000 : 0, reference: i < 4 ? 1_500_000 : null, ecart: i < 4 ? -450_000 : null, projete: annuelle ? (i === 1 ? 300_000 : 0) : null,
      groupes: i === 0 ? [{ portefeuille: 'digital', teinte: 1, valeur: 1_050_000, lignes: [
        { initiative: 'INI-001', titre: 'Parcours client', valeur: 600_000, reliquat: false, projetee: false, nature: null },
        { initiative: 'INI-006', titre: 'Espace adhérent', valeur: 450_000, reliquat: false, projetee: false, nature: null },
      ] }] : [],
      global: [],
    },
  })),
  repere: null,
  reperes: HORIZON.map((_, i) => (i < 4 ? 1_500_000 : null)),
  legende: [{ portefeuille: 'digital', teinte: 1 }],
  indicateurs: { budgetProjets: 6_000_000, projete: 1_050_000, ecart: 4_950_000, runInduit: 0, engageSuivant: 0 },
  tableau: [],
  suivant: { engages: [], runBasculant: [] },
  capexOpex: { capex: 0, opex: 0, interne: 0, externe: 0, accompagnement: 0, run: 0 },
  tableauTrimestres: {
    portefeuilles: [{ portefeuille: 'digital', enveloppe: 6_000_000, trimestres: casesDigital, total: 1_050_000 }, { portefeuille: 'finance', enveloppe: 2_000_000, trimestres: casesDigital.map((c) => ({ ...c, montant: c.montant === 0 ? 0 : 600_000, reference: 400_000, depasse: c.montant !== 0 })), total: 600_000 }],
    total: { portefeuille: null, enveloppe: 8_000_000, trimestres: casesDigital.map((c) => ({ ...c, montant: c.montant === 0 ? 0 : 1_650_000, reference: 1_900_000 })), total: 1_650_000 },
  },
  lecture: { pic: { trimestre: '2027-T1', montant: 1_050_000 }, moyenne: 262_500, engageSuivant: 0 },
})

export const serie = (portefeuille: string | null, besoins: number[], capacite: number | null): SerieChargeApi => ({
  portefeuille, capaciteEtp: capacite,
  trimestres: HORIZON.map((q, i) => {
    const b = besoins[i] ?? 0
    const arrondi = Math.ceil(b * 2) / 2
    return { trimestre: q, besoin: b, arrondi, depasse: capacite !== null && arrondi > capacite, variation: null }
  }),
  stats: { moyenne: 4, pic: 7, ratioPicMoyenne: 1.75, trimestresAuDessus: 1, plusForteMontee: 3, plusForteDescente: -2, etpTemporaires: 1.5, coutDuPic: 120_000, pente: 0.2, tendance: 'croissance', conseil: 'renfort_temporaire' },
})
export const capacitaire = (lisser = true): RoadmapCapacitaireApi => ({
  exercice: 'EXE-2027', selection: null, campagne: CAMPAGNE_T1,
  series: [serie('digital', [17.5, 0, 0, 0, 0, 0, 0, 0], 16)],
  legende: [{ portefeuille: 'digital', teinte: 1 }],
  barres: HORIZON.map((q, i) => ({
    trimestre: q,
    segments: [{ cle: 'p-digital', genre: 'portefeuille' as const, portefeuille: 'digital', teinte: 1, valeur: i === 0 ? 17.5 : 0 }],
    infobulle: {
      total: i === 0 ? 17.5 : 0, reference: 16, ecart: i === 0 ? -1.5 : 16, projete: null,
      groupes: i === 0 ? [{ portefeuille: 'digital', teinte: 1, valeur: 17.5, lignes: [{ initiative: 'INI-001', titre: 'Parcours client', valeur: 10, reliquat: false, projetee: false, nature: null }, { initiative: 'INI-006', titre: 'Espace adhérent', valeur: 7.5, reliquat: false, projetee: false, nature: null }] }] : [],
      global: [],
    },
  })),
  total: serie(null, [17.5, 0, 0, 0, 0, 0, 0, 0], 16),
  sansCompensation: [{ trimestre: '2027-T1', surcharges: ['digital'], sousCharges: [] }],
  transverses: [{ code: 'architecture', pourcentage: 5, capaciteEtp: 1, charge: [0.875, 0, 0, 0, 0, 0, 0, 0], chargeArrondie: [1, 0, 0, 0, 0, 0, 0, 0], depasse: [false, false, false, false, false, false, false, false] }],
  plafondMonteePct: 20, droits: { lisser },
  lecture: { pic: { trimestre: '2027-T1', besoin: 17.5 }, moyenne: 4.5, engageSuivant: 0 },
})
export const PROPOSITION = {
  proposition: { exercice: 'EXE-2027', decalages: [{ initiative: 'INI-002', de: '2027-T2', a: '2027-T3' }], avant: [serie('digital', [3, 4, 7, 7, 2, 1, 0, 0], 5)], apres: [serie('digital', [3, 3, 5, 5, 4, 1, 0, 0], 5)], restants: [{ portefeuille: 'finance', trimestres: ['2027-T1'], raison: 'aucun_candidat' }] },
  empreintes: { 'INI-002': 'emp-2' }, commentaire: 'Décaler INI-002 apaise le pic.', genereParAssistant: true,
}


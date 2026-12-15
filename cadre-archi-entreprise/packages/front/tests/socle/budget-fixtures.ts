import type { SynthesesCampagnesApi } from '~/utils/exercice-campagnes'
import type { ComplementsInitiativeApi, LectureExerciceApi, LignePortefeuilleApi, LectureMontantsInitiativeApi, ResumeExerciceApi, SousEnveloppeApi } from '~/utils/budget'

/**
 * Réponses de l'API conformes au seed (exercice 2027 : enveloppe 7,2 M€, charges fixes 4,1 M€, reliquats 895 k€, disponible 2,21 M€,
 * réserve 305 k€, capacité 22 ETP ; initiative INI-012 : coût total 664 k€). Ce sont les chiffres que le serveur annonce : le front
 * les affiche, il ne les recalcule pas.
 */
const K = 1_000

const PORTEFEUILLES = [
  { p: 'digital', env: 900, run: 60, dem: 1_180, tj: 700, etp: 9, jh: 1_800, jht: 450, eur: 1_260, ref: 900, conso: { niveau: 'depasse', pourcent: 131, ecart: 280 } },
  { p: 'finance', env: 400, run: 20, dem: 350, tj: 650, etp: 4, jh: 800, jht: 200, eur: 520, ref: 400, conso: { niveau: 'ok', pourcent: 88, ecart: 0 } },
  { p: 'data', env: 600, run: 35, dem: 590, tj: 750, etp: 6, jh: 1_200, jht: 300, eur: 900, ref: 600, conso: { niveau: 'attention', pourcent: 98, ecart: 0 } },
  { p: 'socle', env: null as number | null, run: 0, dem: 240, tj: 700, etp: 3, jh: 600, jht: 150, eur: 420, ref: 305, conso: { niveau: 'ok', pourcent: 79, ecart: 0 } },
] as const
const FONCTIONS = [
  { code: 'architecture', pct: 5, pool: 2, charge: 0.84 },
  { code: 'securite', pct: 3, pool: 1, charge: 0.51 },
  { code: 'devops', pct: 5, pool: 0.5, charge: 0.84 },
  { code: 'production', pct: 5, pool: 2, charge: 0.84 },
  { code: 'data', pct: 3, pool: 1, charge: 0.51 },
  { code: 'pmo', pct: 2, pool: 1, charge: 0.34 },
] as const

export const LIBELLES_PORTEFEUILLES: Readonly<Record<string, string>> = { digital: 'Digital', finance: 'Finance', data: 'Data', socle: 'Socle' }

export const RESUME_EXERCICE: ResumeExerciceApi = { id: 'EXE-2027', titre: 'Budget 2027', annee: 2027, debutMois: 1, statut: 'ouvert' }

/** TJM résolus par le serveur (UX-E34) : le global (interne 700, externe 820), sauf Finance et Data qui ont leur propre interne. */
const tjmDe = (portefeuille: string, interne: number): LignePortefeuilleApi['tjm'] => ({
  interne: { valeur: interne, origine: portefeuille === 'finance' || portefeuille === 'data' ? 'portefeuille' : 'global' },
  externe: { valeur: 820, origine: 'global' },
})

export const exercice2027 = (opts: { capacite: boolean; modifiable?: boolean } = { capacite: true }): LectureExerciceApi => {
  const etp = opts.capacite
  return {
    empreinte: 'emp-exe',
    modifiable: opts.modifiable ?? true,
    reprise: null,
    peutPasser: false,
    tjm: { fige: false, raison: null, le: null, global: { interne: 700, externe: 820 }, parametrage: { interne: 700, externe: 820 }, peutHeriter: true },
    exercice: {
      id: 'EXE-2027', type: 'exercice', statut: 'ouvert', annee: 2027, debutMois: 1, titre: 'Budget 2027', enveloppe: 7_200 * K, fraisStructure: 1_500 * K, runExistant: 2_600 * K,
      joursProductifsEtpAn: 200, accompagnementExternePct: 15, plafondMonteeChargePct: 20, coutIntegrationEtpJours: 20,
      portefeuilles: PORTEFEUILLES.map((x) => ({ portefeuille: x.p, enveloppe: x.env === null ? null : x.env * K })),
      transverses: FONCTIONS.map((x) => ({ code: x.code, libelle: null, pourcentage: x.pct, capaciteEtp: etp ? x.pool : null, active: true })),
    },
    synthese: {
      detail: { enveloppe: 7_200 * K, fraisStructure: 1_500 * K, runExistant: 2_600 * K, reliquatsEngages: 895 * K, disponible: 2_205 * K },
      sommeEnveloppes: 1_900 * K,
      reserve: 305 * K,
      portefeuilles: PORTEFEUILLES.map((x) => ({
        portefeuille: x.p, enveloppe: x.env === null ? null : x.env * K, surReserve: x.env === null, reference: x.ref * K, runNouveau: x.run * K, referenceApresRun: (x.ref - x.run) * K,
        tjEffectif: x.tj, tjm: tjmDe(x.p, x.tj), capaciteEtp: etp ? x.etp : null, reliquatsEngages: 0,
      })),
      transversesActives: [],
      joursProductifsTrimestre: 50,
      trimestres: ['2027-T1', '2027-T2', '2027-T3', '2027-T4'],
      alertes: [],
    },
    complements: {
      reliquatsInitiatives: 2, chargesFixes: 4_100 * K, disponibleParMois: 183_750, demande: 2_360 * K, runNouveau: 115 * K,
      portefeuilles: Object.fromEntries(PORTEFEUILLES.map((x) => [x.p, {
        demande: x.dem * K,
        consommation: { niveau: x.conso.niveau, pourcent: x.conso.pourcent, ecart: x.conso.ecart * K },
        ...(etp ? { capaciteJh: x.jh, capaciteJhTrimestre: x.jht, capaciteEuros: x.eur * K } : {}),
      }])) as LectureExerciceApi['complements']['portefeuilles'],
      ...(etp ? { capacite: { etp: 22, jh: 4_400, jhTrimestre: 1_100, euros: 3_100 * K } } : {}),
      transverses: {
        pourcentage: 23,
        ...(etp ? { poolEtp: 7.5, chargeEtp: 3.88 } : {}),
        parFonction: Object.fromEntries(FONCTIONS.map((x) => [x.code, etp ? { chargeEtp: x.charge, depasse: x.code === 'devops' } : {}])),
      },
    },
  }
}

export const SOUS_ENVELOPPES: readonly SousEnveloppeApi[] = [
  { libelle: 'Développement du portail', montant: 400 * K, nature: 'capex', source: 'interne' },
  { libelle: 'Paramétrage de la plateforme', montant: 80 * K, nature: 'capex', source: 'interne' },
  { libelle: 'Intégrateur (lot front)', montant: 120 * K, nature: 'capex', source: 'externe' },
  { libelle: 'Licences SaaS pendant le build', montant: 40 * K, nature: 'opex', source: 'externe' },
]
export const RUN_INI = { annuel: 45 * K, debut: 'livraison', nature: 'licences' } as const

/** Objet INI-012 tel que la fiche le rend (`GET /objets/INI-012`). */
export const FICHE_INI = {
  objet: {
    id: 'INI-012', type: 'initiative', portefeuille: 'digital', sousEnveloppes: SOUS_ENVELOPPES, run: RUN_INI, demarrage: '2027-T3', dureeTrimestres: 4, dateSouhaitee: '2027-T2',
    transversesPct: { securite: 5 },
  },
}

const trimestres = (capacite: boolean) =>
  ['2027-T1', '2027-T2', '2027-T3', '2027-T4'].map((trimestre, i) => ({
    trimestre, build: i >= 2 ? 166 * K : 0, run: 0, total: i >= 2 ? 166 * K : 0, chargeInterneEuros: i >= 2 ? 126 * K : 0, chargeInterneJh: i >= 2 ? 180 : 0,
    ...(capacite ? { chargeInterneEtp: i >= 2 ? 3.6 : 0 } : {}), transverses: [],
  }))

/** INI-012 : 664 k€ (480 interne + 160 externe + 24 d'accompagnement), 4 trimestres depuis 2027-T3, run 45 k€/an dès 2028-T3. */
export const montantsIni012 = (opts: { capacite: boolean; droits?: { chiffrer: boolean; statuer: boolean } } = { capacite: true }): LectureMontantsInitiativeApi => ({
  empreinte: 'emp-ini',
  montants: {
    initiative: 'INI-012', chiffree: true, provisoire: false, debutEffectif: '2027-T3', dureeReference: 4, dureeEffective: 4, etalee: false, finEffective: '2028-T2', debutRun: '2028-T3',
    coutSaisi: 640 * K, accompagnement: { demande: 24 * K, alloue: 24 * K, nature: 'capex' }, coutTotalDemande: 664 * K, coutTotalAlloue: 664 * K, reduction: 0,
    sousEnveloppesAllouees: SOUS_ENVELOPPES, partAnterieure: 0, buildExercice: 332 * K, report: 332 * K, runExercice: 0, totalExercice: 332 * K,
    compositionExercice: { interne: 252 * K, externe: 80 * K, accompagnement: 12 * K, capex: 312 * K, opex: 20 * K, chargeInterneEuros: 252 * K },
    phasage: ['2027-T3', '2027-T4', '2028-T1', '2028-T2'].map((trimestre) => ({ trimestre, build: 166 * K })),
    trimestresExercice: trimestres(opts.capacite),
    statutBudget: 'qualifiee', alertes: [],
  },
  complements: {
    tj: 700, tjOrigine: 'global', tjTransverse: 700, joursProductifsTrimestre: 50, accompagnementPct: 15,
    composition: { interne: 480 * K, externe: 160 * K, accompagnement: 24 * K, capex: 624 * K, opex: 40 * K },
    partsExercice: { sousEnveloppes: [200 * K, 40 * K, 60 * K, 20 * K], accompagnement: 12 * K },
    chargeInterne: { euros: 504 * K, jh: 720 },
    transverses: [['architecture', 5, 33, 47, false], ['securite', 5, 33, 47, true], ['devops', 5, 33, 47, false], ['production', 5, 33, 47, false], ['data', 3, 20, 28, false], ['pmo', 2, 13, 19, false]]
      .map(([code, pourcentage, e, jh, surcharge]) => ({ code: code as string, pourcentage: pourcentage as number, surcharge: surcharge as boolean, euros: (e as number) * K, jh: jh as number })),
    transversesAffichees: [
      { codes: ['architecture'], pourcentage: 5, surcharge: false, euros: 33 * K, jh: 47 },
      { codes: ['securite'], pourcentage: 5, surcharge: true, euros: 33 * K, jh: 47 },
      { codes: ['devops', 'production', 'data', 'pmo'], pourcentage: 15, surcharge: false, euros: 100 * K, jh: 143 },
    ],
    totalTransverses: { pourcentage: 25, euros: 166 * K, jh: 237 },
    phasage: {
      trimestres: [
        ...['2027-T1', '2027-T2'].map((trimestre) => ({ trimestre, dansExercice: true, build: 0, run: 0 })),
        ...['2027-T3', '2027-T4'].map((trimestre) => ({ trimestre, dansExercice: true, build: 166 * K, run: 0 })),
        ...['2028-T1', '2028-T2'].map((trimestre) => ({ trimestre, dansExercice: false, build: 166 * K, run: 0 })),
        ...['2028-T3', '2028-T4'].map((trimestre) => ({ trimestre, dansExercice: false, build: 0, run: 11_250 })),
      ],
      parTrimestre: 166 * K,
      bornes: { exercice: { debut: '2027-T3', fin: '2027-T4' }, report: { debut: '2028-T1', fin: '2028-T2' } },
    },
    chargeExercice: { jh: 360, pic: { jh: 180, ...(opts.capacite ? { etp: 3.6 } : {}) } },
    droits: opts.droits ?? { chiffrer: true, statuer: true },
    // Tableau des sous-enveloppes (F20) : 664 = 624 + 40 = (480 + 24) + 160, réparti 0 / 332 / 332.
    tableau: [
      { ligne: 'capex', total: 624 * K, anterieur: 0, exercice: 312 * K, report: 312 * K }, { ligne: 'opex', total: 40 * K, anterieur: 0, exercice: 20 * K, report: 20 * K },
      { ligne: 'total_nature', total: 664 * K, anterieur: 0, exercice: 332 * K, report: 332 * K }, { ligne: 'interne', total: 504 * K, anterieur: 0, exercice: 252 * K, report: 252 * K },
      { ligne: 'externe', total: 160 * K, anterieur: 0, exercice: 80 * K, report: 80 * K }, { ligne: 'total_realisation', total: 664 * K, anterieur: 0, exercice: 332 * K, report: 332 * K },
      { ligne: 'accompagnement', total: 24 * K, anterieur: 0, exercice: 12 * K, report: 12 * K },
    ],
  } satisfies ComplementsInitiativeApi,
})

/** Synthèses des campagnes d'un exercice sans campagne (onglet « Exercice et campagnes », F16) : la page s'ouvre sur cet onglet. */
export const synthesesSansCampagne = (): SynthesesCampagnesApi => ({
  exercice: 'EXE-2027', disponible: 2_205 * K, campagnes: [], budget: { disponible: 2_205 * K, enveloppes: 0, retenu: 0, projete: 0, arbitre: 0, ecart: { etat: 'dedans', depassement: 0, reste: 2_205 * K }, portefeuilles: [], portefeuillesEnDepassement: 0, nonRetenues: 0, entete: { initiatives: 0, enveloppe: null, engage: 0, projete: 0, atterrissage: 0, ecart: null } },
  atterrissage: { disponible: 2_205 * K, engage: 0, restant: 1_900 * K, sansEnveloppe: 0, reserve: 305 * K, reserveComptee: 305 * K, total: 2_205 * K, ecart: 0, ecartPart: 0, projection: 0 },
  aOuvrir: [], portefeuilles: [], dernierTraite: 0, ordre: [],
})

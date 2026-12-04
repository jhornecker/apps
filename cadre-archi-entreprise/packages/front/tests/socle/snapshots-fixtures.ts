import type { ArbitrageBudgetaireApi, ComparaisonBudgetApi, ListeSnapshotsApi, LigneArbitrageApi, PrevisualisationActeApi, PrevisualisationRestaurationApi, ResumeSnapshotApi } from '~/utils/budget'
import type { HistoriqueExerciceApi } from '~/utils/historique'

/**
 * Réponses de l'API conformes à la maquette 32 (exercice 2027) : quatre snapshots dont un acté et un officiel, la comparaison du premier
 * à la version courante (transfert Data → Digital, réduction, priorité, étalement, initiative créée après la photo). Ce sont les chiffres
 * que le serveur annonce : le front les affiche, il ne les recalcule pas.
 */
const K = 1_000

export const SNAP_TRAVAIL: ResumeSnapshotApi = {
  id: 'CLI-2027-03', nom: 'Avant council du 12/01', nature: 'manuel', officiel: false, restaure: null, horodatage: '2027-01-08T18:42:00.000Z', auteur: 'j.hornecker',
  ageJours: 2, nbInitiatives: 14, acte: null, restaurable: true, actable: true,
}
export const SNAP_AUTO: ResumeSnapshotApi = {
  id: 'CLI-2027-02', nom: 'Arbitrage comité de décembre', nature: 'avant_restauration', officiel: false, restaure: 'CLI-2026-02', horodatage: '2027-01-06T10:15:00.000Z', auteur: 'c.lemaire',
  ageJours: 4, nbInitiatives: 12, acte: null, restaurable: true, actable: false,
}
export const SNAP_ACTE: ResumeSnapshotApi = {
  id: 'CLI-2026-02', nom: 'Arbitrage comité de décembre', nature: 'manuel', officiel: false, restaure: null, horodatage: '2026-12-18T09:00:00.000Z', auteur: 'j.hornecker',
  ageJours: 23, nbInitiatives: 11, acte: { decision: 'DEC-214', titre: 'Arbitrage budget 2027 — comité de décembre' }, restaurable: true, actable: false,
}
export const SNAP_OFFICIEL: ResumeSnapshotApi = {
  id: 'CLI-2026-01', nom: 'Ouverture de l\'exercice', nature: 'ouverture_exercice', officiel: true, restaure: null, horodatage: '2026-12-04T08:00:00.000Z', auteur: 'system',
  ageJours: 37, nbInitiatives: 0, acte: null, restaurable: false, actable: false,
}

export const LISTE_SNAPSHOTS = (surcharges: Partial<ListeSnapshotsApi> = {}): ListeSnapshotsApi => ({
  snapshots: [SNAP_TRAVAIL, SNAP_AUTO, SNAP_ACTE, SNAP_OFFICIEL], dernier: 'CLI-2027-03', depuisDernierSnapshot: 5, ...surcharges,
})

export const COMPARAISON: ComparaisonBudgetApi = {
  ecarts: [
    { portee: 'portefeuille', portefeuille: 'digital', champ: 'enveloppe', avant: 900 * K, apres: 950 * K },
    { portee: 'portefeuille', portefeuille: 'data', champ: 'enveloppe', avant: 600 * K, apres: 550 * K },
    { portee: 'initiative', initiative: 'INI-009', titre: 'Facturation électronique', champ: 'buildExercice', avant: 730 * K, apres: 584 * K },
    { portee: 'initiative', initiative: 'INI-021', titre: 'Data platform', champ: 'coutTotalAlloue', avant: 1_000 * K, apres: 800 * K },
    { portee: 'initiative', initiative: 'INI-014', titre: 'Refonte CRM', champ: 'priorite', avant: 'p2', apres: 'p1' },
  ],
  apresLaPhoto: [{ id: 'INI-031', titre: 'Chatbot RH' }],
  sortiesDeLaCampagne: [],
  synthese: { enveloppesModifiees: 2, initiativesModifiees: 3, buildExerciceAvant: 2_410 * K, buildExerciceApres: 2_064 * K },
}

export const APERCU_RESTAURATION: PrevisualisationRestaurationApi = {
  snapshot: SNAP_TRAVAIL, enveloppes: 2, initiatives: 3, apresLaPhoto: [{ id: 'INI-031', titre: 'Chatbot RH' }], ignorees: [], prioritesConservees: [],
  alertes: [{ code: 'modifie_par_d_autres', nombre: 2, auteurs: ['c.lemaire'], objets: ['EXE-2027', 'INI-021'] }],
}

export const ARBITRAGE: ArbitrageBudgetaireApi = {
  exercice: 'EXE-2027', snapshot: 'CLI-2027-03', depuis: 'CLI-2026-02',
  comparaison: { ...COMPARAISON, synthese: { enveloppesModifiees: 2, initiativesModifiees: 7, buildExerciceAvant: 2_454 * K, buildExerciceApres: 2_064 * K } },
}

export const PREVISUALISATION_ACTE: PrevisualisationActeApi = {
  snapshot: SNAP_TRAVAIL,
  reference: { id: 'CLI-2026-02', nom: 'Arbitrage comité de décembre', officiel: false, decision: 'DEC-214' },
  comparaison: ARBITRAGE.comparaison,
}

export const ARBITRAGES: readonly LigneArbitrageApi[] = [
  {
    decision: 'DEC-214', titre: 'Arbitrage budget 2027 — comité de décembre', statut: 'acceptee', seance: { id: 'INS-0042', titre: 'Comité d\'investissement', date: '2026-12-18' },
    snapshot: { id: 'CLI-2026-02', nom: 'Arbitrage comité de décembre', officiel: false }, synthese: { enveloppesModifiees: 3, initiativesModifiees: 11, buildExerciceAvant: 2_830 * K, buildExerciceApres: 2_410 * K },
  },
  {
    decision: 'DEC-198', titre: 'Ouverture de l\'exercice 2027', statut: 'acceptee', seance: null,
    snapshot: { id: 'CLI-2026-01', nom: 'Ouverture de l\'exercice', officiel: true }, synthese: { enveloppesModifiees: 4, initiativesModifiees: 0, buildExerciceAvant: 0, buildExerciceApres: 0 },
  },
]

export const HISTORIQUE_EXERCICE: HistoriqueExerciceApi = {
  lignes: [
    { instant: '2027-01-10T09:12:00.000Z', auteur: 'c.lemaire', horsApplication: false, objet: 'EXE-2027', typeObjet: 'exercice', champ: 'enveloppe', cle: 'data', avant: 600 * K, apres: 550 * K, note: { action: 'definirParametresPortefeuilleExercice', motif: 'transfert vers Digital', snapshot: null } },
    { instant: '2027-01-10T09:11:00.000Z', auteur: 'c.lemaire', horsApplication: false, objet: 'EXE-2027', typeObjet: 'exercice', champ: 'enveloppe', cle: 'digital', avant: 900 * K, apres: 950 * K, note: { action: 'definirParametresPortefeuilleExercice', motif: 'transfert depuis Data', snapshot: null } },
    { instant: '2027-01-09T17:30:00.000Z', auteur: 'c.lemaire', horsApplication: false, objet: 'INI-021', typeObjet: 'initiative', champ: 'coutTotalAlloue', cle: null, avant: 1_000 * K, apres: 800 * K, note: { action: 'definirSousEnveloppes', motif: 'Lot 3 décalé en 2028', snapshot: null } },
    { instant: '2027-01-09T16:20:00.000Z', auteur: 'j.hornecker', horsApplication: false, objet: 'INI-014', typeObjet: 'initiative', champ: 'priorite', cle: null, avant: 'p2', apres: 'p1', note: { action: 'definirPriorite', motif: null, snapshot: null } },
    { instant: '2027-01-09T11:04:00.000Z', auteur: 'j.hornecker', horsApplication: false, objet: 'INI-009', typeObjet: 'initiative', champ: 'etalement', cle: null, avant: 730 * K, apres: 584 * K, note: { action: 'definirSousEnveloppes', motif: null, snapshot: null } },
    { instant: '2027-01-06T10:15:40.000Z', auteur: 'c.lemaire', horsApplication: false, objet: 'INI-014', typeObjet: 'initiative', champ: 'priorite', cle: null, avant: 'p1', apres: 'p2', note: { action: 'restaurerSnapshot', motif: null, snapshot: 'CLI-2026-02' } },
    { instant: '2027-01-06T10:15:00.000Z', auteur: 'c.lemaire', horsApplication: false, objet: 'EXE-2027', typeObjet: 'exercice', champ: 'enveloppe', cle: null, avant: 7_000 * K, apres: 7_200 * K, note: { action: 'restaurerSnapshot', motif: null, snapshot: 'CLI-2026-02' } },
  ],
  total: 7,
  depuisDernierSnapshot: 5,
  reperes: [{ snapshot: 'CLI-2027-03', motif: 'Avant council du 12/01', instant: '2027-01-08T18:42:00.000Z' }],
  titres: { 'EXE-2027': 'Budget 2027', 'INI-021': 'Data platform', 'INI-014': 'Refonte CRM', 'INI-009': 'Facturation électronique' },
}

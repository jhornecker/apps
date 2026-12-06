import type { BandeauCampagneApi, CapaciteTrimestreApi, LigneEnveloppeApi } from '~/utils/campagne'
import type { BlocGrilleApi, GrilleApi, LigneGrilleApi } from '~/utils/grille'

/**
 * Réponses de l'API de la campagne 2027, aux chiffres du LLD F08 § 4 (en euros) : enveloppe 7 200, reliquats 895, disponible 2 205, ferme
 * 2 225,75, avec « à placer » 5 076,25, réserve 305 ; FIN dépasse sa capacité en T1 et T2 alors que le total la tient en T1. Le front affiche ces
 * chiffres, il ne les recalcule pas.
 */
const K = 1_000
const trimestres = ['2027-T1', '2027-T2', '2027-T3', '2027-T4']
const cap = (valeurs: readonly [number, number][], capacite: number | null, en: readonly string[] = []): CapaciteTrimestreApi[] =>
  valeurs.map(([etpDatees, etpTous], i) => ({ trimestre: trimestres[i] ?? '', etpDatees, etpTous, capaciteEtp: capacite, depasse: capacite !== null && etpDatees > capacite, portefeuillesEnDepassement: i < en.length ? ['finance'] : [] }))
const ligneEnveloppe = (p: Partial<LigneEnveloppeApi> & { portefeuille: string }): LigneEnveloppeApi => ({
  enveloppe: null, surReserve: false, reference: null, total: 0, ferme: 0, provisoire: 0, report: 0, ecart: null, capacite: null, ...p,
})

export const bandeau = (opts: { capacite?: boolean; clos?: boolean; modifications?: number; sommeEnveloppes?: number } = {}): BandeauCampagneApi => {
  const avec = opts.capacite !== false
  const somme = opts.sommeEnveloppes ?? 1_900 * K
  return {
    statut: opts.clos === true ? 'clos' : 'ouvert',
    edition: { modifications: opts.modifications ?? 3, dernierSnapshot: { id: 'CLI-2027-01', nom: 'Avant le comité' }, peutPrendre: opts.clos !== true },
    synthese: {
      exercice: 'EXE-2027', annee: 2027, trimestres, enveloppe: 7_200 * K, fraisStructure: 1_500 * K, runExistant: 2_600 * K, reliquats: 895 * K, disponible: 2_205 * K,
      ferme: 2_225_750, avecAPlacer: 5_076_250, provisoire: 2_850_500, ecart: -2_871_250, ecartFerme: -20_750, report: 994_500, sommeEnveloppes: somme, reserve: 305 * K,
      alertes: somme > 2_205 * K ? ['enveloppes_superieures_au_disponible'] : [],
      portefeuilles: [
        ligneEnveloppe({ portefeuille: 'digital', enveloppe: 900 * K, reference: 900 * K, total: 2_134_250, ferme: 651_750, provisoire: 1_482_500, report: 437_500, ecart: -1_234_250, capacite: avec ? cap([[10.21, 10.21], [11.61, 20.11], [1.4, 9.9], [0, 6.36]], 12) : null }),
        ligneEnveloppe({ portefeuille: 'finance', enveloppe: 400 * K, reference: 400 * K, total: 823_250, ferme: 320 * K, provisoire: 503_250, report: 0, ecart: -423_250, capacite: avec ? cap([[5.33, 5.33], [5.33, 7.33], [2.05, 4.04], [0, 0]], 4) : null }),
        ligneEnveloppe({ portefeuille: 'data', enveloppe: 600 * K, reference: 600 * K, total: 1_275 * K, ferme: 850 * K, provisoire: 425 * K, report: 347 * K, ecart: -675 * K, capacite: avec ? cap([[3.31, 3.31], [3.31, 6.23], [3.31, 6.23], [3.31, 8.1]], 5) : null }),
        ligneEnveloppe({ portefeuille: 'socle', surReserve: true, reference: 305 * K, total: 843_750, ferme: 404 * K, provisoire: 439_750, report: 210 * K, ecart: -538_750, capacite: avec ? cap([[4.75, 4.75], [2.18, 4.55], [2.18, 6.27], [0, 3.76]], 5) : null }),
      ],
      // Global : T1 23,61 ≤ 26 mais FIN dépasse (pas de compensation) ; T2 idem.
      capacite: avec ? [
        { trimestre: '2027-T1', etpDatees: 23.61, etpTous: 23.61, capaciteEtp: 26, depasse: true, portefeuillesEnDepassement: ['finance'] },
        { trimestre: '2027-T2', etpDatees: 22.44, etpTous: 38.22, capaciteEtp: 26, depasse: true, portefeuillesEnDepassement: ['finance'] },
        { trimestre: '2027-T3', etpDatees: 8.94, etpTous: 26.44, capaciteEtp: 26, depasse: false, portefeuillesEnDepassement: [] },
        { trimestre: '2027-T4', etpDatees: 3.31, etpTous: 22.2, capaciteEtp: 26, depasse: false, portefeuillesEnDepassement: [] },
      ] : null,
    },
  }
}

const modifiable = { priorite: true, prioriteSiRetenue: true, planification: true, statut: true, etalement: true, ajustement: true }
export const ligneGrille = (id: string, surcharge: Partial<LigneGrilleApi> = {}): LigneGrilleApi => ({
  initiative: id, titre: `Initiative ${id}`, portefeuille: 'digital', empreinte: `emp-${id}`, reliquat: false, retenue: true, priorite: 'p2', rang: null, statutBudget: 'qualifiee',
  datee: true, demarrage: '2027-T1', souhaite: null, dureeReference: 2, dureeEffective: 2, etalee: false, buildExercice: 400 * K, buildNominal: 400 * K, plafondBuild: 400 * K, runExercice: 0,
  totalExercice: 400 * K, cumul: 400 * K, coutTotalDemande: 400 * K, coutTotalAlloue: 400 * K, ajustement: null, partAnterieure: 0, report: 0, dependancesNonTenues: [], alertes: [],
  modifieeDepuisSnapshot: false, annotation: null, modifiable, ...surcharge,
})
const RELIQUAT: Partial<LigneGrilleApi> = { reliquat: true, cumul: null, modifiable: { priorite: false, prioriteSiRetenue: false, planification: false, statut: false, etalement: false, ajustement: false }, demarrage: '2026-T4' }

/** Une grille classique : un reliquat en tête (hors cumul), INI-001 P1 datée, INI-002 à placer (la flottaison passe avant), INI-004 non retenue en dernier. */
export const grille = (opts: { affichage?: 'classique' | 'portefeuille'; edition?: boolean; capacite?: boolean } = {}): GrilleApi => {
  const lignes: LigneGrilleApi[] = [
    ligneGrille('INI-003', RELIQUAT),
    ligneGrille('INI-001', { priorite: 'p1', cumul: 400 * K }),
    ligneGrille('INI-002', { datee: false, demarrage: null, souhaite: '2027-T2', cumul: 1_000 * K, totalExercice: 600 * K, dependancesNonTenues: ['INI-001'], alertes: ['dependance_non_tenue'] }),
    ligneGrille('INI-004', { retenue: false, cumul: null, alertes: ['lots_sur_non_retenue'], modifieeDepuisSnapshot: true, modifiable: { priorite: false, prioriteSiRetenue: true, planification: false, statut: true, etalement: false, ajustement: false } }),
  ]
  const classique = opts.affichage !== 'portefeuille'
  const bloc: BlocGrilleApi = {
    portefeuille: classique ? null : 'digital',
    reference: classique ? { nature: 'disponible', montant: 2_205 * K } : { nature: 'enveloppe', montant: 900 * K },
    entete: classique ? null : {
      portefeuille: 'digital', enveloppe: 900 * K, surReserve: false, reference: 900 * K, total: 2_134_250, ecart: -1_234_250, report: 437_500, provisoire: 1_482_500,
      charge: { interneEuros: 700 * K, interneJh: 1_000, externeEuros: 300 * K, accompagnementEuros: 100 * K, accompagnementJh: 143, run: 60 * K, tj: 700 },
      capacite: opts.capacite === true ? cap([[10.21, 10.21], [11.61, 20.11], [1.4, 9.9], [0, 6.36]], 12) : null,
    },
    lignes,
    flottaison: { avant: 'INI-002', cumul: 1_000 * K, provisoire: true },
  }
  return {
    exercice: 'EXE-2027', trimestres,
    criteres: { affichage: opts.affichage ?? 'classique', ordre: 'construction', tri: null, portefeuille: null, priorites: [], planification: null },
    blocs: [bloc],
    alertes: { p1: 6, plafonds: [{ portefeuille: 'digital', p1: 3, plafond: 2 }], p1NonQualifiees: ['INI-005'], dateesSansP1: [], dependancesNonTenues: ['INI-002'], aPlacerPriorisees: ['INI-002'], lotsSurNonRetenue: ['INI-004'] },
    compteurs: { affichees: 4, total: 4 },
    options: { portefeuilles: ['digital', 'finance', 'data', 'socle'], demarrages: [...trimestres, '2028-T1'], durees: [1, 2, 3, 4] },
    droits: { arbitrer: true, statuer: true },
  }
}

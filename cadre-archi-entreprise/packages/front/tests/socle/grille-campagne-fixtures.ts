import type { SynthesesCampagnesApi } from '~/utils/exercice-campagnes'
import type { BlocGrilleCampagneApi, GrilleCampagneApi, LigneGrilleCampagneApi, SyntheseCampagnePeriodeApi } from '~/utils/grille-campagne'

/**
 * Réponses fictives de l'étape « 1 · Arbitrer » (UX-E04-F17) pour l'exercice 2027 : l'annuelle et la campagne T1 (Digital, Data) en cours. Base T1 500 k€,
 * retenu 520 k€ (écart +20 k€, +4 %), atterrissage 2 330 k€ pour 2 205 k€ disponibles. Le front affiche ces chiffres, il ne les recalcule pas ; ils suivent
 * l'invariant du serveur (RG-PER-13) : Digital 1 040 + Data 585 (restant, rien de traité) + réserve comptée max(705, 400 sans portefeuille) = 2 330 ; réserve
 * = disponible − enveloppes = 2 205 − 1 500.
 */
const K = 1_000
const TRIMESTRES = ['2027-T1', '2027-T2', '2027-T3', '2027-T4']

export const synthesesAvecCampagnes = (): SynthesesCampagnesApi => ({
  budget: { disponible: 2_205 * K, enveloppes: 0, retenu: 0, projete: 0, arbitre: 0, ecart: { etat: 'dedans', depassement: 0, reste: 2_205 * K }, portefeuilles: [], portefeuillesEnDepassement: 0, nonRetenues: 0, entete: { initiatives: 0, enveloppe: null, engage: 0, projete: 0, atterrissage: 0, ecart: null } },
  exercice: 'EXE-2027', disponible: 2_205 * K,
  campagnes: [
    { campagne: 'EXE-2027-A', periode: 'annuelle', nature: 'annuelle', etat: 'en_cours', trimestres: TRIMESTRES, base: 2_205 * K, retenu: 1_900 * K, ecart: -305 * K,
      annuelle: { retenu: 1_200 * K, projete: 700 * K, resteAAffecter: 305 * K }, portefeuilles: [] },
    { campagne: 'EXE-2027-T1', periode: 't1', nature: 'periode', etat: 'en_cours', trimestres: ['2027-T1'], base: 500 * K, retenu: 520 * K, ecart: 20 * K, annuelle: null,
      portefeuilles: [
        { portefeuille: 'digital', enveloppe: 900 * K, passe: 0, base: 300 * K, retenu: 340 * K, ecart: 40 * K },
        { portefeuille: 'data', enveloppe: 600 * K, passe: 0, base: 200 * K, retenu: 180 * K, ecart: -20 * K },
      ] },
  ],
  atterrissage: { disponible: 2_205 * K, engage: 0, restant: 1_625 * K, sansEnveloppe: 400 * K, reserve: 705 * K, reserveComptee: 705 * K, total: 2_330 * K, ecart: 125 * K, ecartPart: 0.0567, projection: 1_900 * K },
  aOuvrir: [], portefeuilles: [], dernierTraite: 0, ordre: ['EXE-2027-A', 'EXE-2027-T1'],
})

export const syntheseT1 = (): SyntheseCampagnePeriodeApi => {
  const t1 = synthesesAvecCampagnes().campagnes[1]
  if (t1 === undefined) throw new Error('fixture')
  return {
    synthese: t1,
    atterrissage: { ...synthesesAvecCampagnes().atterrissage, portefeuilles: [{ portefeuille: 'digital', ecart: 140 * K }, { portefeuille: 'data', ecart: -15 * K }, { portefeuille: null, ecart: null }] },
    bandeau: { mois: 3, moisRestants: null, passe: 0, initiatives: 3, ecartPart: 0.04, clotureEnFinExercice: false },
    entete: { initiatives: 0, enveloppe: null, engage: 0, projete: 0, atterrissage: 0, ecart: null },
  }
}
export const syntheseAnnuelle = (): SyntheseCampagnePeriodeApi => {
  const a = synthesesAvecCampagnes().campagnes[0]
  if (a === undefined) throw new Error('fixture')
  return { synthese: a, atterrissage: { ...synthesesAvecCampagnes().atterrissage, portefeuilles: [] }, bandeau: { mois: 12, moisRestants: null, passe: null, initiatives: null, ecartPart: null, clotureEnFinExercice: true }, entete: { initiatives: 0, enveloppe: null, engage: 0, projete: 0, atterrissage: 0, ecart: null } }
}

export const ligneCampagne = (id: string, surcharge: Partial<LigneGrilleCampagneApi> = {}): LigneGrilleCampagneApi => ({
  initiative: id, titre: `Initiative ${id}`, portefeuille: 'digital', empreinte: `emp-${id}`, priorite: 'p2', statutBudget: 'qualifiee', reliquat: false, datee: true,
  demarrage: '2027-T1', souhaite: null, buildExercice: 200 * K, buildNominal: 200 * K, plafondBuild: 200 * K, etalee: false, partPeriode: 100 * K, cumul: null,
  auDela: false, dedans: true, choix: { nature: 'case', coche: false, campagne: null }, alertes: [], dependancesNonTenues: [], annotation: null,
  modifiable: { choix: true, retention: false, priorite: true, planification: true, etalement: true }, choixRetention: [], ...surcharge,
})

/**
 * Grille T1, cohérente comme la rendrait le serveur (RG-VAR-06) : seuls les groupes comptés (engagées avant, retenues) ont un cumul. INI-007 engagée avant
 * (Digital, 100 k€ sur T1), INI-001 retenue (Digital, 240 k€), INI-003 retenue (Data, 180 k€) : le cumul passe la base de 500 k€ sur INI-003, la ligne de base
 * se place avant elle. INI-002 (à arbitrer d'abord) et INI-004 (autres) ne sont pas comptées. Par portefeuille : Digital (base 300, retenu 340, la base passe
 * avant INI-001) et Data (base 200, retenu 180, reste 20 après les lignes comptées).
 */
const engagee = (cumul: number) => ligneCampagne('INI-007', { choix: { nature: 'engagee', coche: true, campagne: 'EXE-2027-T1' }, partPeriode: 100 * K, cumul,
  modifiable: { choix: false, retention: false, priorite: false, planification: false, etalement: false } })
const retenue = (id: string, part: number, cumul: number, auDela: boolean, s: Partial<LigneGrilleCampagneApi> = {}) =>
  ligneCampagne(id, { choix: { nature: 'case', coche: true, campagne: 'EXE-2027-T1' }, partPeriode: part, cumul, auDela, ...s })
const aArbitrer = () => ligneCampagne('INI-002', { dedans: false, partPeriode: null, alertes: ['dependance_non_tenue'], dependancesNonTenues: ['INI-001'] })
const autre = () => ligneCampagne('INI-004', { portefeuille: 'data', dedans: false, priorite: 'p3', demarrage: null, partPeriode: null })

export const grilleT1 = (opts: { affichage?: 'classique' | 'portefeuille'; tri?: GrilleCampagneApi['criteres']['tri'] } = {}): GrilleCampagneApi => {
  const data = { portefeuille: 'data', buildExercice: 180 * K, buildNominal: 180 * K, plafondBuild: 180 * K }
  const blocs: BlocGrilleCampagneApi[] = opts.affichage === 'portefeuille'
    ? [
        { portefeuille: 'digital', base: 300 * K, retenu: 340 * K, ecart: 40 * K, ligneBase: { avant: 'INI-001', reste: null },
          groupes: [
            { groupe: 'engagees_avant', lignes: [engagee(100 * K)] },
            { groupe: 'retenues', lignes: [retenue('INI-001', 240 * K, 340 * K, true, { priorite: 'p1' })] },
            { groupe: 'a_arbitrer_dabord', lignes: [aArbitrer()] },
          ] },
        { portefeuille: 'data', base: 200 * K, retenu: 180 * K, ecart: -20 * K, ligneBase: { avant: null, reste: 20 * K },
          groupes: [{ groupe: 'retenues', lignes: [retenue('INI-003', 180 * K, 180 * K, false, data)] }, { groupe: 'autres', lignes: [autre()] }] },
      ]
    : [{ portefeuille: null, base: 500 * K, retenu: 520 * K, ecart: 20 * K, ligneBase: { avant: 'INI-003', reste: null },
        groupes: [
          { groupe: 'engagees_avant', lignes: [engagee(100 * K)] },
          { groupe: 'retenues', lignes: [retenue('INI-001', 240 * K, 340 * K, false, { priorite: 'p1' }), retenue('INI-003', 180 * K, 520 * K, true, data)] },
          { groupe: 'a_arbitrer_dabord', lignes: [aArbitrer()] },
          { groupe: 'autres', lignes: [autre()] },
        ] }]
  return {
    campagne: 'EXE-2027-T1', exercice: 'EXE-2027', periode: 't1', nature: 'periode', etat: 'en_cours', trimestres: ['2027-T1'],
    criteres: { affichage: opts.affichage ?? 'classique', tri: opts.tri ?? null },
    blocs, sansBudget: [{ id: 'INI-011', titre: 'Initiative sans chiffrage' }], horsCampagne: [],
    atterrissage: { disponible: 2_205 * K, total: 2_330 * K, ecart: 125 * K }, options: { demarrages: [...TRIMESTRES, '2028-T1'] },
  }
}

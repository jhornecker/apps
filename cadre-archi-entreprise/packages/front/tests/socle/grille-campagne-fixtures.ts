import type { SynthesesCampagnesApi } from '~/utils/exercice-campagnes'
import type { BlocGrilleCampagneApi, GrilleCampagneApi, LigneGrilleCampagneApi, SyntheseCampagnePeriodeApi } from '~/utils/grille-campagne'

/**
 * Réponses fictives de l'étape « 1 · Arbitrer » (UX-E04-F17) pour l'exercice 2027 : l'annuelle et la campagne T1 (Digital, Data) en cours. Base T1 500 k€,
 * retenu 520 k€ (écart +20 k€, +4 %), atterrissage 2 330 k€ pour 2 205 k€ disponibles. Le front affiche ces chiffres, il ne les recalcule pas.
 */
const K = 1_000
const TRIMESTRES = ['2027-T1', '2027-T2', '2027-T3', '2027-T4']

export const synthesesAvecCampagnes = (): SynthesesCampagnesApi => ({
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
  atterrissage: { disponible: 2_205 * K, engage: 0, restant: 1_900 * K, sansEnveloppe: 0, reserve: 305 * K, reserveComptee: 305 * K, total: 2_330 * K, ecart: 125 * K, ecartPart: 0.0567, projection: 1_900 * K },
  aOuvrir: [], portefeuilles: [], dernierTraite: 0, ordre: ['EXE-2027-A', 'EXE-2027-T1'],
})

export const syntheseT1 = (): SyntheseCampagnePeriodeApi => {
  const t1 = synthesesAvecCampagnes().campagnes[1]
  if (t1 === undefined) throw new Error('fixture')
  return {
    synthese: t1,
    atterrissage: { ...synthesesAvecCampagnes().atterrissage, portefeuilles: [{ portefeuille: 'digital', ecart: 140 * K }, { portefeuille: 'data', ecart: -15 * K }, { portefeuille: null, ecart: null }] },
    bandeau: { mois: 3, moisRestants: 12, passe: 0, initiatives: 2, ecartPart: 0.04 },
  }
}
export const syntheseAnnuelle = (): SyntheseCampagnePeriodeApi => {
  const a = synthesesAvecCampagnes().campagnes[0]
  if (a === undefined) throw new Error('fixture')
  return { synthese: a, atterrissage: { ...synthesesAvecCampagnes().atterrissage, portefeuilles: [] }, bandeau: { mois: 12, moisRestants: null, passe: null, initiatives: null, ecartPart: null } }
}

export const ligneCampagne = (id: string, surcharge: Partial<LigneGrilleCampagneApi> = {}): LigneGrilleCampagneApi => ({
  initiative: id, titre: `Initiative ${id}`, portefeuille: 'digital', empreinte: `emp-${id}`, priorite: 'p2', statutBudget: 'qualifiee', reliquat: false, datee: true,
  demarrage: '2027-T1', souhaite: null, buildExercice: 200 * K, buildNominal: 200 * K, plafondBuild: 200 * K, etalee: false, partPeriode: 100 * K, cumul: null,
  auDela: false, dedans: true, choix: { nature: 'case', coche: false, campagne: null }, alertes: [], dependancesNonTenues: [], annotation: null,
  modifiable: { choix: true, priorite: true, planification: true, etalement: true }, ...surcharge,
})

/**
 * Grille T1 classique : INI-007 engagée avant (T1), INI-001 retenue, INI-002 à arbitrer d'abord (au-delà de la base, la ligne de base passe avant elle),
 * INI-004 ni retenue ni dans la période (écartée). Le cumul est celui du serveur.
 */
export const grilleT1 = (opts: { affichage?: 'classique' | 'portefeuille'; tri?: GrilleCampagneApi['criteres']['tri'] } = {}): GrilleCampagneApi => {
  const bloc: BlocGrilleCampagneApi = {
    portefeuille: opts.affichage === 'portefeuille' ? 'digital' : null, base: 500 * K, retenu: 520 * K, ecart: 20 * K,
    groupes: [
      { groupe: 'engagees_avant', lignes: [ligneCampagne('INI-007', { choix: { nature: 'engagee', coche: true, campagne: 'EXE-2027-T1' }, cumul: 100 * K, modifiable: { choix: false, priorite: false, planification: false, etalement: false } })] },
      { groupe: 'retenues', lignes: [ligneCampagne('INI-001', { priorite: 'p1', choix: { nature: 'case', coche: true, campagne: 'EXE-2027-T1' }, cumul: 300 * K })] },
      { groupe: 'a_arbitrer_dabord', lignes: [ligneCampagne('INI-002', { cumul: 620 * K, auDela: true, alertes: ['dependance_non_tenue'], dependancesNonTenues: ['INI-001'] })] },
      { groupe: 'autres', lignes: [ligneCampagne('INI-004', { portefeuille: 'data', dedans: false, priorite: 'p3', demarrage: null, partPeriode: null })] },
    ],
    ligneBase: { avant: 'INI-002', reste: null },
  }
  return {
    campagne: 'EXE-2027-T1', exercice: 'EXE-2027', periode: 't1', nature: 'periode', etat: 'en_cours', trimestres: ['2027-T1'],
    criteres: { affichage: opts.affichage ?? 'classique', tri: opts.tri ?? null },
    blocs: [bloc], sansBudget: [{ id: 'INI-011', titre: 'Initiative sans chiffrage' }],
    atterrissage: { disponible: 2_205 * K, total: 2_330 * K, ecart: 125 * K }, options: { demarrages: [...TRIMESTRES, '2028-T1'] },
  }
}

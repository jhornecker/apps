import type { ApercuClotureApi, LigneResteAFaireApi } from '~/utils/cloture-campagne'
import { synthesesAvecCampagnes } from './grille-campagne-fixtures'

/**
 * Aperçus fictifs de l'étape « 3 · Clôturer » (UX-E04-F19), cohérents avec `grille-campagne-fixtures` et les règles du serveur : T1 (Digital, Data) base 500 k€,
 * retenu 520 k€ (+20 k€) ; INI-004 engagée, coût 600 k€, passé 200 k€ (un tiers), reste à faire 400 k€ sur 2 trimestres (200 k€ par trimestre, coût inchangé) ;
 * « et après » T2 : (1 500 − 520) × 3 ÷ 9 = 326 667 € de base, 200 k€ déjà pris, marge 126 667 € (pas de dépassement). Atterrissage 2 330 k€ pour 2 205 k€
 * (+125 k€).
 */
const K = 1_000
const campagnes = synthesesAvecCampagnes()
const t1 = campagnes.campagnes[1]
const annuelle = campagnes.campagnes[0]
if (t1 === undefined || annuelle === undefined) throw new Error('fixture')

const bilanT1 = {
  base: 500 * K, retenu: 520 * K, ecart: 20 * K,
  portefeuilles: [
    { portefeuille: 'digital', enveloppe: 900 * K, passe: 0, base: 300 * K, retenu: 340 * K, ecart: 40 * K },
    { portefeuille: 'data', enveloppe: 600 * K, passe: 0, base: 200 * K, retenu: 180 * K, ecart: -20 * K },
  ],
  disponible: 2_205 * K, atterrissage: 2_330 * K, ecartAtterrissage: 125 * K, projection: 1_900 * K,
}

export const ligneResteAFaire = (surcharge: Partial<LigneResteAFaireApi> = {}): LigneResteAFaireApi => ({
  initiative: 'INI-004', titre: 'Facturation électronique', empreinte: 'emp-INI-004', modifiable: true, partPasse: 1 / 3,
  apercu: {
    initiative: 'INI-004', exercice: 'EXE-2027', arrete: '2027-T1', passe: 200 * K, dontAnterieur: 0, coutTotal: 600 * K, resteAuBudget: 400 * K, resteAFaire: 400 * K,
    dureeRestante: 2, dureeParDefaut: 2, dureeMax: 8, debutReste: '2027-T2', parTrimestre: 200 * K, featuresLivreesPct: null, coutTotalRevu: 600 * K, ecart: 0, inchange: true, hausse: false,
    durees: [1, 2, 3, 4, 5, 6, 7, 8].map((duree) => ({ duree, ecart: duree - 2 })), dejaRevue: false,
    avant: { coutTotal: 600 * K, partAnterieure: 0, buildExercice: 600 * K, report: 0, fin: '2027-T3' },
    apres: { coutTotal: 600 * K, partAnterieure: 0, buildExercice: 600 * K, report: 0, fin: '2027-T3' },
  },
  ...surcharge,
})

export const apercuClotureT1 = (opts: { cloturee?: boolean; cloturer?: boolean } = {}): ApercuClotureApi => ({
  synthese: { ...t1, etat: opts.cloturee === true ? 'cloturee' : 'en_cours' },
  bilan: bilanT1,
  fige: opts.cloturee === true,
  cloture: opts.cloturee === true ? { le: '2027-03-28T10:00:00Z', par: 'archi', snapshot: 'CLI-012', projection: 'CLI-013', decision: 'DEC-040', seance: null, bilan: bilanT1 } : null,
  aRevoir: [ligneResteAFaire()],
  etApres: { campagne: 'EXE-2027-T2', periode: 't2', ouverte: false, portefeuilles: ['digital', 'data'], enveloppes: 1_500 * K, passe: 520 * K, base: 326_667, dejaPris: 200 * K, marge: 126_667, atterrissage: 2_330 * K, depasse: false, depassement: null },
  annuelle: null,
  atterrissage: { ...campagnes.atterrissage },
  empreinte: 'emp-EXE-2027',
  droits: { cloturer: opts.cloturer ?? opts.cloturee !== true, creerSeance: true },
})

export const apercuClotureAnnuelle = (): ApercuClotureApi => ({
  synthese: annuelle,
  bilan: { ...bilanT1, base: 2_205 * K, retenu: 1_900 * K, ecart: -305 * K, portefeuilles: [] },
  fige: false,
  cloture: null,
  aRevoir: [],
  etApres: null,
  annuelle: {
    enCours: ['EXE-2027-T1'],
    periodes: [{ campagne: 'EXE-2027-T1', portefeuilles: ['digital', 'data'], etat: 'en_cours', projection: null, atterrissage: null }],
    definitif: false,
    jamaisOuvertes: ['t2', 't3', 't4'],
    bilan: {
      portefeuilles: [
        { portefeuille: 'digital', enveloppe: 900 * K, retenu: 800 * K, atterrissage: 1_040 * K, ecart: 140 * K },
        { portefeuille: 'data', enveloppe: 600 * K, retenu: 400 * K, atterrissage: 585 * K, ecart: -15 * K },
      ],
      // M1 : la part sans portefeuille (400 k€) est dans la réserve comptée, max(705, 400) = 705 ; pas de ligne à part (1 040 + 585 + 705 = 2 330).
      reserve: { enveloppe: 705 * K, atterrissage: 705 * K, ecart: 0 },
      total: { disponible: 2_205 * K, retenu: 1_200 * K, atterrissage: 2_330 * K, ecart: 125 * K },
      entetes: [
        { portefeuille: 'digital', entete: { initiatives: 4, enveloppe: 900 * K, engage: 800 * K, projete: 240 * K, atterrissage: 1_040 * K, ecart: 140 * K } },
        { portefeuille: 'data', entete: { initiatives: 2, enveloppe: 600 * K, engage: 400 * K, projete: 185 * K, atterrissage: 585 * K, ecart: -15 * K } },
      ],
      entete: { initiatives: 6, enveloppe: 2_205 * K, engage: 1_200 * K, projete: 425 * K, atterrissage: 2_330 * K, ecart: 125 * K },
    },
  },
  atterrissage: { ...campagnes.atterrissage },
  empreinte: 'emp-EXE-2027',
  droits: { cloturer: false, creerSeance: true },
})

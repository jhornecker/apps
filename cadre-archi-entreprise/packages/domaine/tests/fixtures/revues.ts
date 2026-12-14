import { Initiative, RevueEngagement } from '../../src/index.ts'
import { INITIATIVE } from './exemples.ts'

// Données fictives des tests de revue d'engagement (UX-E21).

/** Une revue minimale : surcharger `id`, `type`, `issue`, etc. */
export const revue = (surcharge: Record<string, unknown> = {}): RevueEngagement =>
  RevueEngagement.parse({ id: 'INI-009-E1', type: 'b', creeLe: '2027-01-05', creePar: 'a.durand', ...surcharge })

/** Une revue franchie (issue posée avec sa date), sauf surcharge. */
export const revueTranchee = (surcharge: Record<string, unknown> = {}): RevueEngagement =>
  revue({ issue: 'go', trancheeLe: '2027-02-02', decision: 'DEC-031', ...surcharge })

const lot = (n: number, statut = 'a_planifier') => ({ id: `INI-009-L${n}`, titre: `Lot ${n}`, statut })

/** Une initiative en réalisation à trois lots, sans revue, sauf surcharge. */
export const initiativeRevues = (surcharge: Record<string, unknown> = {}): Initiative =>
  Initiative.parse({
    ...INITIATIVE,
    validation: 'en_realisation',
    lots: [lot(1), lot(2), lot(3)],
    compteurLots: 3,
    sousEnveloppes: [{ libelle: null, montant: 300000, nature: 'capex', source: 'interne' }],
    coutTotalAlloue: 300000,
    dureeTrimestres: 6,
    ...surcharge,
  })

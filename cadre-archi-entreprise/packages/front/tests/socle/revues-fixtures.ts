import type { DecisionRevueApi } from '~/api/revues.types'
import type { AttenduRevueApi, RevueApi, RevuesApi, VoletBudgetApi } from '~/api/revues.types'
import type { Geste } from '~/api/communs.types'

/** Revues fictives pour les tests du front (même forme que `lireRevues`) ; aucune règle ici, les cas sont écrits à la main. */
export const PERMIS: Geste = { permis: true, raison: null }
export const REFUSE = (raison: Geste['raison']): Geste => ({ permis: false, raison })
const issues = (codes: readonly string[]) => codes.map((issue) => ({ issue, geste: PERMIS })) as RevueApi['gestes']['issuesProposables']

export const attendu = (code: string, statut: AttenduRevueApi['statut'] = 'non_demarre', surcharge: Partial<AttenduRevueApi> = {}): AttenduRevueApi => ({
  code, statut, auto: false, force: false, note: null, indication: null, forcer: null, ...surcharge,
})

export const volet = (surcharge: Partial<VoletBudgetApi> = {}): VoletBudgetApi => ({
  avant: { montant: 1_200_000, dureeTrimestres: 4 },
  demande: { ecart: { montant: 300_000, dureeTrimestres: 2 }, nature: 'supplementaire' },
  accorde: null,
  apres: { montant: 1_500_000, dureeTrimestres: 6 },
  inchange: false,
  decision: 'en_attente',
  ...surcharge,
})

const base = {
  motif: null, precision: null, nature: 'initiale' as const, regularisation: false, alertes: [], instantane: null, reouvertures: [] as RevueApi['reouvertures'], horsDemande: [], budgetPropose: null, demandeProposee: null,
  perimetre: { portee: 'initiative' as const, lots: [] }, trancheeLe: null, issue: null, decision: null,
  score: { fournis: 0, total: 0, pourcent: 0 },
  avisPrealable: { seance: null, etat: 'a_demander' as const, position: null, decision: null },
}
const gestes = (surcharge: Partial<RevueApi['gestes']> = {}): RevueApi['gestes'] => ({
  modifier: PERMIS, changerSeance: PERMIS, retirer: PERMIS, demanderAvis: PERMIS, preparerDossier: REFUSE('a_venir'), proposerDecision: PERMIS,
  rouvrir: { ...REFUSE('revue_non_tranchee'), decision: null }, telechargerDossier: { ...REFUSE('aucun_dossier'), decision: null },
  issuesProposables: issues(['go', 'go_reserves', 'ajourne', 'no_go']), ...surcharge,
})

export const revueB = (surcharge: Partial<RevueApi> = {}): RevueApi => ({
  ...base, id: 'REV-B1', type: 'b', libelle: 'Porte B · Lancement', etat: 'a_planifier', instance: 'comite_dsi',
  seance: null, seancesPossibles: [{ id: 'S-1', typeInstance: 'comite_dsi', date: '2027-01-26', statut: 'planifiee', jours: 40 }],
  attendus: [attendu('cadrage', 'fourni'), attendu('hld'), attendu('lots', 'fourni', { auto: true, indication: { code: 'inchange' } })],
  score: { fournis: 2, total: 3, pourcent: 67 },
  voletBudget: volet(), gestes: gestes(), ...surcharge,
})

export const revueA = (surcharge: Partial<RevueApi> = {}): RevueApi => ({
  ...base, id: 'REV-A1', type: 'a', libelle: 'Porte A · Opportunité', etat: 'franchie', instance: 'comite_portefeuille',
  seance: null, seancesPossibles: [], attendus: [], voletBudget: null, issue: 'go', trancheeLe: '2026-09-15',
  decision: { id: 'DEC-031', statut: 'rendue', titre: 'Opportunité' },
  gestes: gestes({ modifier: REFUSE('revue_tranchee'), changerSeance: REFUSE('revue_tranchee'), proposerDecision: REFUSE('revue_tranchee'), issuesProposables: [] }), ...surcharge,
})

export const revues = (liste: readonly RevueApi[], surcharge: Partial<RevuesApi> = {}): RevuesApi => ({
  initiative: 'INI-001', revues: liste, lotsCouverts: { tous: false, lots: [] }, maturite: 'macro',
  situation: { code: 'en_cours', revueEnCours: liste[liste.length - 1]?.id ?? null, derniereRevue: null, nombreRevues: liste.length },
  prochaineAction: null, preparer: PERMIS, ...surcharge,
})

/** Lecture d'une décision de comité (`lireDecisionRevue`) avec deux options : O1 (demande du projet) et O2 (recommandée, un lot repasse en revue). */
export const decisionRevue = (surcharge: Partial<DecisionRevueApi> = {}): DecisionRevueApi => {
  const revue = revueB({ id: 'REV-B1', decision: { id: 'DEC-037', statut: 'soumise', titre: 'Lancement' } })
  const demande = { perimetre: { portee: 'initiative' as const, lots: [] }, ecart: { montant: 300_000, dureeTrimestres: 2 }, nature: 'supplementaire' as const }
  const v = volet()
  return {
    decision: { id: 'DEC-037', statut: 'soumise', titre: 'Lancement du portail' }, initiative: { id: 'INI-001', titre: 'Portail self-service' }, revue, seance: null,
    decideur: 'Camille Martin', noms: {}, demande,
    options: [
      { id: 'O1', titre: 'Demande du projet', resume: '', recommandee: false, etat: 'proposee', demande, volet: v, horsDemande: [] },
      { id: 'O2', titre: 'Phase 1 seulement', resume: 'Tenir le budget', recommandee: true, etat: 'proposee', demande: { ...demande, ecart: { montant: 200_000, dureeTrimestres: 1 } }, volet: volet({ demande: { ecart: { montant: 200_000, dureeTrimestres: 1 }, nature: 'supplementaire' } }), horsDemande: [{ id: 'INI-001-L3', titre: 'Lot trois' }] },
    ],
    optionRetenue: null, recommandationDifferente: false, document: null, volet: v,
    voletParOption: { O1: v, O2: volet({ demande: { ecart: { montant: 200_000, dureeTrimestres: 1 }, nature: 'supplementaire' } }) },
    prerempli: { optionRetenue: 'O2', choix: 'valide_en_partie', montantAccorde: 200_000, dureeAccordee: 1 },
    choix: [{ choix: 'valide', issue: 'go', geste: PERMIS }, { choix: 'valide_en_partie', issue: 'go_partiel', geste: PERMIS }, { choix: 'refuse', issue: 'no_go', geste: PERMIS }, { choix: 'ajourne', issue: 'ajourne', geste: REFUSE('choix_hors_type') }],
    aSavoirAvantDeTrancher: [{ code: 'avis_manquant' }, { code: 'attendus_incomplets', fournis: 2, total: 3 }],
    gestes: { rendre: PERMIS, modifierOptions: PERMIS, definirDocument: PERMIS }, ...surcharge,
  }
}

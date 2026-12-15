import type { ActionConfig } from '~/utils/actions'
import type { Geste } from '~/utils/notation'

/**
 * Formulaire de décision sur un ADR (`deciderAdr`), le même en séance et hors séance. Le motif est toujours demandé ; une
 * acceptation d'un écart demande une date de revue ; un report ou un complément demandé demande la première tâche d'instruction
 * (d'autres s'ajoutent ensuite depuis l'onglet « Décisions »). `revue` fixée : décision en séance ; sinon hors séance.
 */
const A_REPORTER = ['reporte', 'complement_demande'] as const
const TOUTES_LES_ISSUES = ['accepte', 'refuse', 'reporte', 'complement_demande'] as const
const HORS_SEANCE = ['accepte', 'refuse', 'complement_demande'] as const

export const configDecision = (revue?: string): ActionConfig => ({
  cle: 'decider',
  commande: 'deciderAdr',
  roles: ['decideur'],
  ...(revue === undefined ? {} : { constantes: { revue } }),
  champs: [
    { cle: 'issue', kind: 'choix', espace: 'lien_issue', options: revue === undefined ? HORS_SEANCE : TOUTES_LES_ISSUES, requis: true },
    { cle: 'motif', kind: 'long', requis: true },
    { cle: 'dateRevue', kind: 'date', visibleSi: { cle: 'issue', valeurs: ['accepte'] } },
    { cle: 'tache.libelle', kind: 'texte', requis: true, visibleSi: { cle: 'issue', valeurs: A_REPORTER } },
    { cle: 'tache.responsable', kind: 'personne', requis: true, visibleSi: { cle: 'issue', valeurs: A_REPORTER } },
    { cle: 'tache.echeance', kind: 'date', requis: true, visibleSi: { cle: 'issue', valeurs: A_REPORTER } },
  ],
  transformer: (corps) => {
    const { tache, ...reste } = corps
    return tache === undefined ? reste : { ...reste, taches: [tache] }
  },
})

/** Transitions d'ADR qui défont ou retirent une décision : le statut ne change qu'avec un motif (le serveur l'exige aussi). */
export const motifRequisPourStatut = (type: string, de: string, vers: string): boolean =>
  type === 'decision' && ((de === 'soumise' && vers === 'brouillon') || (de === 'acceptee' && vers === 'depreciee'))

export const configMotifStatut = (vers: string): ActionConfig => ({
  cle: 'motif_statut',
  commande: 'changerStatut',
  roles: ['architecte'],
  constantes: { vers },
  champs: [{ cle: 'motif', kind: 'long', requis: true }],
})

/** Gestes de l'écran de décision rendus par le serveur (`GET objets/:id/decision/gestes`, UX-E08-F02, RG-VPB-06). */
export type GestesDecisionApi = { issues: readonly { issue: string; geste: Geste }[] }

/** Le formulaire de décision avec les gestes annoncés par le serveur, rangés par issue (aucune règle ici). */
export const avecGestesDecision = (config: ActionConfig, gestes: GestesDecisionApi): ActionConfig => ({
  ...config,
  gestes: { cle: 'issue', parValeur: Object.fromEntries(gestes.issues.map((i) => [i.issue, i.geste])) },
})

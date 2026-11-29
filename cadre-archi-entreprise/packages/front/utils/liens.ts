import type { TypeObjet } from '~/composables/useI18nStatut'
import type { ActionConfig, ChampForm } from '~/utils/actions'

/**
 * Ajout d'un lien depuis une liste de la fiche : le formulaire se déduit du type de lien (ses attributs) et des types de cibles
 * que le serveur annonce (`liensGerables`). La cible se cherche par recherche libre à autocomplétion, jamais par ID tapé.
 */
const choix = (cle: string, espace: string, options: readonly string[]): ChampForm => ({ cle, kind: 'choix', espace, options, requis: true })

/** Attributs de chaque type de lien gérable (codes neutres, comme les schémas du domaine). */
export const ATTRIBUTS_LIEN: Readonly<Record<string, readonly ChampForm[]>> = {
  sert: [],
  porte_sur: [],
  viole: [],
  concerne: [],
  traite: [],
  vise: [choix('lien.niveau', 'lien_niveau', ['reduit', 'contribue'])],
  touche: [choix('lien.nature', 'lien_nature', ['cree', 'modifie', 'decommissionne'])],
  evaluee_sur: [choix('lien.evaluation', 'lien_evaluation', ['conforme', 'ecart', 'a_confirmer'])],
  agit_sur: [choix('lien.action', 'lien_action', ['cree', 'modifie', 'deroge'])],
  // La valeur proposée dépend du champ choisi : classement TIME (matrice) ou statut d'application. Le serveur revérifie.
  modifie: [choix('lien.champ', 'lien_champ', ['time', 'statut']), { cle: 'lien.valeur', kind: 'choix', espace: 'lien_valeur', requis: true, dependDe: { cle: 'lien.champ', options: { time: ['tolerate', 'invest', 'migrate', 'eliminate'], statut: ['actuelle', 'cible', 'a_decommissionner', 'decommissionnee'] } } }],
  decide_pour: [
    { cle: 'lien.bloquant', kind: 'booleen', requis: true },
    { cle: 'lien.requisAvant', kind: 'reference', types: ['revue'], statuts: ['planifiee', 'ordre_du_jour_valide'], fixes: ['fin_instruction'] },
  ],
  inscrit_a: [{ cle: 'lien.ordre', kind: 'nombre' }, { cle: 'lien.dureeMin', kind: 'nombre' }],
}

/** Attributs imposés (jamais saisis) : une revue « traite » une initiative à titre d'information. */
const CONSTANTES_LIEN: Readonly<Record<string, Readonly<Record<string, unknown>>>> = { traite: { 'lien.sujet': 'information' } }

/** Statuts de cible proposés : une ADR ne s'inscrit qu'à une revue planifiée. */
const STATUTS_CIBLE: Readonly<Record<string, readonly string[]>> = { inscrit_a: ['planifiee'] }

export const actionAjoutLien = (lien: string, cibles: readonly TypeObjet[]): ActionConfig => ({
  cle: `lier_${lien}`,
  commande: 'gererLien',
  roles: ['architecte', 'porteur'],
  constantes: { action: 'ajouter', 'lien.type': lien, ...(CONSTANTES_LIEN[lien] ?? {}) },
  champs: [
    { cle: 'lien.cible', kind: 'reference', requis: true, types: cibles, ...(STATUTS_CIBLE[lien] === undefined ? {} : { statuts: STATUTS_CIBLE[lien] }) },
    ...(ATTRIBUTS_LIEN[lien] ?? []),
  ],
})

/** Corps de la commande pour retirer un lien : type et cible suffisent. */
export const corpsRetraitLien = (idObjet: string, lien: string, cible: string): Record<string, unknown> => ({ id: idObjet, action: 'retirer', lien: { type: lien, cible } })

/**
 * Listes dont le lien est porté **par l'autre objet** : on ne demande pas à l'utilisateur de le savoir. Sur une revue, « ADR inscrits »
 * s'ajoute et se retire comme les autres listes ; c'est l'ADR qui reçoit ou perd son lien d'inscription (commandes dédiées).
 */
export type ListeInverse = { ajout: ActionConfig; commandeRetrait: string; corpsRetrait: (idObjet: string, cible: string) => Record<string, unknown> }
export const LISTES_INVERSES: Readonly<Record<string, ListeInverse>> = {
  entrant_inscrit_a_adr: {
    ajout: {
      cle: 'lier_inscrit_a_adr',
      commande: 'inscrireAdrARevue',
      roles: ['architecte'],
      champId: 'revue',
      champs: [{ cle: 'id', kind: 'reference', requis: true, types: ['adr'], statuts: ['propose'] }],
    },
    commandeRetrait: 'desinscrireAdr',
    corpsRetrait: (revue, adr) => ({ revue, adr }),
  },
}

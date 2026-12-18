import type { EntreeGererLien } from '~/api/objets'
import type { LienEcritApi } from '~/api/objets.types'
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
  accepte: [{ cle: 'lien.dateRevue', kind: 'date', requis: true }],
  vise: [choix('lien.niveau', 'lien_niveau', ['reduit', 'contribue'])],
  touche: [choix('lien.nature', 'lien_nature', ['cree', 'modifie', 'decommissionne'])],
  evaluee_sur: [choix('lien.evaluation', 'lien_evaluation', ['conforme', 'ecart', 'a_confirmer'])],
  agit_sur: [choix('lien.action', 'lien_action', ['cree', 'modifie'])],
  // La valeur proposée dépend du champ choisi : classement TIME (matrice) ou statut d'application. Le serveur revérifie.
  modifie: [choix('lien.champ', 'lien_champ', ['time', 'statut']), { cle: 'lien.valeur', kind: 'choix', espace: 'lien_valeur', requis: true, dependDe: { cle: 'lien.champ', options: { time: ['tolerate', 'invest', 'migrate', 'eliminate'], statut: ['actuelle', 'cible', 'a_decommissionner', 'decommissionnee'] } } }],
  decide_pour: [
    { cle: 'lien.bloquant', kind: 'booleen', requis: true },
    { cle: 'lien.requisAvant', kind: 'reference', types: ['instance'], statuts: ['planifiee', 'ordre_du_jour_valide'], fixes: ['fin_instruction'] },
  ],
  inscrit_a: [{ cle: 'lien.ordre', kind: 'nombre' }, { cle: 'lien.dureeMin', kind: 'nombre' }],
}

/** Attributs propres à un couple (type de lien, type de cible) quand ils diffèrent de ceux du type de lien : `enjeu vise capacité` n'a pas de niveau, `application sert capacité` a une couverture. */
const ATTRIBUTS_PAR_CIBLE: Readonly<Record<string, readonly ChampForm[]>> = {
  'vise>capacite': [],
  'sert>capacite': [choix('lien.couverture', 'lien_couverture', ['totale', 'partielle'])],
}

/** Attributs imposés (jamais saisis) : une revue « traite » une initiative à titre d'information. */
const CONSTANTES_LIEN: Readonly<Record<string, Readonly<Record<string, unknown>>>> = { traite: { 'lien.sujet': 'information' } }

/** Statuts de cible proposés : une ADR ne s'inscrit qu'à une revue planifiée. */
const STATUTS_CIBLE: Readonly<Record<string, readonly string[]>> = { inscrit_a: ['planifiee', 'ordre_du_jour_valide'] }

export const actionAjoutLien = (lien: string, cibles: readonly TypeObjet[]): ActionConfig => ({
  cle: `lier_${lien}`,
  commande: 'gererLien',
  roles: ['architecte', 'porteur'],
  constantes: { action: 'ajouter', 'lien.type': lien, ...CONSTANTES_LIEN[lien] },
  champs: [
    { cle: 'lien.cible', kind: 'reference', requis: true, types: cibles, ...(STATUTS_CIBLE[lien] === undefined ? {} : { statuts: STATUTS_CIBLE[lien] }) },
    ...(ATTRIBUTS_PAR_CIBLE[`${lien}>${cibles[0] ?? ''}`] ?? ATTRIBUTS_LIEN[lien] ?? []),
  ],
})

/** Corps de la commande pour retirer un lien : type et cible suffisent. */
export const corpsRetraitLien = (idObjet: string, lien: string, cible: string): EntreeGererLien => ({ id: idObjet, action: 'retirer', lien: { type: lien, cible } })

/**
 * Listes dont le lien est porté **par l'autre objet** : on ne demande pas à l'utilisateur de le savoir. Sur une séance, « Décisions inscrites »
 * s'ajoute et se retire comme les autres listes ; c'est l'ADR qui reçoit ou perd son lien d'inscription (commandes dédiées).
 */
export type ListeInverse = { /** Le lien est posé depuis l'autre objet et l'objet de la fiche n'en gère aucun de son côté : la liste est gérable dès que la fiche est modifiable. */ sansLienPropre?: true; ajout: ActionConfig; commandeRetrait: string; corpsRetrait: (idObjet: string, cible: string) => Record<string, unknown> }
export const LISTES_INVERSES: Readonly<Record<string, ListeInverse>> = {
  entrant_inscrit_a_decision: {
    ajout: {
      cle: 'lier_inscrit_a_decision',
      commande: 'inscrireAdrARevue',
      roles: ['architecte'],
      champId: 'revue',
      champs: [{ cle: 'id', kind: 'reference', requis: true, types: ['decision'], statuts: ['soumise'] }],
    },
    commandeRetrait: 'desinscrireAdr',
    corpsRetrait: (revue, adr) => ({ revue, id: adr }),
  },
  // Capacité : « Applications qui la servent ». Le lien `sert` est écrit sur l'application ; on le pose et le retire depuis la capacité.
  entrant_sert_application: {
    sansLienPropre: true,
    ajout: {
      cle: 'lier_sert_application',
      commande: 'gererLien',
      roles: ['architecte', 'porteur'],
      champId: 'lien.cible',
      constantes: { action: 'ajouter', 'lien.type': 'sert' },
      champs: [{ cle: 'id', kind: 'reference', requis: true, types: ['application'] }, choix('lien.couverture', 'lien_couverture', ['totale', 'partielle'])],
    },
    commandeRetrait: 'gererLien',
    corpsRetrait: (capacite, application) => ({ id: application, action: 'retirer', lien: { type: 'sert', cible: capacite } }),
  },
  // Enjeu : « Initiatives qui le servent » (le lien `sert` est écrit sur l'initiative).
  entrant_sert_initiative: {
    sansLienPropre: true,
    ajout: {
      cle: 'lier_sert_initiative',
      commande: 'gererLien',
      roles: ['architecte', 'porteur'],
      champId: 'lien.cible',
      constantes: { action: 'ajouter', 'lien.type': 'sert' },
      champs: [{ cle: 'id', kind: 'reference', requis: true, types: ['initiative'] }],
    },
    commandeRetrait: 'gererLien',
    corpsRetrait: (enjeu, initiative) => ({ id: initiative, action: 'retirer', lien: { type: 'sert', cible: enjeu } }),
  },
}

/** Valeurs proposées pour un attribut de lien énuméré ou booléen (cellule de liste de liens), ou `undefined` si l'attribut ne se choisit pas dans une liste. */
export const optionsAttributLien = (lien: string, attribut: string): { options: readonly string[]; espace: string } | undefined => {
  const c = (ATTRIBUTS_LIEN[lien] ?? []).find((x) => x.cle === `lien.${attribut}`)
  if (c === undefined) return undefined
  if (c.kind === 'choix' && c.options !== undefined) return { options: c.options, espace: c.espace ?? attribut }
  return c.kind === 'booleen' ? { options: ['oui', 'non'], espace: 'oui_non' } : undefined
}

/** Corps de `gererLien` qui remplace un attribut d'un lien existant (la cible déjà liée voit ses attributs mis à jour). */
export const corpsMiseAJourLien = (idObjet: string, lien: LienEcritApi, attribut: string, valeur: string): EntreeGererLien => {
  const valeurNon = valeur === 'non' ? false : valeur
  return {
    id: idObjet,
    action: 'ajouter',
    lien: { ...lien, [attribut]: valeur === 'oui' ? true : valeurNon },
  }
}

/** Le champ « cible » d'une action d'ajout : le premier champ qui désigne un objet existant (recherche). */
export const champCible = (action: ActionConfig): ChampForm | undefined => action.champs.find((c) => c.kind === 'reference')

/**
 * L'action une fois la cible choisie dans l'écran de recherche : le champ cible disparaît du formulaire et devient une valeur
 * imposée. Plus aucun champ à saisir : la commande part directement ; sinon le formulaire ne demande que les attributs.
 */
export const avecCible = (action: ActionConfig, cible: string): ActionConfig => {
  const c = champCible(action)
  return c === undefined ? action : { ...action, champs: action.champs.filter((x) => x !== c), constantes: { ...action.constantes, [c.cle]: cible } }
}

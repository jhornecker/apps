import type { EquipeLueApi, ChoixEquipeApi } from '~/api/parametrage.types'
export type { EquipeApi, GroupeEquipesApi, TexteNonReconnuApi, EquipesApi, EquipeLueApi, ChoixEquipeApi, StatutEcartEquipes, LigneEcartEquipesApi, ApercuEcartEquipesApi, ApercuCoutEquipeApi, EcartEquipesApi } from '~/api/parametrage.types'

export const GROUPES_CHOIX: readonly ChoixEquipeApi['groupe'][] = ['portefeuille', 'transverse', 'autre']

/** Valeur du choix « ancien texte non reconnu » dans une liste d'équipes : il se garde tel quel tant qu'on n'en change pas. */
export const TEXTE_NON_RECONNU = '__texte__'

/** Code d'équipe à mettre dans un champ de saisie : celui de l'équipe déclarée, le repère du texte non reconnu, ou vide (hérité ou aucune). */
export const valeurDeChamp = (e: EquipeLueApi | null | undefined): string => (e === null || e === undefined ? '' : e.genre === 'declaree' ? e.code : TEXTE_NON_RECONNU)

/** Texte lisible d'une équipe lue (libellé ou ancien texte). */
export const texteEquipe = (e: EquipeLueApi | null | undefined): string => (e === null || e === undefined ? '' : e.genre === 'declaree' ? e.libelle : e.texte)

/** Délai avant de demander un aperçu au serveur pendant la frappe (ms). */
export const DELAI_APERCU_EQUIPES = 250

/** Trimestre de référence d'une année affichée : le trimestre en cours si l'année est l'actuelle, sinon le premier. */
export const trimestreDeReference = (annee: number, maintenant: Date = new Date()): string =>
  `${String(annee)}-T${String(maintenant.getUTCFullYear() === annee ? Math.floor(maintenant.getUTCMonth() / 3) + 1 : 1)}`

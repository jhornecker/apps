import type { LigneLienVue } from '~/utils/fiches/types'
import { couleurStatut, type CouleurStatut } from '~/utils/statuts'

/** État d'une pastille de l'arbre : conforme (✓), à surveiller (⚠), risque, ou sans objet (branche vide). */
export type NiveauEtat = 'ok' | 'warn' | 'risk' | 'neutre'

/**
 * Particularités d'une branche (une branche = une section de liens de la fiche). Sans particularité, la branche se gère
 * comme la section : un clic sur un candidat ajoute le lien (formulaire des attributs si le lien en demande).
 * `choix` : l'attribut du lien se choisit d'un clic, un bouton par valeur. `creation` : création rapide (libellé seul) puis lien.
 * `dedie` : l'action propre garde la main (le serveur pose des effets), un bouton renvoie vers l'onglet concerné.
 */
export type ParticulariteBranche = {
  readonly attribut?: string
  readonly choix?: readonly string[]
  readonly creation?: 'gap' | 'application'
  readonly dedie?: 'adr' | 'lots'
  readonly sansAjout?: boolean
}

/** Particularités par clé de section. Le reste des sections est une branche ordinaire. */
export const PARTICULARITES: Readonly<Record<string, ParticulariteBranche>> = {
  sortant_vise: { attribut: 'niveau', choix: ['reduit', 'contribue'], creation: 'gap' },
  sortant_touche: { attribut: 'nature', choix: ['cree', 'modifie', 'decommissionne'], creation: 'application' },
  sortant_evaluee_sur: { attribut: 'evaluation', choix: ['conforme', 'ecart', 'a_confirmer'] },
  entrant_decide_pour_decision: { dedie: 'adr', sansAjout: true },
}

/** Branche virtuelle de l'initiative : ses dépendances viennent de leur propre lecture, et se gèrent dans l'onglet Lots. */
export const CLE_DEPENDANCES = 'dependances'

const NIVEAU_DE_COULEUR: Readonly<Record<CouleurStatut, NiveauEtat>> = { conforme: 'ok', attente: 'warn', derogation: 'warn', ecart: 'risk', brouillon: 'neutre', accent: 'neutre' }
const GRAVITE: Readonly<Record<NiveauEtat, number>> = { neutre: 0, ok: 1, warn: 2, risk: 3 }

/** Niveau d'une ligne de lien : celui du statut de l'objet lié (vert, orange, rouge) ; sans statut connu, sans objet. */
export const niveauLigne = (l: Pick<LigneLienVue, 'type' | 'statut'>): NiveauEtat =>
  l.type === undefined || l.statut === null ? 'neutre' : NIVEAU_DE_COULEUR[couleurStatut(l.type, l.statut)]

/** Niveau d'une branche : le pire de ses éléments ; une branche vide n'a pas d'objet. */
export const niveauBranche = (niveaux: readonly NiveauEtat[]): NiveauEtat =>
  niveaux.reduce<NiveauEtat>((pire, n) => (GRAVITE[n] > GRAVITE[pire] ? n : pire), 'neutre')


/** Valeur d'un attribut de lien d'une ligne (code), pour l'afficher à côté de l'élément. */
export const attributDe = (l: LigneLienVue, cle: string | undefined): string | null => {
  if (cle === undefined) return null
  const v = (l.lien as unknown as Record<string, unknown>)[cle]
  return typeof v === 'string' ? v : null
}

/** Brouillon créé depuis l'arbre : tout ce que le domaine exige, avec des valeurs neutres que l'on complète ensuite. */
export const brouillonRapide = (type: 'gap' | 'application', titre: string, aCompleter: string): Record<string, unknown> =>
  type === 'gap'
    ? { titre, priorite: 'moyenne', etatActuel: aCompleter, etatCible: aCompleter }
    : { titre, nature: 'progiciel', hebergement: 'cloud', criticite: 'moyenne' }

/** Un arbre vaut le coup à partir de ce nombre de listes de liens (en deçà, le tableau suffit). */
export const SEUIL_ARBRE = 4

/** Les liens d'une fiche s'affichent en arbre : toujours pour une capacité (applications, enjeux, gaps), sinon à partir du seuil. */
export const afficheEnArbre = (type: string, nbSections: number): boolean => type === 'capacite' || nbSections >= SEUIL_ARBRE

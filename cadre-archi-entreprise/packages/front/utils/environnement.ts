import type { LigneLienVue, SectionVue } from '~/utils/fiches/types'
import { couleurStatut, type CouleurStatut } from '~/utils/statuts'

/** État d'une pastille de l'arbre : conforme (✓), à surveiller (⚠), risque, ou sans objet (branche vide). */
export type NiveauEtat = 'ok' | 'warn' | 'risk' | 'neutre'

/**
 * Une branche de l'arbre « Environnement » d'une initiative : la section de liens qu'elle montre, et ce que l'on peut y faire.
 * `lien` + `attribut` + `choix` : les objets existants s'ajoutent d'un clic sur un choix d'attribut. `creation` : création rapide
 * (libellé seul, le reste à compléter plus tard) puis lien. `dedie` : l'ajout garde son action propre (le serveur pose des effets).
 */
export type BrancheConfig = {
  readonly cle: string
  readonly section: string
  readonly lien?: string
  readonly attribut?: string
  readonly choix?: readonly string[]
  readonly espaceChoix?: string
  readonly creation?: 'gap' | 'application'
  readonly dedie?: 'nc' | 'adr' | 'lots'
}

export const BRANCHES: readonly BrancheConfig[] = [
  { cle: 'gaps', section: 'sortant_vise', lien: 'vise', attribut: 'niveau', choix: ['reduit', 'contribue'], espaceChoix: 'lien_niveau', creation: 'gap' },
  { cle: 'nc', section: 'entrant_concerne_nc', dedie: 'nc' },
  { cle: 'applications', section: 'sortant_touche', lien: 'touche', attribut: 'nature', choix: ['cree', 'modifie', 'decommissionne'], espaceChoix: 'lien_nature', creation: 'application' },
  { cle: 'regles', section: 'sortant_evaluee_sur', lien: 'evaluee_sur', attribut: 'evaluation', choix: ['conforme', 'ecart', 'a_confirmer'], espaceChoix: 'lien_evaluation' },
  { cle: 'decisions', section: 'entrant_decide_pour_decision', dedie: 'adr' },
  { cle: 'dependances', section: '', dedie: 'lots' },
]

const NIVEAU_DE_COULEUR: Readonly<Record<CouleurStatut, NiveauEtat>> = { conforme: 'ok', attente: 'warn', derogation: 'warn', ecart: 'risk', brouillon: 'neutre' }
const GRAVITE: Readonly<Record<NiveauEtat, number>> = { neutre: 0, ok: 1, warn: 2, risk: 3 }

/** Niveau d'une ligne de lien : celui du statut de l'objet lié (vert, orange, rouge) ; sans statut connu, sans objet. */
export const niveauLigne = (l: Pick<LigneLienVue, 'type' | 'statut'>): NiveauEtat =>
  l.type === undefined || l.statut === null ? 'neutre' : NIVEAU_DE_COULEUR[couleurStatut(l.type, l.statut)]

/** Niveau d'une branche : le pire de ses éléments ; une branche vide n'a pas d'objet. */
export const niveauBranche = (niveaux: readonly NiveauEtat[]): NiveauEtat =>
  niveaux.reduce<NiveauEtat>((pire, n) => (GRAVITE[n] > GRAVITE[pire] ? n : pire), 'neutre')

export const sectionDe = (sections: readonly SectionVue[], b: BrancheConfig): SectionVue | undefined => sections.find((s) => s.cle === b.section)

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

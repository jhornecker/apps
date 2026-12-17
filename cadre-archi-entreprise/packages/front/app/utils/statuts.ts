import type { TypeObjet } from '~/composables/useI18nStatut'

/** Les cinq couleurs de statut de la spec (identiques dans tous les thèmes) et `accent`, la couleur d'accent du thème (pastille « officiel » d'un snapshot). */
export type CouleurStatut = 'conforme' | 'attente' | 'ecart' | 'nuance' | 'brouillon' | 'accent'
/** Couleur d'une pastille : un état (`CouleurStatut`) ou un niveau (criticité, priorité, score) en une teinte bleue du clair au foncé (charte des visualisations). */
export type CouleurNiveau = 'niveau-1' | 'niveau-2' | 'niveau-3'
export type CouleurPastille = CouleurStatut | CouleurNiveau

/**
 * Couleur d'un niveau d'alerte ou de gravité, la même partout : rouge ou critique → écart, orange ou avertissement → attente, le reste
 * (information…) → gris. Le niveau vient toujours du serveur.
 */
const COULEURS_ALERTE: Readonly<Record<string, CouleurStatut>> = { rouge: 'ecart', critique: 'ecart', orange: 'attente', avertissement: 'attente' }
export const couleurNiveauAlerte = (niveau: string): CouleurStatut => COULEURS_ALERTE[niveau] ?? 'brouillon'

/** Couleur de la pastille d'un champ à choix quand la valeur pèse sur l'action à mener (gravité d'une NC, criticité, TIME à migrer) ; sinon grise. */
const COULEURS_CHAMP: Readonly<Record<string, Readonly<Record<string, CouleurStatut>>>> = {
  gravite: { majeure: 'ecart', moyenne: 'attente', mineure: 'brouillon' },
  criticite: { haute: 'ecart', moyenne: 'attente' },
  time: { migrate: 'attente', eliminate: 'ecart' },
}
export const couleurChamp = (cle: string, valeur: unknown): CouleurStatut => COULEURS_CHAMP[cle]?.[String(valeur)] ?? 'brouillon'

/** Couleur de chaque code neutre de statut. Un code absent (ou un type inconnu) est gris. */
const COULEURS: Record<TypeObjet, Record<string, CouleurStatut>> = {
  regle: { brouillon: 'brouillon', active: 'conforme', retiree: 'brouillon' },
  capacite: { active: 'conforme', retiree: 'brouillon' },
  enjeu: { propose: 'attente', valide: 'conforme', abandonne: 'brouillon' },
  gap: { ouvert: 'ecart', couvert: 'conforme', resorbe: 'conforme', abandonne: 'brouillon' },
  application: { actuelle: 'conforme', cible: 'attente', a_decommissionner: 'nuance', decommissionnee: 'brouillon' },
  initiative: {
    brouillon: 'brouillon',
    en_qualification: 'attente',
    en_instruction: 'attente',
    en_arbitrage: 'attente',
    decidee: 'conforme',
    en_realisation: 'conforme',
    cloturee: 'conforme',
    abandonnee: 'brouillon',
  },
  decision: { brouillon: 'brouillon', soumise: 'attente', acceptee: 'conforme', rejetee: 'ecart', remplacee: 'brouillon', depreciee: 'brouillon' },
  instance: { planifiee: 'attente', ordre_du_jour_valide: 'attente', tenue: 'conforme', close: 'conforme' },
  exercice: { ouvert: 'attente', clos: 'conforme' },
  technologie: { active: 'conforme', retiree: 'brouillon' },
  donnee_maitre: { active: 'conforme', retiree: 'brouillon' },
  nc: { ouverte: 'ecart', acceptee: 'nuance', en_remediation: 'attente', levee: 'conforme' },
}

export const couleurStatut = (type: TypeObjet, code: string): CouleurStatut => COULEURS[type]?.[code] ?? 'brouillon'

/** Pour le test de couverture : les codes de statut connus de chaque type. */
export const codesStatut = (type: TypeObjet): readonly string[] => Object.keys(COULEURS[type])

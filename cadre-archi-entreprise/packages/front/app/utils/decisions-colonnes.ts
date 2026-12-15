import { dateIsoVersDate } from '~/utils/dates'

/**
 * Les trois colonnes de l'écran Décisions (vue « Colonnes ») et leur fenêtre de temps.
 * SIMULÉ (maquette) : ce classement est calculé ici, dans le front, à partir du type, du statut, de la date de décision et de la date de séance.
 * À remonter au serveur : un regroupement calculé par l'API, avec la fenêtre (-15 j / +30 j) en paramètre.
 */
export type ColonneDecision = 'a_rendre' | 'design_authority' | 'gouvernance_roadmap'
export type ZoneDecision = 'fenetre' | 'archivee' | 'a_venir'

export const COLONNES_DECISIONS: readonly ColonneDecision[] = ['a_rendre', 'design_authority', 'gouvernance_roadmap']
/** Jours montrés avant aujourd'hui (colonnes) et après (colonnes et « À rendre »). */
export const JOURS_AVANT = 15
export const JOURS_APRES = 30

/** Design Authority : ADR, avis d'architecture et arbitrages techniques ; Gouvernance roadmap : portes A/B et arbitrages budgétaires. */
const COLONNE_DU_TYPE: Readonly<Record<string, ColonneDecision>> = {
  adr: 'design_authority', avis_architecture: 'design_authority', arbitrage: 'design_authority',
  porte: 'gouvernance_roadmap', arbitrage_budgetaire: 'gouvernance_roadmap',
}
const RENDUES: ReadonlySet<string> = new Set(['acceptee', 'rejetee', 'remplacee', 'depreciee'])

const jours = (iso: string, aujourdhui: Date): number | null => {
  const d = dateIsoVersDate(iso)
  if (d === null) return null
  const base = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate())
  return Math.round((d.getTime() - base.getTime()) / 86_400_000)
}

export type EntreeClassement = { typeDecision: string; statut: string; dateDecision: string | null }

/**
 * Colonne et zone d'une décision. Non rendue (brouillon, soumise) : sa date est celle de sa séance ; échue ou à moins de 30 jours, elle va en « À rendre »
 * (une décision en retard y reste). Sinon la colonne vient du type, et la zone de la date : avant -15 j « archivée », après +30 j « à venir », entre les deux dans la fenêtre.
 * Une décision non rendue sans séance n'a pas de date : elle attend sous « À venir ».
 */
export const classerDecision = (d: EntreeClassement, dateSeance: string | null, aujourdhui: Date): { colonne: ColonneDecision; zone: ZoneDecision } => {
  const colonneType = COLONNE_DU_TYPE[d.typeDecision] ?? 'design_authority'
  const rendue = RENDUES.has(d.statut)
  const ref = rendue ? d.dateDecision : dateSeance
  const ecart = ref === null ? null : jours(ref, aujourdhui)
  if (!rendue && ecart !== null && ecart <= JOURS_APRES) return { colonne: 'a_rendre', zone: 'fenetre' }
  if (ecart === null) return { colonne: colonneType, zone: rendue ? 'archivee' : 'a_venir' }
  if (ecart < -JOURS_AVANT) return { colonne: colonneType, zone: 'archivee' }
  if (ecart > JOURS_APRES) return { colonne: colonneType, zone: 'a_venir' }
  return { colonne: colonneType, zone: 'fenetre' }
}

import { z } from 'zod'
import type { DateIso } from './temps.ts'
import type { EtatRevueEngagement } from './revues-lecture.ts'
import type { TypeRevue } from './parametrage-validation.ts'
import { joursEntre, type EtatPorte } from './validation.ts'

/**
 * Météo de la gouvernance d'une initiative : prochaine échéance de porte et avancement des attendus, résumés en quatre états. Pure et
 * datée par l'appelant (le use case lit l'horloge) : le même calcul sert la tuile de synthèse, l'onglet Gouvernance, le chat et le MCP.
 * Indicative : la météo n'empêche aucun passage d'étape.
 */
export const CODES_METEO = ['soleil', 'nuage', 'orage', 'neutre'] as const
export const MeteoCode = z.enum(CODES_METEO)
export type MeteoCode = z.infer<typeof MeteoCode>
export const RAISONS_METEO = ['sans_echeance', 'echeance_depassee', 'alerte_rouge', 'seance_proche_dossier_incomplet', 'alerte_orange', 'a_jour'] as const
export const RaisonMeteo = z.enum(RAISONS_METEO)
export type RaisonMeteo = z.infer<typeof RaisonMeteo>
export const CODES_ETAPE_PARCOURS = ['idee', 'porte_a', 'avant_projet', 'porte_b', 'construction', 'livree'] as const
export type CodeEtapeParcours = (typeof CODES_ETAPE_PARCOURS)[number]

/** Seuils (jours restants, avancement minimal en %) : sous 14 jours il faut la moitié des attendus, sous 30 jours les quatre cinquièmes. */
export const SEUIL_METEO_ORAGE = { jours: 14, pourcent: 50 } as const
export const SEUIL_METEO_NUAGE = { jours: 30, pourcent: 80 } as const

/** Échéance encore à tenir : une porte (ou revue) prévue, à planifier ou à préparer. */
const PORTES_OUVERTES: readonly (EtatPorte | EtatRevueEngagement)[] = ['prevue', 'a_preparer', 'ajournee', 'a_planifier']

export type EntreeMeteo = {
  readonly parcours: readonly { readonly code: CodeEtapeParcours; readonly etat: 'fait' | 'courant' | 'a_venir' }[]
  readonly portes: readonly { readonly code: TypeRevue; readonly etat: EtatPorte | EtatRevueEngagement; readonly prevue: DateIso | null; readonly pourcent: number }[]
  readonly alertes: readonly { readonly niveau: 'rouge' | 'orange' }[]
}

export type SyntheseGouvernance = {
  readonly etape: CodeEtapeParcours | null
  readonly prochaine: { readonly porte: TypeRevue; readonly date: DateIso; readonly jours: number; readonly pourcent: number } | null
  readonly meteo: MeteoCode
  readonly raison: RaisonMeteo
}

export const etapeCourante = (parcours: EntreeMeteo['parcours']): CodeEtapeParcours | null => {
  const courante = parcours.find((e) => e.etat === 'courant')
  if (courante !== undefined) return courante.code
  return parcours.length > 0 && parcours.every((e) => e.etat === 'fait') ? 'livree' : (parcours.find((e) => e.etat === 'a_venir')?.code ?? null)
}

export const syntheseGouvernance = (v: EntreeMeteo, aujourdhui: DateIso): SyntheseGouvernance => {
  const etape = etapeCourante(v.parcours)
  const candidates = v.portes
    .flatMap((p) => (PORTES_OUVERTES.includes(p.etat) && p.prevue !== null ? [{ porte: p.code, date: p.prevue, pourcent: p.pourcent }] : []))
    .toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const premiere = candidates[0]
  const prochaine = premiere === undefined ? null : { ...premiere, jours: joursEntre(aujourdhui, premiere.date) }
  const alerteRouge = v.alertes.some((a) => a.niveau === 'rouge')
  const alerteOrange = v.alertes.some((a) => a.niveau === 'orange')
  const fin = (meteo: MeteoCode, raison: RaisonMeteo): SyntheseGouvernance => ({ etape, prochaine, meteo, raison })

  if (prochaine === null) return alerteRouge ? fin('orage', 'alerte_rouge') : fin('neutre', 'sans_echeance')
  if (prochaine.jours < 0 && prochaine.pourcent < 100) return fin('orage', 'echeance_depassee')
  if (alerteRouge) return fin('orage', 'alerte_rouge')
  if (prochaine.jours <= SEUIL_METEO_ORAGE.jours && prochaine.pourcent < SEUIL_METEO_ORAGE.pourcent) return fin('orage', 'seance_proche_dossier_incomplet')
  if (prochaine.jours <= SEUIL_METEO_NUAGE.jours && prochaine.pourcent < SEUIL_METEO_NUAGE.pourcent) return fin('nuage', 'seance_proche_dossier_incomplet')
  if (alerteOrange) return fin('nuage', 'alerte_orange')
  return fin('soleil', 'a_jour')
}

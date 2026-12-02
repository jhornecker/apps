import type { EtapeParcoursApi, ValidationApi } from '~/utils/validation'

/**
 * Lecture « météo » de la gouvernance d'une initiative : prochaine échéance de porte et avancement des attendus, résumés en
 * quatre états. Pur et daté par l'appelant (aucune horloge ici) : le même calcul sert la tuile de synthèse et l'onglet Gouvernance.
 * Indicatif : la météo n'empêche aucun passage d'étape.
 */
export type MeteoCode = 'soleil' | 'nuage' | 'orage' | 'neutre'
export type RaisonMeteo = 'sans_echeance' | 'echeance_depassee' | 'alerte_rouge' | 'retard' | 'alerte_orange' | 'a_jour'
export type SyntheseGouvernance = {
  etape: EtapeParcoursApi['code'] | null
  prochaine: { porte: 'a' | 'b'; date: string; jours: number; pourcent: number } | null
  meteo: MeteoCode
  raison: RaisonMeteo
}

/** Seuils (jours restants, avancement minimal en %) : sous 14 jours il faut la moitié des attendus, sous 30 jours les quatre cinquièmes. */
export const SEUIL_ORAGE = { jours: 14, pourcent: 50 } as const
export const SEUIL_NUAGE = { jours: 30, pourcent: 80 } as const

const PORTES_OUVERTES = ['prevue', 'a_preparer', 'ajournee'] as const
const JOUR_MS = 86_400_000
const joursEntre = (de: string, a: string): number => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / JOUR_MS)

export const etapeCourante = (parcours: readonly EtapeParcoursApi[]): EtapeParcoursApi['code'] | null => {
  const courante = parcours.find((e) => e.etat === 'courant')
  if (courante !== undefined) return courante.code
  return parcours.length > 0 && parcours.every((e) => e.etat === 'fait') ? 'livree' : (parcours.find((e) => e.etat === 'a_venir')?.code ?? null)
}

export const syntheseGouvernance = (v: ValidationApi, aujourdhui: string): SyntheseGouvernance => {
  const etape = etapeCourante(v.parcours)
  const candidates = v.portes
    .filter((p) => (PORTES_OUVERTES as readonly string[]).includes(p.etat) && p.prevue !== null)
    .map((p) => ({ porte: p.code, date: p.prevue as string, pourcent: p.score.pourcent }))
    .sort((a, b) => a.date.localeCompare(b.date))
  const premiere = candidates[0]
  const prochaine = premiere === undefined ? null : { ...premiere, jours: joursEntre(aujourdhui, premiere.date) }
  const alerteRouge = v.alertes.some((a) => a.niveau === 'rouge')
  const alerteOrange = v.alertes.some((a) => a.niveau === 'orange')
  const fin = (meteo: MeteoCode, raison: RaisonMeteo): SyntheseGouvernance => ({ etape, prochaine, meteo, raison })

  if (prochaine === null) return alerteRouge ? fin('orage', 'alerte_rouge') : fin('neutre', 'sans_echeance')
  if (prochaine.jours < 0 && prochaine.pourcent < 100) return fin('orage', 'echeance_depassee')
  if (alerteRouge) return fin('orage', 'alerte_rouge')
  if (prochaine.jours <= SEUIL_ORAGE.jours && prochaine.pourcent < SEUIL_ORAGE.pourcent) return fin('orage', 'retard')
  if (prochaine.jours <= SEUIL_NUAGE.jours && prochaine.pourcent < SEUIL_NUAGE.pourcent) return fin('nuage', 'retard')
  if (alerteOrange) return fin('nuage', 'alerte_orange')
  return fin('soleil', 'a_jour')
}

export const couleurMeteo = (m: MeteoCode): 'conforme' | 'attente' | 'ecart' | 'brouillon' =>
  m === 'soleil' ? 'conforme' : m === 'nuage' ? 'attente' : m === 'orage' ? 'ecart' : 'brouillon'

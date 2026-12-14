import type { EtapeParcoursApi, PorteApi } from '~/utils/validation'

/**
 * Affichage de l'onglet « Gouvernance » (UX-E20) : aucune règle métier ici, seulement la mise en forme de ce que le serveur annonce.
 * SIMULÉ en maquette : la déduction des attendus « HLD complet » et « Analyse sécurité » depuis les documents de l'initiative
 * (le serveur ne les marque pas encore comme calculés) ; elle est à écrire côté serveur (`attendusDerives`).
 */
export type DocumentsInitiative = Readonly<Partial<Record<'hld' | 'securite' | 'conformite', boolean>>>

export type AttenduAffiche = {
  code: string
  /** Coché : fourni. `partiel` : case à demi cochée. */
  coche: boolean
  partiel: boolean
  /** Constaté par Cadre : badge « auto · source », case non modifiable. */
  auto: boolean
  /** Clé de langue `validation.onglet.source.*` de l'origine du constat. */
  source: string | null
  simule: boolean
  note: string | null
}

const SOURCE_CALCULEE: Readonly<Record<string, string>> = { lots: 'lots', charge_transverse: 'planning' }
const SOURCE_DOCUMENT: Readonly<Record<string, 'hld' | 'securite'>> = { hld: 'hld', analyse_secu: 'securite' }

/**
 * SIMULÉ aussi : « Charge transverse estimée » se constate quand l'initiative a ses lots (le serveur n'en déduit pas encore la charge).
 */
export const attendusAffiches = (porte: PorteApi, documents: DocumentsInitiative): AttenduAffiche[] =>
  porte.attendus.map((a) => {
    if (a.code === 'charge_transverse' && !a.calcule && porte.attendus.some((x) => x.code === 'lots' && x.statut === 'fourni')) {
      return { code: a.code, coche: true, partiel: false, auto: true, source: 'planning', simule: true, note: a.note }
    }
    const doc = SOURCE_DOCUMENT[a.code]
    if (!a.calcule && doc !== undefined && documents[doc] === true) {
      return { code: a.code, coche: true, partiel: false, auto: true, source: 'architecture', simule: true, note: a.note }
    }
    return {
      code: a.code, coche: a.statut === 'fourni', partiel: a.statut === 'partiel', auto: a.calcule,
      source: a.calcule ? (SOURCE_CALCULEE[a.code] ?? 'calcule') : null, simule: false, note: a.note,
    }
  })

export const compteAttendus = (liste: readonly AttenduAffiche[]): { fournis: number; total: number; pourcent: number } => {
  const fournis = liste.filter((a) => a.coche).length
  return { fournis, total: liste.length, pourcent: liste.length === 0 ? 0 : Math.round((fournis / liste.length) * 100) }
}

/** Porte jamais passée alors que le parcours est déjà plus loin : grisée, sans statut (décision du 13 décembre 2026). */
export const porteIgnoree = (porte: PorteApi, parcours: readonly EtapeParcoursApi[]): boolean => {
  if (porte.issue !== null || porte.etat === 'franchie' || porte.etat === 'ajournee' || porte.etat === 'refusee') return false
  const rang = parcours.findIndex((e) => e.code === `porte_${porte.code}`)
  const courant = parcours.findIndex((e) => e.etat === 'courant')
  return rang >= 0 && courant > rang
}

/** Une séance n'est proposée que si elle est après aujourd'hui (date locale, `AAAA-MM-JJ`). */
export const apresAujourdhui = (iso: string | null | undefined, aujourdhui: string = new Date().toLocaleDateString('sv-SE')): boolean => iso !== null && iso !== undefined && iso > aujourdhui

import { erreurParent, NiveauCapacite, typeDepuisId, type ContextePage, type SignalSaisie, type TypeObjet } from '@cadre/domaine'

/** Champs d'un objet à créer, tels que le modèle les a donnés (avant ou après normalisation). */
type Champs = Readonly<Record<string, unknown>>

export type DefautsContexte = { readonly champs: Record<string, unknown>; readonly poses: readonly string[]; readonly infos: readonly SignalSaisie[] }

/** Ce que la lecture de l'objet de la page apporte : le niveau d'une capacité ouverte (le seul fait qu'il faille lire). */
export type FaitsPage = { readonly niveauParent?: NiveauCapacite | null | undefined }

const PREFIXE: Readonly<Record<string, TypeObjet>> = { initiative: 'initiative', application: 'application', regle: 'regle', capacite: 'capacite' }

type Absent = (champ: string) => boolean

/** Défauts d'une fiche : l'objet de la page, s'il est du type de la page, est posé sur le champ qui y fait référence. */
const defautsFiche = (type: TypeObjet, champs: Champs, page: Extract<ContextePage, { page: 'fiche' }>, faits: FaitsPage, absent: Absent, pose: Record<string, unknown>): void => {
  if (page.type === 'lot') return
  const objet = page.objet
  const source = typeDepuisId(objet)
  if (source === null || source !== PREFIXE[page.type]) return
  if (type === 'nc' && (page.type === 'initiative' || page.type === 'application') && absent('concerne')) pose['concerne'] = objet
  if (type === 'nc' && page.type === 'regle' && absent('regle')) pose['regle'] = objet
  if (type === 'decision' && page.type === 'initiative' && absent('initiative')) pose['initiative'] = objet
  if (type === 'capacite' && page.type === 'capacite' && absent('parent')) {
    const niveau = NiveauCapacite.safeParse(champs['niveau'])
    const parent = faits.niveauParent ?? null
    if (niveau.success && parent !== null && erreurParent(niveau.data, { id: objet as never, niveau: parent, statut: 'active' }) === null) pose['parent'] = objet
  }
}

/** Défauts d'une liste d'initiatives filtrée : `portefeuille` et `origine`. */
const defautsListe = (page: Extract<ContextePage, { page: 'liste' }>, absent: Absent, pose: Record<string, unknown>): void => {
  for (const champ of ['portefeuille', 'origine'] as const) {
    const v = page.filtres[champ]
    if (v !== undefined && v !== '' && absent(champ)) pose[champ] = v
  }
}

/**
 * Valeurs par défaut tirées de la page (UX-E13-L2, RG-CRE-02), **seulement pour un champ absent de la demande** : un objet nommé dans la phrase
 * l'emporte toujours. Fiche d'initiative : `nc.concerne`, `decision.initiative` ; fiche d'application : `nc.concerne` ; fiche de règle :
 * `nc.regle` ; fiche de capacité : `capacite.parent` si le niveau le permet ; liste d'initiatives filtrée : `portefeuille` et `origine`. Page
 * `ignore` ou `autre`, ou sans contexte : aucun défaut. Pure : le niveau de la capacité ouverte est un fait fourni.
 */
export const defautsContexte = (type: TypeObjet, champs: Champs, page: ContextePage | null, faits: FaitsPage = {}): DefautsContexte => {
  const pose: Record<string, unknown> = {}
  const absent: Absent = (champ) => champs[champ] === undefined || champs[champ] === null || champs[champ] === ''
  if (page !== null && page.page === 'fiche') defautsFiche(type, champs, page, faits, absent, pose)
  if (page !== null && page.page === 'liste' && page.type === 'initiative' && type === 'initiative') defautsListe(page, absent, pose)
  const poses = Object.keys(pose)
  return { champs: { ...champs, ...pose }, poses, infos: poses.map((champ) => ({ code: 'valeur_du_contexte', parametres: { champ } })) }
}

import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { LotIniId, ObjetId, typeDepuisId, type TypeObjet } from './id.ts'
import { livrableAttenduManquant } from './dependances.ts'
import { comparerIds } from './adherences.ts'
import type { Lien } from './liens.ts'
import type { Objet } from './objets/index.ts'
import { ClassementTime, StatutApplication } from './objets/application.ts'

/**
 * Couples (type source, lien, type cible) autorisés au MVP : la table de `docs/spec.md › Types de liens`
 * et celle des capacités (lot 2). Un lien hors table est rejeté par le domaine.
 */
export const COUPLES = [
  ['gap', 'sert', 'enjeu'],
  ['gap', 'porte_sur', 'application'],
  ['gap', 'porte_sur', 'capacite'],
  ['enjeu', 'vise', 'capacite'],
  ['enjeu', 'repond_a', 'enjeu'],
  ['application', 'sert', 'capacite'],
  ['initiative', 'vise', 'gap'],
  // Lien direct initiative → enjeu (LLD initiative-enjeu-tags) : sans attribut, `couverture` toujours nulle.
  ['initiative', 'sert', 'enjeu'],
  ['initiative', 'touche', 'application'],
  ['initiative', 'evaluee_sur', 'regle'],
  ['decision', 'decide_pour', 'initiative'],
  ['decision', 'inscrit_a', 'instance'],
  ['decision', 'agit_sur', 'regle'],
  ['decision', 'modifie', 'application'],
  ['decision', 'accepte', 'nc'],
  ['decision', 'remplace', 'decision'],
  ['nc', 'viole', 'regle'],
  ['nc', 'concerne', 'initiative'],
  ['nc', 'concerne', 'application'],
  ['nc', 'remediee_par', 'gap'],
  ['decision', 'franchit', 'initiative'],
  ['decision', 'avis_sur', 'initiative'],
  ['initiative', 'depend_de', 'initiative'],
  ['initiative', 'depend_de', 'decision'],
  ['initiative', 'adherence', 'initiative'],
  ['instance', 'traite', 'initiative'],
  ['application', 'utilise', 'technologie'],
  // UX-E10-F07 : l'évaluation porte sur une application ; l'ADR des points à trancher cite l'évaluation dont il vient.
  ['evaluation', 'porte_sur', 'application'],
  ['decision', 'cite', 'evaluation'],
  // UX-E17 : les enjeux visés par une idée (même forme que `initiative sert enjeu`, `couverture` nulle).
  ['idee', 'sert', 'enjeu'],
] as const satisfies ReadonlyArray<readonly [TypeObjet, Lien['type'], TypeObjet]>

export type Couple = (typeof COUPLES)[number]

export const coupleAutorise = (source: TypeObjet, lien: Lien['type'], cible: TypeObjet): boolean =>
  COUPLES.some(([s, l, c]) => s === source && l === lien && c === cible)

/** Types d'objets qu'un type donné a le droit de déclarer comme sources de liens. */
export const liensDeclarablesPar = (source: TypeObjet): ReadonlyArray<Couple> => COUPLES.filter(([s]) => s === source)

/**
 * Vérifie un lien déclaré par un objet de type `sourceType` : couple autorisé (la cible est typée par son ID).
 * Les attributs du lien sont déjà garantis par le schéma `Lien`.
 */
export const verifierLien = (sourceType: TypeObjet, lien: Lien): Result<Lien, ErreurMetier> => {
  // Un lot (`INI-009-L1`) n'est pas un objet : pour le couple, il compte comme son initiative.
  const cibleType = LotIniId.safeParse(lien.cible).success ? 'initiative' : typeDepuisId(lien.cible)
  if (cibleType === null || !coupleAutorise(sourceType, lien.type, cibleType)) {
    return err({ code: 'lien_couple_interdit', source: sourceType, lien: lien.type, cible: lien.cible })
  }
  return ok(lien)
}

/** La valeur d'un lien `modifie` doit appartenir au champ visé : un classement TIME ou un statut d'application. */
export const valeurModifieValide = (champ: 'time' | 'statut', valeur: string): boolean =>
  (champ === 'time' ? ClassementTime : StatutApplication).safeParse(valeur).success

const erreurAttribut = (chemin: string, detail: 'requis' | 'interdit'): ErreurMetier => ({ code: 'validation', chemin, detail })

/** Lien `vise` : le niveau est requis pour une initiative, interdit sinon. */
const erreursVise = (sourceType: TypeObjet, lien: Extract<Lien, { type: 'vise' }>): readonly ErreurMetier[] => {
  const requis = sourceType === 'initiative'
  if (requis && lien.niveau === null) return [erreurAttribut('lien.niveau', 'requis')]
  if (!requis && lien.niveau !== null) return [erreurAttribut('lien.niveau', 'interdit')]
  return []
}

/** Lien `sert` : la couverture est requise pour une application, interdite sinon. */
const erreursSert = (sourceType: TypeObjet, lien: Extract<Lien, { type: 'sert' }>): readonly ErreurMetier[] => {
  const requis = sourceType === 'application'
  if (requis && lien.couverture === null) return [erreurAttribut('lien.couverture', 'requis')]
  // RG-IEJ-01 : le lien direct d'une initiative vers un enjeu n'a pas de couverture.
  if (sourceType === 'initiative' && lien.couverture !== null) return [{ code: 'validation', chemin: 'lien.couverture', detail: 'couverture_sur_initiative' }]
  if (!requis && lien.couverture !== null) return [erreurAttribut('lien.couverture', 'interdit')]
  return []
}

/** Attributs facultatifs au schéma, requis ou interdits selon le couple (ADR projet « liens des capacités »). */
const erreursAttributs = (sourceType: TypeObjet, lien: Lien, sourceId: string): readonly ErreurMetier[] => {
  if (lien.type === 'vise') return erreursVise(sourceType, lien)
  if (lien.type === 'sert') return erreursSert(sourceType, lien)
  if (lien.type === 'depend_de' && livrableAttenduManquant(lien)) return [erreurAttribut('lien.livrableAttendu', 'requis')]
  // Une adhérence se range dans l'initiative de plus petit ID : l'autre sens est refusé (ADR projet « adhérences »).
  if (lien.type === 'adherence' && comparerIds(sourceId, lien.cible) >= 0) return [{ code: 'validation', chemin: 'lien.cible', detail: 'adherence_sens_invalide' }]
  return []
}

/** Toutes les violations des liens d'un objet : couple interdit, lien vers soi-même, lien en double. */
export const erreursLiens = (objet: Pick<Objet, 'id' | 'type' | 'liens'>): readonly ErreurMetier[] => {
  const erreurs: ErreurMetier[] = []
  const vus = new Set<string>()
  for (const lien of objet.liens) {
    const verdict = verifierLien(objet.type, lien)
    if (!verdict.ok) erreurs.push(verdict.erreur)
    // Une initiative qui dépend d'un de ses propres lots est une auto-dépendance.
    const versSoi = lien.cible === objet.id || (lien.type === 'depend_de' && objet.type === 'initiative' && LotIniId.safeParse(lien.cible).success && lien.cible.startsWith(`${objet.id}-L`))
    if (versSoi) erreurs.push({ code: 'lien_vers_soi_meme', lien: lien.type, cible: lien.cible })
    if (lien.type === 'modifie' && lien.valeur !== null && !valeurModifieValide(lien.champ, lien.valeur)) {
      erreurs.push({ code: 'validation', chemin: 'lien.valeur', detail: 'valeur_invalide' })
    }
    erreurs.push(...erreursAttributs(objet.type, lien, objet.id))
    const cle = `${lien.type}>${lien.cible}`
    if (vus.has(cle)) erreurs.push({ code: 'lien_en_double', lien: lien.type, cible: lien.cible })
    vus.add(cle)
  }
  return erreurs
}

/** L'objet visé par un lien, ou `null` quand la cible est un lot (`INI-009-L1`) : un lot est rangé dans son initiative, il n'a pas de fichier. */
export const objetCible = (lien: Pick<Lien, 'cible'>): ObjetId | null => {
  const r = ObjetId.safeParse(lien.cible)
  return r.success ? r.data : null
}

export type LienEntrant = { readonly source: ObjetId; readonly sourceType: TypeObjet; readonly lien: Lien }

/**
 * Sens inverse : un lien n'est déclaré que dans l'objet source, les liens entrants se déduisent
 * d'un ensemble d'objets (en production, l'index SQLite le fournit).
 */
export const liensEntrants = (objets: Iterable<Pick<Objet, 'id' | 'type' | 'liens'>>, cible: ObjetId): readonly LienEntrant[] => {
  const entrants: LienEntrant[] = []
  for (const objet of objets) {
    for (const lien of objet.liens) {
      if (lien.cible === cible) entrants.push({ source: objet.id, sourceType: objet.type, lien })
    }
  }
  return entrants
}

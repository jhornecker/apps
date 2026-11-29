import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { typeDepuisId, type ObjetId, type TypeObjet } from './id.ts'
import type { Lien } from './liens.ts'
import type { Objet } from './objets/index.ts'
import { ClassementTime, StatutApplication } from './objets/application.ts'

/**
 * Couples (type source, lien, type cible) autorisés au MVP : la table de `docs/spec.md › Types de liens`
 * (hors capacités, du lot 2). Un lien hors table est rejeté par le domaine.
 */
export const COUPLES = [
  ['gap', 'sert', 'enjeu'],
  ['gap', 'porte_sur', 'application'],
  ['initiative', 'vise', 'gap'],
  ['initiative', 'touche', 'application'],
  ['initiative', 'evaluee_sur', 'regle'],
  ['adr', 'decide_pour', 'initiative'],
  ['adr', 'inscrit_a', 'revue'],
  ['adr', 'agit_sur', 'regle'],
  ['adr', 'modifie', 'application'],
  ['adr', 'accepte', 'nc'],
  ['adr', 'remplace', 'adr'],
  ['nc', 'viole', 'regle'],
  ['nc', 'concerne', 'initiative'],
  ['nc', 'concerne', 'application'],
  ['nc', 'remediee_par', 'gap'],
  ['revue', 'traite', 'initiative'],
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
  const cibleType = typeDepuisId(lien.cible)
  if (cibleType === null || !coupleAutorise(sourceType, lien.type, cibleType)) {
    return err({ code: 'lien_couple_interdit', source: sourceType, lien: lien.type, cible: lien.cible })
  }
  return ok(lien)
}

/** La valeur d'un lien `modifie` doit appartenir au champ visé : un classement TIME ou un statut d'application. */
export const valeurModifieValide = (champ: 'time' | 'statut', valeur: string): boolean =>
  (champ === 'time' ? ClassementTime : StatutApplication).safeParse(valeur).success

/** Toutes les violations des liens d'un objet : couple interdit, lien vers soi-même, lien en double. */
export const erreursLiens = (objet: Pick<Objet, 'id' | 'type' | 'liens'>): readonly ErreurMetier[] => {
  const erreurs: ErreurMetier[] = []
  const vus = new Set<string>()
  for (const lien of objet.liens) {
    const verdict = verifierLien(objet.type, lien)
    if (!verdict.ok) erreurs.push(verdict.erreur)
    if (lien.cible === objet.id) erreurs.push({ code: 'lien_vers_soi_meme', lien: lien.type, cible: lien.cible })
    if (lien.type === 'modifie' && lien.valeur !== null && !valeurModifieValide(lien.champ, lien.valeur)) {
      erreurs.push({ code: 'validation', chemin: 'lien.valeur', detail: 'valeur_invalide' })
    }
    const cle = `${lien.type}>${lien.cible}`
    if (vus.has(cle)) erreurs.push({ code: 'lien_en_double', lien: lien.type, cible: lien.cible })
    vus.add(cle)
  }
  return erreurs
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

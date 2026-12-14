/** Noms servis par l'API à côté des identifiants d'auteur (`noms` des lectures) : nom et direction, jamais d'adresse. Un identifiant inconnu en est absent. */
export type NomsApi = Readonly<Record<string, { readonly nom: string; readonly direction: string | null }>>

/** Nom à afficher d'une personne : celui de l'annuaire, sinon son identifiant tel quel (jamais d'erreur). */
export const nomAffiche = (noms: NomsApi | undefined, id: string | null | undefined): string => noms?.[id ?? '']?.nom ?? id ?? ''

/** Initiales d'un identifiant de personne (`a.durand` → `AD`, `Anne Durand` → `AD`) ; `?` si rien d'exploitable. */
export const initiales = (identifiant: string | null | undefined): string => {
  const parties = (identifiant ?? '').split(/[.\s_@-]+/).filter((p) => /\p{L}/u.test(p))
  const lettres = parties.slice(0, 2).map((p) => [...p].find((c) => /\p{L}/u.test(c)) ?? '')
  const r = lettres.join('').toUpperCase()
  return r === '' ? '?' : r
}

/** Hauteur d'une zone de texte qui grandit avec son contenu, bornée : jamais sous `min`, jamais au-delà de `max` (alors elle défile). */
export const hauteurAuto = (contenu: number, min: number, max: number): number => Math.min(Math.max(contenu, min), max)

/**
 * Personne désignée telle que l'API la sert et l'accepte (LLD annuaire-partout § 4) : un texte libre, ou une référence d'annuaire `{ annuaire: id }`.
 * Les formulaires manipulent des chaînes : la forme annuaire s'y écrit avec un préfixe privé (`encoderPersonne`), qu'aucune saisie au clavier ne produit.
 */
export type PersonneApi = string | { readonly annuaire: string }

export type { PersonneTrouvee, ResultatRecherchePersonnes } from '../api/parametrage.types'

/** Caractère d'usage privé : marque une référence d'annuaire dans une saisie de formulaire. */
const PREFIXE_ANNUAIRE = '\uE000'

export const estAnnuaire = (p: unknown): p is { readonly annuaire: string } => typeof p === 'object' && p !== null && typeof (p as { annuaire?: unknown }).annuaire === 'string'

/** Valeur de formulaire d'une personne désignée : le texte, ou le préfixe suivi de l'identifiant d'annuaire ; vide si nulle. */
export const encoderPersonne = (p: unknown): string => (estAnnuaire(p) ? `${PREFIXE_ANNUAIRE}${p.annuaire}` : typeof p === 'string' ? p : '')
/** Identifiant d'annuaire d'une valeur de formulaire, ou `null` pour un texte libre. */
export const idAnnuaireSaisi = (saisie: string): string | null => (saisie.startsWith(PREFIXE_ANNUAIRE) ? saisie.slice(PREFIXE_ANNUAIRE.length) : null)
/** Valeur à envoyer au serveur pour une saisie : `{ annuaire }` ou le texte rogné. */
export const decoderPersonne = (saisie: string): PersonneApi => {
  const id = idAnnuaireSaisi(saisie)
  return id === null ? saisie.trim() : { annuaire: id }
}
/** Caractère d'usage privé : sépare les personnes d'une saisie à choix multiple (membres d'une instance). */
const SEPARATEUR_PERSONNES = '\uE001'
/** Valeur de formulaire d'une liste de personnes désignées : les valeurs de `encoderPersonne`, séparées. */
export const joindrePersonnes = (saisies: readonly string[]): string => saisies.join(SEPARATEUR_PERSONNES)
/** Valeurs de formulaire (une par personne) d'une saisie à choix multiple, sans vide. */
export const separerPersonnes = (saisie: string): string[] => saisie.split(SEPARATEUR_PERSONNES).map((s) => s.trim()).filter((s) => s !== '')
/** Valeur à envoyer au serveur pour une saisie à choix multiple : personnes de l'annuaire ou textes libres, sans doublon. */
export const decoderPersonnes = (saisie: string): PersonneApi[] => {
  const vues = new Set<string>()
  return separerPersonnes(saisie).filter((s) => (vues.has(s) ? false : (vues.add(s), true))).map(decoderPersonne)
}
/** Valeur de formulaire d'une liste de personnes désignées telle que l'API la sert (vide si absente). */
export const encoderPersonnes = (liste: unknown): string => (Array.isArray(liste) ? joindrePersonnes(liste.map(encoderPersonne).filter((s) => s !== '')) : '')

/** Nom affiché d'une personne désignée : le texte, ou le nom d'annuaire (repli sur l'identifiant). */
/** Identifiant lisible (`p.morel`) : deux mots minuscules séparés par `.`, `_` ou `-`, le premier hors `u-` ; même règle que le serveur (`nomDepuisIdentifiant`). */
const IDENTIFIANT_NOMINATIF = /^(?!u[._-])[a-z]+(?:[._-][a-z]{2,})+$/
const lisible = (id: string): string => (IDENTIFIANT_NOMINATIF.test(id) ? id.split(/[._-]/).map((m) => (m.length === 1 ? `${m.toUpperCase()}.` : `${m.charAt(0).toUpperCase()}${m.slice(1)}`)).join(' ') : id)

/** Personne désignée en clair : le nom de l'annuaire ou du jeu, sinon un texte en forme d'identifiant se lit `P. Morel` ; un texte ordinaire reste tel quel. */
export const libellePersonne = (p: unknown, noms: NomsApi | undefined): string => (estAnnuaire(p) ? nomAffiche(noms, p.annuaire) : typeof p === 'string' ? (noms?.[p]?.nom ?? lisible(p)) : '')

/** Temporisation de la recherche d'une personne dans l'annuaire (anti-rebond de la frappe). */
export const PERSONNES_DELAI_MS = 250

import { z } from 'zod'
import { ROLES } from './role.ts'
import { Instant } from './temps.ts'

/**
 * Annuaire des personnes (UX-E15-F07, LLD § 2.4 bis) : Cadre ne stocke aucune personne, il relaie le CIAM. Ce fichier ne porte
 * que les types, les règles pures et les domaines de messagerie (F08) ; aucun libellé (ils sont dans `locales/fr`).
 */

// ---- Domaines de messagerie autorisés (UX-E15-F08) ----

/** `URL` est global dans tous les moteurs visés (Node, navigateur de la maquette) ; la config du domaine n'en charge pas les types. Sert à la conversion IDN → punycode. */
declare const URL: new (url: string) => { readonly hostname: string }

const MOTIF_DOMAINE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/

/** Normalise un domaine : minuscules, IDN en punycode, point final retiré. `undefined` si invalide. */
export const normaliserDomaineMessagerie = (brut: string): string | undefined => {
  const nettoye = brut.trim().toLowerCase().replace(/\.$/, '')
  if (nettoye === '' || /[\s@/:?#\\]/.test(nettoye)) return undefined
  let ascii: string
  try {
    ascii = new URL(`http://${nettoye}`).hostname
  } catch {
    return undefined
  }
  return MOTIF_DOMAINE.test(ascii) ? ascii : undefined
}

/** Liste « a.fr, b.com » → domaines normalisés et dédoublonnés ; `undefined` si un élément est invalide. Liste vide : aucun filtre. */
export const lireDomainesMessagerie = (brut: string | undefined): readonly string[] | undefined => {
  const sortie: string[] = []
  for (const element of (brut ?? '').split(',')) {
    if (element.trim() === '') continue
    const d = normaliserDomaineMessagerie(element)
    if (d === undefined) return undefined
    if (!sortie.includes(d)) sortie.push(d)
  }
  return sortie
}

const MOTIF_ADRESSE = /^[^\s@<>()[\]\\,;:"']{1,64}@[^\s@]{3,253}$/

/** Normalise une adresse (minuscules, domaine IDN en punycode) ; `undefined` si elle est invalide. */
export const normaliserAdresse = (brut: string): string | undefined => {
  const t = brut.trim().toLowerCase()
  if (t.length > 254 || !MOTIF_ADRESSE.test(t)) return undefined
  const [local = '', domaine = ''] = t.split('@')
  const d = normaliserDomaineMessagerie(domaine)
  return d === undefined ? undefined : `${local}@${d}`
}

/** Une adresse est admise si son domaine est EXACTEMENT l'un des domaines ou un de ses sous-domaines (jamais un simple suffixe de texte). Liste vide : aucun filtre. */
export const adresseDansDomaines = (adresse: string, domaines: readonly string[]): boolean => {
  if (domaines.length === 0) return true
  const a = normaliserAdresse(adresse)
  if (a === undefined) return false
  const domaine = a.slice(a.indexOf('@') + 1)
  return domaines.some((d) => domaine === d || domaine.endsWith(`.${d}`))
}

// ---- Personnes ----

/**
 * Rôles que l'annuaire propose : ceux de `ROLES` + `responsable_production` (décide au comité de mise en production, droits du lecteur ailleurs),
 * sans doublon. Liste propre à l'annuaire : quand `ROLES` portera lui-même `responsable_production`, cette liste reste correcte.
 */
export const ROLES_ANNUAIRE = [...ROLES.filter((r: string) => r !== 'responsable_production'), 'responsable_production'] as const
export const RoleAnnuaire = z.enum(ROLES_ANNUAIRE)
export type RoleAnnuaire = z.infer<typeof RoleAnnuaire>

export const OrigineCompte = z.enum(['sso', 'invite'])
export type OrigineCompte = z.infer<typeof OrigineCompte>

/** Une personne telle que l'annuaire du CIAM la rend. `role` nul : compte présent (SSO) mais sans rôle sur l'application du client. */
export const PersonneAnnuaire = z.strictObject({
  id: z.string().min(1).max(200),
  nom: z.string().min(1).max(200),
  adresse: z.string().min(3).max(254),
  role: RoleAnnuaire.nullable(),
  origine: OrigineCompte,
  derniereConnexion: Instant.nullable(),
  invitationEnvoyeeLe: Instant.nullable(),
  /** Direction (Graph : `department`), facultative : absente, elle vaut `null`. Sert à l'affichage des noms (LLD annuaire-partout § 3). */
  direction: z.string().min(1).max(200).nullable().optional(),
})
export type PersonneAnnuaire = z.infer<typeof PersonneAnnuaire>

/** Rôle présélectionné à l'invitation (maquette) : le moins de droits. */
export const ROLE_INVITATION_PAR_DEFAUT: RoleAnnuaire = 'lecteur'

export const RaisonGestePersonne = z.enum(['dernier_architecte', 'propre_role', 'sans_role'])
export type RaisonGestePersonne = z.infer<typeof RaisonGestePersonne>
export const GestePersonne = z.strictObject({ permis: z.boolean(), raison: RaisonGestePersonne.optional() })
export type GestePersonne = z.infer<typeof GestePersonne>
export const GestesPersonne = z.strictObject({ changerRole: GestePersonne, retirer: GestePersonne })
export type GestesPersonne = z.infer<typeof GestesPersonne>

/**
 * Gestes d'une personne, servis par le serveur (le front n'en déduit aucun). Le dernier architecte ne peut être ni rétrogradé ni retiré ;
 * on ne quitte pas soi-même le rôle d'architecte ; un compte sans rôle n'a rien à retirer. `architectes` : nombre d'architectes de l'annuaire.
 */
export const gestesPersonne = (personne: Pick<PersonneAnnuaire, 'id' | 'role'>, contexte: { readonly par: string; readonly architectes: number }): GestesPersonne => {
  if (personne.role === null) return { changerRole: { permis: true }, retirer: { permis: false, raison: 'sans_role' } }
  if (personne.role !== 'architecte') return { changerRole: { permis: true }, retirer: { permis: true } }
  const raison: RaisonGestePersonne | undefined = contexte.architectes <= 1 ? 'dernier_architecte' : personne.id === contexte.par ? 'propre_role' : undefined
  const geste: GestePersonne = raison === undefined ? { permis: true } : { permis: false, raison }
  return { changerRole: geste, retirer: geste }
}

export const compterParRole = (personnes: readonly Pick<PersonneAnnuaire, 'role'>[]): readonly { readonly role: RoleAnnuaire; readonly nombre: number }[] =>
  ROLES_ANNUAIRE.map((role) => ({ role, nombre: personnes.filter((p) => p.role === role).length }))

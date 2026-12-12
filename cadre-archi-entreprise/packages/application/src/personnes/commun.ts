import { compterParRole, err, GestesPersonne, gestesPersonne, Instant, OrigineCompte, PersonneAnnuaire, RoleAnnuaire, ROLE_INVITATION_PAR_DEFAUT, ROLES_ANNUAIRE, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { AnnuairePersonnes } from '../ports/annuaire-personnes.ts'
import type { Horloge } from '../ports/horloge.ts'
import type { Journal } from '../ports/journal.ts'
import type { DepsSecurite } from '../securite/autoriser.ts'

/** Dépendances des use cases de l'annuaire (UX-E15-F07). `nomClient` : nom d'affichage du client, facultatif ; `journalTechnique` : journal structuré, facultatif. */
export type DepsPersonnes = DepsSecurite & { readonly annuaire: AnnuairePersonnes; readonly horloge: Horloge; readonly nomClient?: string | undefined; readonly journalTechnique?: Journal | undefined }

export const LignePersonne = PersonneAnnuaire.extend({ moi: z.boolean(), gestes: GestesPersonne })
export type LignePersonne = z.infer<typeof LignePersonne>

/**
 * Lecture de l'écran Paramétrage > Utilisateurs : tout est calculé ici. `aTraiter` : comptes présents (SSO) sans rôle, en tête de l'écran,
 * le plus récent d'abord ; `personnes` : celles qui ont un rôle, par nom ; `filtres` : un compteur par rôle ; `domaines` : en lecture seule.
 * `maintenant` fixe le « hier » et le « il y a 3 jours » du front (il ne lit pas l'horloge du navigateur).
 */
export const LecturePersonnes = z.strictObject({
  client: z.string().nullable(),
  maintenant: Instant,
  moi: z.string(),
  domaines: z.array(z.string()),
  aTraiter: z.array(LignePersonne),
  personnes: z.array(LignePersonne),
  total: z.number().int(),
  filtres: z.array(z.strictObject({ role: RoleAnnuaire, nombre: z.number().int() })),
  roles: z.array(RoleAnnuaire),
  roleParDefaut: RoleAnnuaire,
})
export type LecturePersonnes = z.infer<typeof LecturePersonnes>

/** Annonce de l'onglet : l'écran n'existe que si un annuaire est configuré ET que l'appelant est architecte (jamais une erreur, jamais de détail). */
export const AccesPersonnes = z.strictObject({ ouvert: z.boolean() })
export type AccesPersonnes = z.infer<typeof AccesPersonnes>

export const OrigineCompteSortie = OrigineCompte

const ordreNom = (a: { nom: string }, b: { nom: string }): number => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' })

export const composerLecture = (personnes: readonly PersonneAnnuaire[], par: string, deps: DepsPersonnes): LecturePersonnes => {
  const architectes = personnes.filter((p) => p.role === 'architecte').length
  const ligne = (p: PersonneAnnuaire): LignePersonne => ({ ...p, moi: p.id === par, gestes: gestesPersonne(p, { par, architectes }) })
  const avecRole = personnes.filter((p) => p.role !== null)
  return {
    client: deps.nomClient ?? null,
    maintenant: deps.horloge.maintenant(),
    moi: par,
    domaines: [...deps.annuaire.domainesAutorises()],
    aTraiter: personnes.filter((p) => p.role === null).sort((a, b) => (b.derniereConnexion ?? '').localeCompare(a.derniereConnexion ?? '') || ordreNom(a, b)).map(ligne),
    personnes: [...avecRole].sort(ordreNom).map(ligne),
    total: avecRole.length,
    filtres: compterParRole(avecRole).map((c) => ({ role: c.role, nombre: c.nombre })),
    roles: [...ROLES_ANNUAIRE],
    roleParDefaut: ROLE_INVITATION_PAR_DEFAUT,
  }
}

export const refuser = (raison: Extract<ErreurCommande, { code: 'personne_refusee' }>['raison']): Result<never, ErreurCommande> => err({ code: 'personne_refusee', raison })

/** Identifiant de l'utilisateur courant dans l'annuaire du CIAM (`oid` d'Entra), à défaut son `sub`. */
export const idAnnuaireDe = (u: { readonly id: string; readonly idAnnuaire?: string }): string => u.idAnnuaire ?? u.id

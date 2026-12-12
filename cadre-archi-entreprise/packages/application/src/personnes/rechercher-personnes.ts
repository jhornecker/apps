import { cleTag, err, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsPersonnes } from './commun.ts'

export const RECHERCHE_PERSONNES_MIN = 2
export const RECHERCHE_PERSONNES_MAX = 80
export const RECHERCHE_PERSONNES_RESULTATS = 10

/** Une suggestion : l'identifiant d'annuaire, le nom et la direction. Jamais l'adresse ni le rôle (LLD annuaire-partout § 4). */
export const PersonneTrouvee = z.strictObject({ id: z.string(), nom: z.string(), direction: z.string().nullable() })
export type PersonneTrouvee = z.infer<typeof PersonneTrouvee>

/** `annuaireActif` faux : aucun annuaire, ou annuaire en échec ; la liste est alors vide et l'écran garde la saisie libre. */
export const ResultatRecherchePersonnes = z.strictObject({ personnes: z.array(PersonneTrouvee), annuaireActif: z.boolean() })
export type ResultatRecherchePersonnes = z.infer<typeof ResultatRecherchePersonnes>

/**
 * Recherche d'une personne à désigner (porteur, responsable) dans l'annuaire du client (LLD annuaire-partout § 4). Réservée à qui a un rôle
 * (contrôlé ici, par `autoriser`). `q` : de 2 à 80 caractères ; filtre sur le nom sans casse ni accents ; 10 résultats au plus, par nom.
 * Un annuaire inactif ou en échec n'est jamais une erreur : liste vide et `annuaireActif: false`.
 */
export const rechercherPersonnes =
  (deps: DepsPersonnes) =>
  async (entree: { readonly q: string }): Promise<Result<ResultatRecherchePersonnes, ErreurCommande>> => {
    const acces = autoriser(deps, 'rechercherPersonnes')
    if (!acces.ok) return acces
    const q = entree.q.trim()
    if (q.length < RECHERCHE_PERSONNES_MIN || q.length > RECHERCHE_PERSONNES_MAX) return err(validation('q', 'longueur_invalide'))
    if (!deps.annuaire.actif) return ok({ personnes: [], annuaireActif: false })
    const lues = await deps.annuaire.lister().catch(() => null)
    if (lues === null || !lues.ok) return ok({ personnes: [], annuaireActif: false })
    const cle = cleTag(q)
    const personnes = lues.valeur
      .filter((p) => cleTag(p.nom).includes(cle))
      .toSorted((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }) || a.id.localeCompare(b.id))
      .slice(0, RECHERCHE_PERSONNES_RESULTATS)
      .map((p): PersonneTrouvee => ({ id: p.id, nom: p.nom, direction: p.direction ?? null }))
    return ok({ personnes, annuaireActif: true })
  }

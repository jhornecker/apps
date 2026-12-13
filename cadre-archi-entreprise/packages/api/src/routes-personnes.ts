import { accesPersonnes, AccesPersonnes, changerRolePersonne, inviterPersonne, LecturePersonnes, listerPersonnes, rechercherPersonnes, RECHERCHE_PERSONNES_MAX, RECHERCHE_PERSONNES_MIN, ResultatRecherchePersonnes, retirerAccesPersonne, type AnnuairePersonnes, type DepsPersonnes } from '@cadre/application'
import { PersonneAnnuaire, RoleAnnuaire } from '@cadre/domaine'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import { limiteStricte } from './limite.ts'
import { decrire } from './catalogue.ts'
import { repondre } from './routes-aide.ts'

/**
 * Paramétrage > Utilisateurs (UX-E15-F07) : une route par use case, aucune règle ici (rôle architecte, domaines, dernier architecte : dans les
 * use cases). Fichier à part : il ne touche ni `routes.ts` ni la composition générale des use cases ; l'annuaire est celui de la configuration
 * (`aucun` par défaut : les routes répondent alors « indisponible » et l'annonce de l'onglet dit « fermé »).
 */
export type DepsRoutesPersonnes = Omit<DepsPersonnes, 'identite' | 'annuaire'> & { readonly annuaire: AnnuairePersonnes }

const strict = z.strictObject
const Invitation = strict({ adresse: z.string().min(1).max(254), nom: z.string().min(1).max(200), role: RoleAnnuaire })
const Changement = strict({ role: RoleAnnuaire })
const Recherche = strict({ q: z.string().min(RECHERCHE_PERSONNES_MIN).max(RECHERCHE_PERSONNES_MAX) })
const Identifiant = strict({ id: z.string().min(1).max(200) })

const invalide = (reponse: FastifyReply, erreur: z.ZodError): FastifyReply => {
  const [p] = erreur.issues
  return reponse.code(400).send({ erreur: { code: 'validation', chemin: p?.path.join('.') ?? '', detail: p?.message ?? 'invalide' } })
}

export const enregistrerRoutesPersonnes = (serveur: FastifyInstance, deps: DepsRoutesPersonnes): void => {
  const cas = (identite: DepsPersonnes['identite']) => ({ ...deps, identite })
  // Écritures : plafond de débit propre (une invitation déclenche un appel au fournisseur d'identité).
  const ecriture = { bodyLimit: 4096, config: limiteStricte(30, 60_000) }

  decrire(serveur, { methode: 'GET', chemin: '/parametrage/personnes/acces', nature: 'lecture' })
  serveur.get('/parametrage/personnes/acces', async (req, reponse) => repondre(reponse, await accesPersonnes(cas(req.identite))(), AccesPersonnes))
  decrire(serveur, { methode: 'GET', chemin: '/parametrage/personnes', operation: 'listerPersonnes', action: 'listerPersonnes', nature: 'lecture' })
  serveur.get('/parametrage/personnes', async (req, reponse) => repondre(reponse, await listerPersonnes(cas(req.identite))(), LecturePersonnes))

  // Recherche d'une personne à désigner (porteur, responsable) : tout rôle (contrôlé dans le use case), nom et direction seulement, plafond de débit propre.
  decrire(serveur, { methode: 'GET', chemin: '/personnes/recherche', operation: 'rechercherPersonnes', action: 'rechercherPersonnes', nature: 'lecture' })
  serveur.get('/personnes/recherche', { config: limiteStricte(120, 60_000) }, async (req, reponse) => {
    const lu = Recherche.safeParse(req.query)
    if (!lu.success) return invalide(reponse, lu.error)
    return repondre(reponse, await rechercherPersonnes(cas(req.identite))(lu.data), ResultatRecherchePersonnes)
  })

  decrire(serveur, { methode: 'POST', chemin: '/parametrage/personnes', operation: 'inviterPersonne', action: 'inviterPersonne', nature: 'commande' })
  serveur.post('/parametrage/personnes', ecriture, async (req, reponse) => {
    const lu = Invitation.safeParse(req.body)
    if (!lu.success) return invalide(reponse, lu.error)
    return repondre(reponse, await inviterPersonne(cas(req.identite))(lu.data), PersonneAnnuaire, 201)
  })

  decrire(serveur, { methode: 'PATCH', chemin: '/parametrage/personnes/:id', operation: 'changerRolePersonne', action: 'changerRolePersonne', nature: 'commande' })
  serveur.patch('/parametrage/personnes/:id', ecriture, async (req, reponse) => {
    const id = Identifiant.safeParse(req.params)
    if (!id.success) return invalide(reponse, id.error)
    const lu = Changement.safeParse(req.body)
    if (!lu.success) return invalide(reponse, lu.error)
    return repondre(reponse, await changerRolePersonne(cas(req.identite))({ id: id.data.id, role: lu.data.role }), PersonneAnnuaire)
  })

  decrire(serveur, { methode: 'DELETE', chemin: '/parametrage/personnes/:id', operation: 'retirerAccesPersonne', action: 'retirerAccesPersonne', nature: 'commande' })
  serveur.delete('/parametrage/personnes/:id', ecriture, async (req, reponse) => {
    const id = Identifiant.safeParse(req.params)
    if (!id.success) return invalide(reponse, id.error)
    const r = await retirerAccesPersonne(cas(req.identite))({ id: id.data.id })
    if (!r.ok) return repondre(reponse, r, z.null())
    return reponse.code(204).send()
  })
}

import type { FastifyInstance } from 'fastify'
import { composerUseCases } from '@cadre/application'
import { IdUtilisateurPerimetre, PerimetreUtilisateur } from '@cadre/domaine'
import { z } from 'zod'
import { EntreeDefinirDirections, EntreeDefinirPlanning } from '@cadre/application'
import { SortieDirections, SortiePerimetres, SortiePlanning } from './sorties.ts'
import { decrire } from './catalogue.ts'
import { commande, lecture, repondre } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'

export const enregistrerRoutesPerimetres = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  // Périmètres déclarés du Flash (LLD flash-profil 2.3), architecte : le fichier se lit et se remplit sans écran en V1 ; ajout en fin de bloc
  lecture(serveur, deps, '/settings/scopes', z.strictObject({}), SortiePerimetres, (c) => c.lirePerimetres())
  // Directions proposées au champ sponsor (UX-E40, RG-PB-08) : lues par tout rôle, remplacées par l'architecte
  lecture(serveur, deps, '/settings/directions', z.strictObject({}), SortieDirections, (c) => c.lireDirections())
  commande(serveur, deps, 'definirDirections', EntreeDefinirDirections, SortieDirections, (c, e) => c.definirDirections(e))
  // Borne de durée d'un lot et d'une initiative (UX-E40, RG-LOT-04) : lue par tout rôle, réglée par l'architecte
  lecture(serveur, deps, '/settings/planning', z.strictObject({}), SortiePlanning, (c) => c.lirePlanning())
  commande(serveur, deps, 'definirPlanning', EntreeDefinirPlanning, SortiePlanning, (c, e) => c.definirPlanning(e))
  decrire(serveur, { methode: 'PUT', chemin: '/settings/scopes/:utilisateur', operation: 'definirPerimetre', action: 'definirPerimetre', nature: 'commande' })
  serveur.put('/settings/scopes/:utilisateur', { bodyLimit: 4 * 1024 }, async (req, reponse) => {
    const utilisateur = IdUtilisateurPerimetre.safeParse((req.params as { utilisateur?: unknown }).utilisateur)
    const perimetre = PerimetreUtilisateur.safeParse(req.body ?? {})
    if (!utilisateur.success || !perimetre.success) {
      const [p] = (utilisateur.success ? perimetre.error : utilisateur.error)?.issues ?? []
      return reponse.code(400).send({ erreur: { code: 'validation', chemin: utilisateur.success ? (p?.path.join('.') ?? '') : 'utilisateur', detail: p?.message ?? 'invalide' } })
    }
    const r = await composerUseCases({ ...deps, identite: req.identite }).definirPerimetre({ utilisateur: utilisateur.data, ...perimetre.data })
    return repondre(reponse, r, SortiePerimetres, 200, deps.extensions)
  })
}

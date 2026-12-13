import type { FastifyInstance } from 'fastify'
import { composerUseCases } from '@cadre/application'
import { IdUtilisateurPerimetre, PerimetreUtilisateur } from '@cadre/domaine'
import { z } from 'zod'
import { SortiePerimetres } from './sorties.ts'
import { decrire } from './catalogue.ts'
import { lecture, repondre } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'

export const enregistrerRoutesPerimetres = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  // Périmètres déclarés du Flash (LLD flash-profil 2.3), architecte : le fichier se lit et se remplit sans écran en V1 ; ajout en fin de bloc
  lecture(serveur, deps, '/parametrage/perimetres', z.strictObject({}), SortiePerimetres, (c) => c.lirePerimetres())
  decrire(serveur, { methode: 'PUT', chemin: '/parametrage/perimetres/:utilisateur', operation: 'definirPerimetre', action: 'definirPerimetre', nature: 'commande' })
  serveur.put('/parametrage/perimetres/:utilisateur', { bodyLimit: 4 * 1024 }, async (req, reponse) => {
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

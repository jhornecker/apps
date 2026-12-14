import { SchemaEntreeExporterListe, SchemaEntreeTransformerTags } from '@cadre/application'
import { IniId, ok } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { composerUseCases } from '@cadre/application'
import { z } from 'zod'
import { commande, lecture, repondre, type DepsRoutes } from './routes-aide.ts'
import { decrire } from './catalogue.ts'
import { limiteStricte } from './limite.ts'
import { SortieEnjeuxServis, SortieExportListe, SortieParcTags, SortieTransformerTags } from './sorties.ts'

/**
 * Lien direct initiative → enjeu, tags « Famille : valeur » et export de la liste (LLD initiative-enjeu-tags § 2.3). Écriture du lien : `gererLien`
 * (route existante). Ici : deux lectures, la transformation groupée des tags, et l'export (POST parce que l'entrée est un objet ; rien n'est écrit ni stocké).
 */
export const enregistrerRoutesEnjeuxTags = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  lecture(serveur, deps, '/served-stakes', z.object({ initiative: IniId }), SortieEnjeuxServis, (c, e) => c.enjeuxServis(e))
  lecture(serveur, deps, '/tags/estate', z.object({ type: z.literal('initiative') }), SortieParcTags, (c, e) => c.parcTags(e))
  // Renommer, fusionner, supprimer : tout ou rien, réservé à l'architecte (contrôlé dans le use case), débit limité.
  commande(serveur, deps, 'transformerTags', SchemaEntreeTransformerTags, SortieTransformerTags, (c, e) => c.transformerTags(e), { bodyLimit: 8 * 1024, config: limiteStricte(10, 60_000) })
  // Export : fichier en base64 dans la réponse, comme les autres exports (roadmap, notation du parc).
  decrire(serveur, { methode: 'POST', chemin: '/exports/list', operation: 'exporterListe', action: 'exporterListe', nature: 'lecture', sortie: 'fichier' })
  serveur.post('/exports/list', { bodyLimit: 256 * 1024, config: limiteStricte(10, 60_000) }, async (req, reponse) => {
    const lu = SchemaEntreeExporterListe.safeParse(req.body)
    if (!lu.success) {
      const [p] = lu.error.issues
      return reponse.code(400).send({ erreur: { code: 'validation', chemin: p?.path.join('.') ?? '', detail: p?.message ?? 'invalide' } })
    }
    const r = await composerUseCases({ ...deps, identite: req.identite }).exporterListe(lu.data)
    const sortie = r.ok ? ok({ nom: r.valeur.nom, type: r.valeur.type, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64'), taille: r.valeur.contenu.length, lignes: r.valeur.lignes }) : r
    return repondre(reponse, sortie, SortieExportListe, 200, deps.extensions)
  })
}

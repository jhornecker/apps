import type { FastifyInstance } from 'fastify'
import { composerUseCases } from '@cadre/application'
import { LotImport, ObjetPrepare, ResumeLot } from '@cadre/domaine'
import { z } from 'zod'
import { corpsErreur, statutHttp } from './erreurs.ts'
import { decrire } from './catalogue.ts'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { optionnel } from './routes-communs.ts'

export const enregistrerRoutesImportObjets = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  const cleLot = strict({ lot: z.string().max(32), cle: z.string().max(64) })
  commande(serveur, deps, 'corrigerObjetImporte', strict({
    lot: z.string().max(32), cle: z.string().max(64), corrections: z.record(z.string().max(64), z.string().max(20_000)),
  }), ObjetPrepare, (c, e) => c.corrigerObjetImporte(e))
  commande(serveur, deps, 'validerObjetImporte', cleLot, ObjetPrepare, (c, e) => c.validerObjetImporte(e))
  commande(serveur, deps, 'validerObjetsImportes', strict({ lot: z.string().max(32), cles: z.array(z.string().max(64)).max(5000) }), z.object({
    integres: z.array(z.string()),
    refuses: z.array(z.object({ cle: z.string(), erreur: z.looseObject({ code: z.string() }) })),
  }), (c, e) => c.validerObjetsImportes(e))
  commande(serveur, deps, 'rejeterObjetImporte', cleLot, ObjetPrepare, (c, e) => c.rejeterObjetImporte(e))
  commande(serveur, deps, 'arbitrerObjetImporteParAdr', strict({ lot: z.string().max(32), cle: z.string().max(64), decideur: z.string().max(200), titre: optionnel(z.string().max(300)) }), ObjetPrepare, (c, e) => c.arbitrerObjetImporteParAdr({ lot: e.lot, cle: e.cle, decideur: e.decideur, ...(e.titre === undefined ? {} : { titre: e.titre }) }))
  commande(serveur, deps, 'fusionnerObjetImporte', strict({ lot: z.string().max(32), cle: z.string().max(64), avec: z.string().max(32) }), ObjetPrepare, (c, e) => c.fusionnerObjetImporte(e))
  lecture(serveur, deps, '/import/work-packages', z.object({}), z.array(ResumeLot), (c) => c.listerLotsImport())
  lecture(serveur, deps, '/import/work-packages/:lot', z.object({ lot: z.string().max(32) }), LotImport, (c, e) => c.lireLotImport(e))
  decrire(serveur, { methode: 'GET', chemin: '/templates/:gabarit', operation: 'obtenirGabarit', action: 'obtenirGabarit', nature: 'lecture', sortie: 'fichier' })
  serveur.get('/templates/:gabarit', async (req, reponse) => {
    const lu = z.object({ gabarit: z.string().max(32), langue: z.string().max(8).optional() }).safeParse({ ...(req.query as object), ...(req.params as object) })
    if (!lu.success) return reponse.code(400).send({ erreur: { code: 'validation', chemin: 'requete', detail: 'invalide' } })
    const r = await composerUseCases({ ...deps, identite: req.identite }).obtenirGabarit(lu.data)
    if (!r.ok) return reponse.code(statutHttp(r.erreur)).send(corpsErreur(r.erreur))
    return reponse
      .header('content-disposition', `attachment; filename="${r.valeur.nom}"`)
      .header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .send(Buffer.from(r.valeur.contenu))
  })
}

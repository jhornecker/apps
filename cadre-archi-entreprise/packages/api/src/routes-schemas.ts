import type { FastifyInstance } from 'fastify'
import { FORMATS_DOSSIER } from '@cadre/application'
import { IniId, PieceJointe, ContenuSchema, Disposition, NiveauSchema, SourceSchema, ok } from '@cadre/domaine'
import { z } from 'zod'
import { limiteStricte } from './limite.ts'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { optionnel } from './routes-communs.ts'

export const enregistrerRoutesSchemas = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Schémas C1 et C2 (L2-E04) : l'assistant propose la structure, le service dessine ; générer est coûteux, donc limité
  const sortieSchema = z.object({ degrade: z.boolean(), source: SourceSchema, pieces: z.array(PieceJointe) })
  commande(
    serveur, deps, 'genererSchema',
    strict({ initiative: IniId, niveau: NiveauSchema, precision: optionnel(z.string().max(1000)) }),
    sortieSchema,
    (c, e) => c.genererSchema({ initiative: e.initiative, niveau: e.niveau, ...(e.precision === undefined ? {} : { precision: e.precision }) }),
    { config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'regenererSchema',
    strict({ initiative: IniId, niveau: NiveauSchema, contenu: optionnel(ContenuSchema) }),
    sortieSchema,
    (c, e) => c.regenererSchema({ initiative: e.initiative, niveau: e.niveau, ...(e.contenu === undefined ? {} : { contenu: e.contenu }) }),
    { bodyLimit: 256 * 1024, config: limiteStricte(20, 60_000) },
  )
  // Éditeur de graphe (UX-E22) : enregistrer la face actuelle ou cible avec contrôle de version, retirer la cible
  commande(
    serveur, deps, 'enregistrerSchema',
    strict({ initiative: IniId, niveau: NiveauSchema, face: SourceSchema.shape.face, revision: z.number().int().min(0), contenu: ContenuSchema }),
    z.object({ source: SourceSchema, pieces: z.array(PieceJointe), revision: z.number().int() }),
    (c, e) => c.enregistrerSchema(e),
    { bodyLimit: 256 * 1024, config: limiteStricte(20, 60_000) },
  )
  commande(
    serveur, deps, 'retirerCibleSchema',
    strict({ initiative: IniId, niveau: NiveauSchema }),
    z.object({ ok: z.literal(true) }),
    (c, e) => c.retirerCibleSchema(e),
  )
  lecture(
    serveur, deps, '/schemas/:initiative/:niveau', strict({ initiative: IniId, niveau: NiveauSchema }),
    z.object({ schema: z.object({ source: SourceSchema, disposition: Disposition, pptx: PieceJointe.nullable(), fichierSource: PieceJointe }).nullable() }),
    async (c, e) => {
      const r = await c.lireSchema(e)
      return r.ok ? ok({ schema: r.valeur }) : r
    },
  )
  // Dossier d'architecture complet (L2-E04-F02) : photographie versionnée, narration par l'assistant
  commande(
    serveur, deps, 'genererDossier',
    strict({ initiative: IniId, format: z.enum(FORMATS_DOSSIER) }),
    z.object({ degrade: z.boolean(), version: z.number().int().min(1), piece: PieceJointe }),
    (c, e) => c.genererDossier(e),
    { config: limiteStricte(10, 60_000) },
  )
}

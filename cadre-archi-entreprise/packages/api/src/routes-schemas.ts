import type { FastifyInstance } from 'fastify'
import { FORMATS_DOSSIER } from '@cadre/application'
import { IniId, PieceJointe, ContenuSchema, DateIso, Disposition, NiveauSchema, ModeEchange, OrigineSchema, SourceSchema, ok } from '@cadre/domaine'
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
  // Lecture d'un niveau : chemin par ressource (cible) et ancien chemin gardé en alias déprécié tant que le front n'a pas migré
  const Derniere = z.object({ genese: z.object({ origine: OrigineSchema, le: DateIso }), le: DateIso, origine: OrigineSchema, par: z.string() })
  const Flux = z.object({ de: z.string(), vers: z.string(), deNom: z.string(), versNom: z.string(), libelle: z.string(), technologie: z.string(), mode: ModeEchange.nullable() })
  const Boite = z.object({ cle: z.string(), nom: z.string() })
  const Ecart = z.object({
    boitesAjoutees: z.array(Boite), boitesRetirees: z.array(Boite),
    boitesModifiees: z.array(Boite.extend({ champs: z.array(z.enum(['nom', 'type', 'application', 'technologies'])) })),
    fluxAjoutes: z.array(Flux), fluxRetires: z.array(Flux), fluxModifies: z.array(z.object({ avant: Flux, apres: Flux })),
  })
  const sortieLecture = z.object({
    schema: z.object({
      source: SourceSchema, disposition: Disposition, pptx: PieceJointe.nullable(), fichierSource: PieceJointe,
      revision: z.number().int(), derniereVersion: Derniere,
      cible: z.object({ source: SourceSchema, disposition: Disposition, fichier: PieceJointe, revision: z.number().int(), derniereVersion: Derniere }).nullable(),
      ecart: Ecart.nullable(),
    }).nullable(),
  })
  const lireUnSchema = async (c: Parameters<Parameters<typeof lecture>[5]>[0], e: { initiative: IniId; niveau: NiveauSchema }) => {
    const r = await c.lireSchema(e)
    return r.ok ? ok({ schema: r.valeur }) : r
  }
  const entreeLecture = strict({ initiative: IniId, niveau: NiveauSchema })
  lecture(serveur, deps, '/initiatives/:initiative/schemas/:niveau', entreeLecture, sortieLecture, lireUnSchema)
  lecture(serveur, deps, '/schemas/:initiative/:niveau', entreeLecture, sortieLecture, lireUnSchema)
  // Dossier d'architecture complet (L2-E04-F02) : photographie versionnée, narration par l'assistant
  commande(
    serveur, deps, 'genererDossier',
    strict({ initiative: IniId, format: z.enum(FORMATS_DOSSIER) }),
    z.object({ degrade: z.boolean(), version: z.number().int().min(1), piece: PieceJointe }),
    (c, e) => c.genererDossier(e),
    { config: limiteStricte(10, 60_000) },
  )
}

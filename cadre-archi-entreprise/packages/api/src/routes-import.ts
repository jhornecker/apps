import type { FastifyInstance } from 'fastify'
import { MAX_CARACTERES, MAX_DOCUMENTS, NATURES_DOCUMENT } from '@cadre/application'
import { IniId, RequisAvant, Objet, QUESTIONS_QUALIFICATION, LotImport, TYPES_IMPORTABLES } from '@cadre/domaine'
import { z } from 'zod'
import { limiteStricte } from './limite.ts'
import { commande } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { optionnel, CORPS_MAX_IA } from './routes-communs.ts'

export const enregistrerRoutesImport = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Import par gabarits (architecte) : le dépôt est limité plus strictement que le reste de l'API
  const tailleImport = deps.tailleMaxImport ?? 10 * 1024 * 1024
  commande(
    serveur, deps, 'importerDocuments',
    strict({ nom: z.string().max(255), contenuBase64: z.string() }),
    LotImport,
    (c, e) => c.importerDocuments({ nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')) }),
    { bodyLimit: Math.ceil(tailleImport * 1.4) + 4096, config: limiteStricte(5, 60_000) },
  )

  // IA embarquée : appels coûteux, donc limités plus strictement ; le corps est plafonné (413 au-delà).
  commande(
    serveur, deps, 'qualifierDepuisEdb',
    strict({
      id: IniId,
      documents: z.array(strict({ nom: z.string().max(255), nature: z.enum(NATURES_DOCUMENT), texte: z.string().max(MAX_CARACTERES) })).max(MAX_DOCUMENTS),
    }),
    z.object({
      degrade: z.boolean(),
      appliquees: z.array(z.object({ question: z.enum(QUESTIONS_QUALIFICATION), source: z.enum(NATURES_DOCUMENT), extrait: z.string() })),
      ignorees: z.array(z.enum(QUESTIONS_QUALIFICATION)),
      contradictions: z.array(z.object({ question: z.enum(QUESTIONS_QUALIFICATION), detail: z.string() })),
    }),
    (c, e) => c.qualifierDepuisEdb(e),
    { bodyLimit: CORPS_MAX_IA, config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'proposerQualification',
    strict({
      id: IniId,
      documents: optionnel(z.array(strict({ nom: z.string().trim().min(1).max(255), nature: z.enum(NATURES_DOCUMENT), texte: z.string().max(MAX_CARACTERES) })).max(MAX_DOCUMENTS)),
    }),
    z.object({
      degrade: z.boolean(),
      appliquees: z.array(z.object({ question: z.enum(QUESTIONS_QUALIFICATION), source: z.string(), extrait: z.string() })),
      ignorees: z.array(z.enum(QUESTIONS_QUALIFICATION)),
      contradictions: z.array(z.object({ question: z.enum(QUESTIONS_QUALIFICATION), detail: z.string() })),
      ecartees: z.number().int(),
    }),
    (c, e) => c.proposerQualification(e),
    { bodyLimit: CORPS_MAX_IA, config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'genererBrouillonAdr',
    strict({ initiative: IniId, decideur: z.string().max(200), titre: optionnel(z.string().max(300)), bloquant: z.boolean(), requisAvant: optionnel(RequisAvant) }),
    z.object({ adr: Objet, degrade: z.boolean() }),
    (c, e) => c.genererBrouillonAdr(e),
    { config: limiteStricte(10, 60_000) },
  )
  // Import de documents par l'assistant (L2-E03) : jusqu'à 5 documents dans un corps plafonné, appel IA donc limite stricte
  commande(
    serveur, deps, 'extraireDepuisDocuments',
    strict({
      documents: z.array(strict({ nom: z.string().max(255), contenuBase64: z.string() })).min(1).max(MAX_DOCUMENTS),
      types: optionnel(z.array(z.enum(TYPES_IMPORTABLES)).max(TYPES_IMPORTABLES.length)),
    }),
    z.object({ degrade: z.boolean(), lot: LotImport.nullable() }),
    (c, e) => c.extraireDepuisDocuments({ documents: e.documents.map((d) => ({ nom: d.nom, contenu: new Uint8Array(Buffer.from(d.contenuBase64, 'base64')) })), ...(e.types === undefined ? {} : { types: e.types }) }),
    { bodyLimit: Math.ceil(tailleImport * 1.4) + 4096 * MAX_DOCUMENTS, config: limiteStricte(5, 60_000) },
  )
}

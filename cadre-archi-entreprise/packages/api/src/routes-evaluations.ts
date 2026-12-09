import { LectureEvaluation, NoteArchitectureApplication, OngletEvaluations, ResumeEvaluation } from '@cadre/application'
import {
  AppId, AvisFamilleArchitecture, CibleAvis, EvaId, GraviteNc, GrapheEvaluation, InstanceId, IssueContradiction, NiveauSchema, ok, Objet, RegId,
  TAILLE_MAX_GRAPHE_MARKDOWN, VerdictRegle, CleElement,
} from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { limiteStricte } from './limite.ts'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'
import { SortieExportRoadmap } from './sorties.ts'

// Note d'architecture et évaluation datée (UX-E10-L3 : F06, F07). Une route par use case ; entrées strictes, aucune règle ici
// (rôles, figement, cohérence des verdicts : dans les use cases).

const nul = <T extends z.ZodType>(s: T) => s.nullable().optional()
const strict = z.strictObject
const texte = (max: number) => nul(z.string().max(max))
const PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'

export const enregistrerRoutesEvaluations = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  // F06 : note d'architecture à trois niveaux
  commande(serveur, deps, 'noterArchitecture', strict({ id: AppId, note: z.number().int().nullable(), commentaire: texte(1000) }), Objet, (c, e) => c.noterArchitecture(e))
  commande(serveur, deps, 'evaluerFamilles', strict({ id: AppId, avis: z.array(strict({ cible: CibleAvis, avis: AvisFamilleArchitecture.nullable() })).min(1).max(50) }), Objet, (c, e) => c.evaluerFamilles(e))
  lecture(serveur, deps, '/applications/:id/architecture', z.object({ id: AppId }), NoteArchitectureApplication, (c, e) => c.lireNoteArchitecture(e))
  // F07 : évaluation d'architecture datée
  commande(serveur, deps, 'lancerEvaluation', strict({ application: AppId, titre: z.string().max(200).optional() }), Objet, (c, e) => c.lancerEvaluation(e))
  commande(serveur, deps, 'modifierGraphe', strict({ id: EvaId, graphe: GrapheEvaluation }), Objet, (c, e) => c.modifierGraphe(e), { bodyLimit: 256 * 1024 })
  commande(serveur, deps, 'importerGrapheMarkdown', strict({ id: EvaId, markdown: z.string().max(TAILLE_MAX_GRAPHE_MARKDOWN) }), Objet, (c, e) => c.importerGrapheMarkdown(e), { bodyLimit: 1024 * 1024 })
  commande(serveur, deps, 'trancherContradiction', strict({
    id: EvaId, cle: CleElement, issue: IssueContradiction.nullable(), retenue: nul(z.number().int().min(0).max(4)), question: texte(1000),
  }), Objet, (c, e) => c.trancherContradiction(e))
  commande(serveur, deps, 'validerGraphe', strict({ id: EvaId }), Objet, (c, e) => c.validerGraphe(e))
  commande(serveur, deps, 'enregistrerVerdict', strict({
    id: EvaId, regle: RegId, statut: VerdictRegle.nullable(), gravite: nul(GraviteNc), question: texte(1000), raison: texte(500), explication: texte(2000),
    preuve: nul(strict({ source: z.string().trim().min(1).max(200), repere: texte(80), extrait: texte(1000) })), appui: nul(CleElement),
  }), Objet, (c, e) => c.enregistrerVerdict(e), { bodyLimit: 16 * 1024 })
  commande(serveur, deps, 'creerNcDepuisEvaluation', strict({ id: EvaId, regles: z.array(RegId).max(300).optional() }), z.object({ evaluation: Objet, nc: z.array(Objet) }), (c, e) => c.creerNcDepuisEvaluation(e))
  commande(serveur, deps, 'redigerAdrEvaluation', strict({ id: EvaId, decideur: z.string().trim().min(1).max(200), seance: InstanceId.optional() }), Objet, (c, e) => c.redigerAdrEvaluation(e))
  commande(serveur, deps, 'validerEvaluation', strict({ id: EvaId }), Objet, (c, e) => c.validerEvaluation(e))
  commande(serveur, deps, 'telechargerSchemaEvaluation', strict({ id: EvaId, niveau: NiveauSchema }), SortieExportRoadmap, async (c, e) => {
    const r = await c.telechargerSchemaEvaluation(e)
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  })
  // F13 : verdicts proposés par l'assistant (à la demande, limite stricte), retenus ou rejetés par l'architecte
  commande(serveur, deps, 'proposerVerdicts', strict({ id: EvaId }), z.object({ degrade: z.boolean(), propositions: z.number().int(), sansPreuve: z.number().int(), architecture: z.boolean() }),
    (c, e) => c.proposerVerdicts(e), { bodyLimit: 1024, config: limiteStricte(5, 60_000) })
  commande(serveur, deps, 'retenirVerdictsProposes', strict({ id: EvaId, regles: z.array(RegId).min(1).max(300).optional() }),
    z.object({ evaluation: Objet, retenues: z.array(z.string()), ignorees: z.array(z.string()) }), (c, e) => c.retenirVerdictsProposes(e), { bodyLimit: 16 * 1024 })
  commande(serveur, deps, 'ecarterVerdictPropose', strict({ id: EvaId, regle: RegId }), Objet, (c, e) => c.ecarterVerdictPropose(e))
  lecture(serveur, deps, '/evaluations/:id', z.object({ id: EvaId }), LectureEvaluation, (c, e) => c.lireEvaluation(e))
  lecture(serveur, deps, '/applications/:id/evaluations/onglet', z.object({ id: AppId }), OngletEvaluations, (c, e) => c.lireOngletEvaluations(e))
  lecture(serveur, deps, '/applications/:id/evaluations', z.object({ id: AppId }), z.array(ResumeEvaluation), (c, e) => c.listerEvaluations({ application: e.id }))
}

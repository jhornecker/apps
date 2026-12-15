import type { FastifyInstance } from 'fastify'
import { FICHIER_TRANSCRIPTION_MAX, SortieNoms } from '@cadre/application'
import { DecisionId, DateIso, IniId, IssueDecision, InstanceId, PieceJointe, ComparablesProposes, Jurisprudence, FournisseurTranscription, Transcription, PropositionsRevue, TacheProposee, ok } from '@cadre/domaine'
import { z } from 'zod'
import { limiteStricte } from './limite.ts'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { optionnel, Id } from './routes-communs.ts'

export const enregistrerRoutesTranscription = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Transcription des revues (L2-E05) : le fichier ou la réunion vient de l'architecte, le contenu reste une donnée non fiable
  commande(
    serveur, deps, 'importerTranscription',
    strict({
      revue: InstanceId, fournisseur: FournisseurTranscription, reunion: optionnel(z.string().max(2048)),
      fichier: optionnel(strict({ nom: z.string().max(255), contenuBase64: z.string() })),
    }),
    z.object({
      piece: PieceJointe,
      transcription: z.object({
        fournisseur: FournisseurTranscription, reference: z.string(), importeLe: DateIso, importePar: z.string(), intervenants: z.array(z.string()),
        nombreSegments: z.number().int(), empreinte: z.string(),
      }),
    }),
    (c, e) => c.importerTranscription({
      revue: e.revue, fournisseur: e.fournisseur, ...(e.reunion === undefined ? {} : { reunion: e.reunion }),
      ...(e.fichier === undefined ? {} : { fichier: { nom: e.fichier.nom, contenu: new Uint8Array(Buffer.from(e.fichier.contenuBase64, 'base64')) } }),
    }),
    { bodyLimit: Math.ceil(FICHIER_TRANSCRIPTION_MAX * 1.4) + 4096, config: limiteStricte(10, 60_000) },
  )
  lecture(
    serveur, deps, '/instances/:revue/transcription', strict({ revue: InstanceId }),
    z.object({ vue: z.object({ transcription: Transcription, piece: PieceJointe, empreinte: z.string(), noms: SortieNoms }).nullable() }),
    async (c, e) => {
      const r = await c.lireTranscriptionRevue(e)
      return r.ok ? ok({ vue: r.valeur }) : r
    },
  )
  lecture(serveur, deps, '/instances/:revue/invitation', strict({ revue: InstanceId }), z.object({ sujet: z.string(), texte: z.string() }), (c, e) => c.lireInvitationRevue(e))
  lecture(
    serveur, deps, '/transcriptions/providers', strict({}),
    z.object({ fournisseurs: z.array(FournisseurTranscription), defaut: FournisseurTranscription }),
    (c) => c.lireFournisseursTranscription(),
  )
  // Issues et actions proposées par l'assistant (L2-E05-F02) : l'architecte propose et valide, le décideur applique
  const vueErreurs = z.looseObject({ code: z.string() })
  commande(
    serveur, deps, 'proposerIssuesDepuisTranscription', strict({ revue: InstanceId }),
    z.object({ degrade: z.boolean(), propositions: PropositionsRevue.nullable() }),
    (c, e) => c.proposerIssuesDepuisTranscription(e),
    { config: limiteStricte(10, 60_000) },
  )
  commande(serveur, deps, 'retenirCompteRendu', strict({ revue: InstanceId, remplacer: z.boolean().optional() }), z.looseObject({ id: z.string() }), (c, e) => c.retenirCompteRendu(e))
  commande(
    serveur, deps, 'proposerDepuisTranscription', strict({ revue: InstanceId }),
    z.object({ degrade: z.boolean(), propositions: PropositionsRevue.nullable() }),
    (c, e) => c.proposerDepuisTranscription(e),
    { config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'validerPropositionsRevue',
    strict({
      revue: InstanceId,
      issues: z.array(strict({
        adr: DecisionId, decision: z.enum(['retenir', 'ecarter']), issue: optionnel(IssueDecision), taches: optionnel(z.array(TacheProposee).max(5)), commentaire: optionnel(z.string().max(1000)),
      })).max(100),
      actions: z.array(strict({
        index: z.number().int().min(0).max(99), decision: z.enum(['retenir', 'ecarter']), libelle: optionnel(z.string().max(1000)),
        responsable: optionnel(z.string().max(200)), echeance: optionnel(z.string().max(10)),
      })).max(100),
    }),
    z.object({ propositions: PropositionsRevue, actionsAjoutees: z.number().int() }),
    (c, e) => c.validerPropositionsRevue({
      revue: e.revue,
      issues: e.issues.map((i) => ({ adr: i.adr, decision: i.decision, ...(i.issue === undefined ? {} : { issue: i.issue }), ...(i.taches === undefined ? {} : { taches: i.taches }), ...(i.commentaire === undefined ? {} : { commentaire: i.commentaire }) })),
      actions: e.actions.map((a) => ({ index: a.index, decision: a.decision, ...(a.libelle === undefined ? {} : { libelle: a.libelle }), ...(a.responsable === undefined ? {} : { responsable: a.responsable }), ...(a.echeance === undefined ? {} : { echeance: a.echeance }) })),
    }),
  )
  commande(
    serveur, deps, 'appliquerIssuesRetenues', strict({ revue: InstanceId }),
    z.object({ appliquees: z.array(DecisionId), refusees: z.array(z.object({ adr: DecisionId, erreur: vueErreurs })) }),
    (c, e) => c.appliquerIssuesRetenues(e),
  )
  lecture(
    serveur, deps, '/instances/:revue/proposals', strict({ revue: InstanceId }),
    z.object({ vue: z.object({ propositions: PropositionsRevue, piece: PieceJointe, obsolete: z.boolean() }).nullable() }),
    async (c, e) => {
      const r = await c.lirePropositionsRevue(e)
      return r.ok ? ok({ vue: r.valeur }) : r
    },
  )
  // Passages de la transcription importés en commentaires (L2-E05-F03)
  commande(
    serveur, deps, 'importerCommentaires',
    strict({
      revue: InstanceId,
      commentaires: z.array(strict({ objet: Id, segments: z.array(z.number().int().min(1).max(20_000)).min(1).max(5), note: optionnel(z.string().max(500)) })).min(1).max(20),
    }),
    z.object({
      importes: z.array(z.object({ objet: Id, segments: z.array(z.number().int()) })),
      ignores: z.array(z.object({ objet: Id, segments: z.array(z.number().int()) })),
    }),
    (c, e) => c.importerCommentaires({ revue: e.revue, commentaires: e.commentaires.map((x) => ({ objet: x.objet, segments: x.segments, ...(x.note === undefined ? {} : { note: x.note }) })) }),
  )
  // Jurisprudence (L2-E06) : lecture ouverte, proposition de l'assistant réservée à l'architecte (limite stricte)
  lecture(serveur, deps, '/case-law/:id', strict({ id: Id }), Jurisprudence, (c, e) => c.lireJurisprudence(e))
  commande(
    serveur, deps, 'proposerDecisionsComparables', strict({ initiative: IniId }), ComparablesProposes,
    (c, e) => c.proposerDecisionsComparables(e),
    { config: limiteStricte(10, 60_000) },
  )
}

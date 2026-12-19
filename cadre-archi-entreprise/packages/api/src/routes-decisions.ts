import type { FastifyInstance } from 'fastify'
import { personneDesignee, PersonneDesignee, DecisionId, DateIso, IniId, IssueDecision, ok, RequisAvant, InstanceId, Objet, PieceJointe, RegId, CodeParametre, NatureEcart, TypeDecision, TypeInstance, AvisArchitecture, OptionId, CLES_AUTOMATIQUES } from '@cadre/domaine'
import { z } from 'zod'
import { commande, lecture } from './routes-aide.ts'
import { GesteDecisionVue } from '@cadre/application'
import type { DepsRoutes } from './routes-aide.ts'
import { sortieObjet, optionnel, PPTX } from './routes-communs.ts'
import { SortieExportRoadmap } from './sorties.ts'

export const enregistrerRoutesDecisions = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Registre des décisions (L4-E07) : les ADR sont des décisions de type `adr`
  commande(serveur, deps, 'redigerBrouillonDecision', strict({
    typeDecision: optionnel(TypeDecision), typeInstance: optionnel(TypeInstance), portefeuille: optionnel(CodeParametre),
    titre: z.string(), decideur: PersonneDesignee, corps: optionnel(z.string()),
    initiative: optionnel(strict({ id: IniId, bloquant: z.boolean(), requisAvant: optionnel(RequisAvant) })),
    regles: optionnel(z.array(strict({ regle: RegId, action: z.enum(['cree', 'modifie']) }))),
  }), sortieObjet, (c, e) => c.redigerBrouillonDecision(e))
  commande(serveur, deps, 'proposerArbitrage', strict({
    nature: NatureEcart, initiatives: z.tuple([IniId, IniId]), ecartJours: z.number().int().min(1).max(100_000).nullable().optional(),
    portefeuille: CodeParametre.nullable().optional(), decideur: optionnel(z.string().max(200)),
  }), z.object({ decision: Objet, corps: z.enum(['redige', 'vide']) }), (c, e) => c.proposerArbitrage(e), { bodyLimit: 16 * 1024 })
  commande(serveur, deps, 'soumettreDecision', strict({ id: DecisionId, motif: optionnel(z.string().max(4000)) }), sortieObjet, (c, e) => c.soumettreDecision(e))
  commande(serveur, deps, 'desinscrireAdr', strict({ revue: InstanceId, id: DecisionId }), sortieObjet, (c, e) => c.desinscrireAdr(e))
  commande(serveur, deps, 'inscrireAdrARevue', strict({
    id: DecisionId, revue: InstanceId, ordre: optionnel(z.number().int().min(1)), dureeMin: optionnel(z.number().int().min(1)),
  }), sortieObjet, (c, e) => c.inscrireAdrARevue(e))
  const tacheNouvelle = strict({ libelle: z.string().max(4000), responsable: personneDesignee(200), echeance: DateIso })
  commande(serveur, deps, 'deciderAdr', strict({
    id: DecisionId, revue: optionnel(InstanceId), issue: IssueDecision, motif: z.string().max(4000), dateRevue: optionnel(DateIso), taches: optionnel(z.array(tacheNouvelle).max(20)),
    avis: optionnel(AvisArchitecture),
  }), sortieObjet, (c, e) => c.deciderAdr({
    id: e.id, issue: e.issue, motif: e.motif, ...(e.revue === undefined ? {} : { revue: e.revue }), ...(e.dateRevue === undefined ? {} : { dateRevue: e.dateRevue }), ...(e.taches === undefined ? {} : { taches: e.taches }),
    ...(e.avis === undefined ? {} : { avis: e.avis }),
  }))
  lecture(serveur, deps, '/decisions/:id/geste', z.object({ id: DecisionId }), GesteDecisionVue, (c, e) => c.lireGesteDecision(e))
  const effetVue = z.object({ code: z.string(), initiative: z.string().nullable(), jours: z.number().nullable(), trimestres: z.number().nullable() })
  commande(serveur, deps, 'comprendreOptionDecision', strict({ id: DecisionId, phrase: z.string().max(600) }),
    z.object({ titre: z.string(), effet: effetVue.nullable(), accepte: z.string(), origine: z.enum(['assistant', 'personne']), degrade: z.boolean() }), (c, e) => c.comprendreOptionDecision(e), { bodyLimit: 4096 })
  commande(serveur, deps, 'proposerOptionsDecision', strict({ id: DecisionId }),
    z.object({ options: z.array(z.object({ titre: z.string(), resume: z.string(), accepte: z.string(), effet: effetVue, origine: z.enum(['assistant', 'calcul']) })), degrade: z.boolean() }), (c, e) => c.proposerOptionsDecision(e), { bodyLimit: 2048 })
  commande(serveur, deps, 'lireActionDecision', strict({ id: DecisionId, phrase: z.string().max(300) }),
    z.object({ libelle: z.string(), responsable: PersonneDesignee.nullable(), echeance: z.string().nullable() }), (c, e) => c.lireActionDecision(e), { bodyLimit: 2048 })
  // Scénarios d'un dossier de porte proposés par l'assistant (UX-E35 § 4.5) : n'écrit rien ; la personne garde, modifie ou retire, puis `definirOptionsDecision` écrit.
  commande(serveur, deps, 'proposerScenariosDossier', strict({ decision: DecisionId, source: z.enum(['pptx', 'echange']), message: optionnel(z.string().max(2000)), piece: optionnel(z.string().max(255)) }),
    z.object({
      source: z.enum(['pptx', 'echange']), degrade: z.boolean(),
      scenarios: z.array(z.object({ titre: z.string(), resume: z.string(), montant: z.number().nullable(), dureeTrimestres: z.number().nullable(), lots: z.array(z.string()), refus: z.string().nullable() })),
    }), (c, e) => c.proposerScenariosDossier({ decision: e.decision, source: e.source, ...(e.message === undefined ? {} : { message: e.message }), ...(e.piece === undefined ? {} : { piece: e.piece }) }), { bodyLimit: 4096 })
  commande(serveur, deps, 'proposerSuitesDecision', strict({ id: DecisionId, option: OptionId }),
    z.object({ actions: z.array(z.object({ libelle: z.string(), responsable: z.string().nullable(), delaiJours: z.number().nullable() })), degrade: z.boolean() }), (c, e) => c.proposerSuitesDecision(e), { bodyLimit: 2048 })
  commande(serveur, deps, 'rendreDecision', strict({
    id: DecisionId, revue: optionnel(InstanceId), optionRetenue: z.union([OptionId, z.literal('aucune')]), motif: optionnel(z.string().max(4000)), retirees: optionnel(z.array(z.enum(CLES_AUTOMATIQUES)).max(20)),
    taches: optionnel(z.array(strict({ libelle: z.string().max(200), responsable: optionnel(personneDesignee(200)), echeance: optionnel(DateIso) })).max(10)),
    accorde: optionnel(strict({ capex: z.number().int().min(0), opex: z.number().int().min(0) })),
    empreintes: z.record(z.string().max(20), z.string().max(64)),
  }), sortieObjet, (c, e) => c.rendreDecision({ id: e.id, ...(e.accorde === undefined ? {} : { accorde: e.accorde }), optionRetenue: e.optionRetenue, ...(e.revue === undefined ? {} : { revue: e.revue }), ...(e.motif === undefined ? {} : { motif: e.motif }), ...(e.retirees === undefined ? {} : { retirees: e.retirees }), ...(e.taches === undefined ? {} : { taches: e.taches }), empreintes: e.empreintes }))
  commande(serveur, deps, 'gererTacheAdr', z.union([
    strict({ adr: DecisionId, operation: z.literal('ajouter'), tache: tacheNouvelle }),
    strict({ adr: DecisionId, operation: z.literal('modifier'), id: z.string().max(10), tache: strict({ libelle: optionnel(z.string().max(4000)), responsable: optionnel(personneDesignee(200)), echeance: optionnel(DateIso) }) }),
    strict({ adr: DecisionId, operation: z.literal('statut'), id: z.string().max(10), statut: z.enum(['todo', 'abandonnee', 'done']), motif: optionnel(z.string().max(4000)) }),
  ]), sortieObjet, (c, e) => c.gererTacheAdr(e as never))
  commande(serveur, deps, 'genererSlideDecision', strict({ id: DecisionId }), PieceJointe, (c, e) => c.genererSlideDecision({ adr: e.id }))
  // « Télécharger seulement » : même slide, renvoyée en base64, rien n'est écrit (aucune pièce jointe)
  commande(serveur, deps, 'exporterSlideDecision', strict({ id: DecisionId }), SortieExportRoadmap, async (c, e) => {
    const r = await c.exporterSlideDecision({ adr: e.id })
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  })
  commande(serveur, deps, 'genererPackRevue', strict({ id: InstanceId }), PieceJointe, (c, e) => c.genererPackRevue({ revue: e.id }))
  commande(serveur, deps, 'remplacerAdr', strict({ id: DecisionId, remplacePar: DecisionId }), sortieObjet, (c, e) => c.remplacerAdr(e))
}

import type { FastifyInstance } from 'fastify'
import { ActionRevue, PersonneDesignee, DecisionId, DateIso, OrganeInstance, IniId, InstanceId, Objet, PreferencesNotifications, ReglagesNotifications, CodeParametre, ALERTES_DECISION, EXTENSIONS, TypeInstance } from '@cadre/domaine'
import { z } from 'zod'
import { SortieAgenda, SortieEcheancesInstances } from './sorties.ts'
import { SeanceGesteVue } from '@cadre/application'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { sortieObjet, optionnel } from './routes-communs.ts'

export const enregistrerRoutesInstances = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Notifications (architecte ; préférences : tout rôle)
  commande(serveur, deps, 'envoyerAlertes', strict({}), z.object({
    alertes: z.number(), alertesEnvoyees: z.number(), resumesEnvoyes: z.number(), sansAdresse: z.array(z.string()), coupes: z.number(), echecs: z.number(), interrompu: z.boolean(),
  }), (c) => c.envoyerAlertes())
  commande(serveur, deps, 'configurerNotifications', ReglagesNotifications, ReglagesNotifications, (c, e) => c.configurerNotifications(e))
  commande(serveur, deps, 'definirPreferencesNotifications', PreferencesNotifications, PreferencesNotifications, (c, e) => c.definirPreferencesNotifications(e))
  lecture(serveur, deps, '/notifications/settings', z.object({}), ReglagesNotifications, (c) => c.lireReglagesNotifications())
  lecture(serveur, deps, '/notifications/preferences', z.object({}), PreferencesNotifications, (c) => c.lirePreferencesNotifications())

  // Séances des instances (comité de portefeuille, comité DSI, revue d'architecture)
  lecture(serveur, deps, '/extensions', z.object({}), z.object({ actives: z.array(z.enum(EXTENSIONS)) }), (c) => c.lireExtensions())
  lecture(serveur, deps, '/agenda', z.object({ typeInstance: optionnel(TypeInstance), portefeuille: optionnel(CodeParametre) }), SortieAgenda, (c, e) => c.lireAgenda(e))
  lecture(serveur, deps, '/agenda/deadlines', z.object({}), SortieEcheancesInstances, (c) => c.lireEcheancesInstances())
  lecture(serveur, deps, '/decisions/:id/alerts', z.object({ id: DecisionId }), z.object({ alertes: z.array(z.enum(ALERTES_DECISION)) }), (c, e) => c.lireAlertesDecision(e))
  lecture(serveur, deps, '/instances/:id/seance', z.object({ id: InstanceId }), SeanceGesteVue, (c, e) => c.lireSeanceGeste(e))
  commande(serveur, deps, 'planifierRevue', strict({
    typeInstance: optionnel(TypeInstance), organe: optionnel(OrganeInstance), portefeuille: optionnel(CodeParametre), date: DateIso, dureeMin: z.number().int().min(1), heure: optionnel(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)), membres: optionnel(z.array(PersonneDesignee)), titre: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.planifierRevue(e))
  commande(serveur, deps, 'proposerOrdreDuJour', strict({ revue: InstanceId }), z.object({
    revue: InstanceId,
    sujets: z.array(z.object({
      type: z.enum(['decision', 'initiative']), id: z.string(), titre: z.string(), raisons: z.array(z.enum(['requis_avant', 'propose_ancien', 'ecart_a_revoir', 'nc_majeure', 'reporte_precedent'])), tachesOuvertes: z.number(),
      statut: z.string().optional(), attenteJours: z.number().optional(), reports: z.number(), signale: z.boolean(), references: z.array(z.string()),
    })),
  }), (c, e) => c.proposerOrdreDuJour(e))
  commande(serveur, deps, 'validerOrdreDuJour', strict({
    revue: InstanceId,
    sujets: z.array(strict({ id: z.union([DecisionId, IniId]), ordre: z.number().int().min(1), dureeMin: optionnel(z.number().int().min(1)) })),
  }), z.object({ revue: Objet, adrNonPrets: z.array(DecisionId) }), (c, e) => c.validerOrdreDuJour(e))
  commande(serveur, deps, 'cloreRevue', strict({
    revue: InstanceId, actions: z.array(ActionRevue).max(100), compteRendu: optionnel(z.string().max(100_000)),
  }), sortieObjet, (c, e) => c.cloreRevue(e))

  commande(serveur, deps, 'demarrerSeance', strict({ revue: InstanceId, presents: optionnel(z.array(PersonneDesignee).max(100)), excuses: optionnel(z.array(PersonneDesignee).max(100)) }), sortieObjet, (c, e) => c.demarrerSeance({ revue: e.revue, ...(e.presents === undefined ? {} : { presents: e.presents }), ...(e.excuses === undefined ? {} : { excuses: e.excuses }) }))
  commande(serveur, deps, 'reglerPointSeance', strict({ revue: InstanceId, decision: DecisionId, dureeMin: optionnel(z.number().int().min(1).max(1440)), ordre: optionnel(z.number().int().min(1)) }), sortieObjet, (c, e) => c.reglerPointSeance({ revue: e.revue, decision: e.decision, ...(e.dureeMin === undefined ? {} : { dureeMin: e.dureeMin }), ...(e.ordre === undefined ? {} : { ordre: e.ordre }) }))

  // UX-E35 : inscrire une décision à une séance (sans valider l'ordre du jour) et replanifier un point.
  commande(serveur, deps, 'desinscrireDecision', strict({ revue: InstanceId, id: DecisionId }), sortieObjet, (c, e) => c.desinscrireDecision(e))
  commande(serveur, deps, 'reporterPoint', strict({ revue: InstanceId, decision: DecisionId, motif: optionnel(z.string().max(500)) }), sortieObjet, (c, e) => c.reporterPoint({ revue: e.revue, decision: e.decision, ...(e.motif === undefined ? {} : { motif: e.motif }) }))
  commande(serveur, deps, 'inscrireDecision', strict({ revue: InstanceId, decision: DecisionId, dureeMin: optionnel(z.number().int().min(1).max(1440)) }), sortieObjet, (c, e) => c.inscrireDecision({ revue: e.revue, decision: e.decision, ...(e.dureeMin === undefined ? {} : { dureeMin: e.dureeMin }) }))
  commande(serveur, deps, 'replanifierPoint', strict({ decision: DecisionId, de: InstanceId, vers: InstanceId }), sortieObjet, (c, e) => c.replanifierPoint(e))

  const actionRevue = ActionRevue
  commande(serveur, deps, 'gererActionRevue', z.union([
    strict({ revue: InstanceId, operation: z.literal('ajouter'), action: actionRevue }),
    strict({ revue: InstanceId, operation: z.literal('modifier'), index: z.number().int().min(0), action: actionRevue }),
    strict({ revue: InstanceId, operation: z.literal('retirer'), index: z.number().int().min(0) }),
  ]), sortieObjet, (c, e) => c.gererActionRevue(e))

  commande(serveur, deps, 'redigerCompteRendu', strict({ revue: InstanceId, compteRendu: z.string().max(100_000) }), sortieObjet, (c, e) => c.redigerCompteRendu(e))
}

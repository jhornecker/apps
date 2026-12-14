import type { FastifyInstance } from 'fastify'
import { DecisionId, IniId, PieceJointe, Priorite, SaisieWsjf, CodeParametre, NATURES_DEPENDANCE, CRITICITES_DEPENDANCE, LotIniId, RevueIniId } from '@cadre/domaine'
import { z } from 'zod'
import { SortieDependancesInitiative, SortieDependancesNonTenues, SortieResultatDependance, SortieValidation } from './sorties.ts'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { sortieObjet, optionnel, nul } from './routes-communs.ts'

export const enregistrerRoutesDependancesValidation = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Dépendances (L4-E02) : déclarées par l'architecte ou le porteur ; les alertes sont calculées à la lecture, rien ne bloque (sauf l'auto-dépendance)
  const dependance = { source: z.union([LotIniId, IniId]), cible: z.union([LotIniId, IniId, DecisionId]) }
  commande(serveur, deps, 'declarerDependance', strict({
    ...dependance, nature: optionnel(z.enum(NATURES_DEPENDANCE)), criticite: optionnel(z.enum(CRITICITES_DEPENDANCE)), justification: nul(z.string().max(1000)), livrableAttendu: nul(z.string().max(500)), aConfirmer: optionnel(z.boolean()),
  }), SortieResultatDependance, (c, e) => c.declarerDependance(e))
  commande(serveur, deps, 'retirerDependance', strict(dependance), SortieResultatDependance, (c, e) => c.retirerDependance(e))
  lecture(serveur, deps, '/objets/:id/dependances', z.object({ id: IniId }), SortieDependancesInitiative, (c, e) => c.lireDependancesInitiative(e))
  lecture(serveur, deps, '/dependances/non-tenues', z.object({ portefeuille: optionnel(CodeParametre), origine: optionnel(CodeParametre) }), SortieDependancesNonTenues, (c, e) => c.lireDependancesNonTenues(e))

  // Validation (L4-E10, UX-E21) : revues d'engagement (portes A et B, revues intermédiaires) en lecture, complexité ; rien ne bloque, les alertes sont calculées à la lecture
  lecture(serveur, deps, '/objets/:id/validation', z.object({ id: IniId }), SortieValidation, (c, e) => c.lireValidation(e))
  commande(serveur, deps, 'proposerComplexite', strict({ id: IniId }), z.object({ propose: CodeParametre.nullable(), justification: z.string().nullable(), mode: z.enum(['propose', 'indisponible']) }), (c, e) => c.proposerComplexite(e), { bodyLimit: 16 * 1024 })
  commande(serveur, deps, 'validerComplexite', strict({ id: IniId, complexite: CodeParametre }), sortieObjet, (c, e) => c.validerComplexite(e))
  // Dossier d'une revue d'engagement (UX-E21-R5) : porte A, deck de la porte B ou revue intermédiaire ; les autres commandes de revue sont dans routes-revues.ts
  commande(serveur, deps, 'preparerDossierRevue', strict({ id: optionnel(IniId), revue: RevueIniId }), z.object({ degrade: z.boolean(), version: z.number().int(), piece: PieceJointe }), (c, e) => c.preparerDossierRevue({ revue: e.revue, ...(e.id === undefined ? {} : { id: e.id }) }), { bodyLimit: 16 * 1024 })
  commande(serveur, deps, 'marquerInitiativeLivree', strict({ id: IniId }), sortieObjet, (c, e) => c.marquerInitiativeLivree(e))

  // Priorité et notes du WSJF (la page Priorisation, le rang et le classement des P1 sont retirés par UX-E12-L4)
  commande(serveur, deps, 'definirPriorite', strict({ id: IniId, priorite: Priorite }), sortieObjet, (c, e) => c.definirPriorite(e))
  commande(serveur, deps, 'noterWsjf', strict({ id: IniId, wsjf: SaisieWsjf.nullable() }), sortieObjet, (c, e) => c.noterWsjf(e))
}

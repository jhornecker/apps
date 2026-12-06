import { ApercuNotation, CarteTime, NotationParc, OngletNotation, SyntheseNotation } from '@cadre/application'
import { AppId, EtatSeuilsNotation, ModeNote, NiveauCompletude, NiveauContournements, NiveauDette, NiveauSatisfaction, NiveauStabilite, NotationApplication, Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'

// Notation des applications (UX-E10-L1) : une route par use case, aucune règle ici (rôles, modes, seuils : dans les use cases).

const nul = <T extends z.ZodType>(s: T) => s.nullable().optional()
const strict = z.strictObject
const saisieNote = strict({ mode: ModeNote, note: z.number().int().optional(), motif: nul(z.string().max(2000)) })
const entier = z.number().int()

export const enregistrerRoutesNotation = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  commande(serveur, deps, 'renseignerCriteres', strict({
    id: AppId,
    criteres: strict({ dette: nul(NiveauDette), stabilite: nul(NiveauStabilite), completude: nul(NiveauCompletude), satisfaction: nul(NiveauSatisfaction), contournements: nul(NiveauContournements) }).optional(),
    nombreUtilisateurs: nul(entier),
  }), Objet, (c, e) => c.renseignerCriteres(e))
  commande(serveur, deps, 'retenirNotes', strict({ id: AppId, sante: nul(saisieNote), adequation: nul(saisieNote) }), Objet, (c, e) => c.retenirNotes(e))
  commande(serveur, deps, 'marquerNotationRevue', strict({ id: AppId }), Objet, (c, e) => c.marquerNotationRevue(e))
  commande(serveur, deps, 'modifierSeuilsNotation', strict({
    seuils: strict({
      prioriteRefonte: strict({ adequationMax: entier.optional(), utilisateursHaute: entier.optional(), utilisateursMoyenne: entier.optional() }).optional(),
      delaiRevueMois: entier.optional(),
      horizonFinSupportMois: entier.optional(),
      synchronisationAuto: z.boolean().optional(),
    }),
    motif: nul(z.string().max(2000)),
  }), EtatSeuilsNotation, (c, e) => c.modifierSeuilsNotation(e), { bodyLimit: 4096 })
  lecture(serveur, deps, '/applications/:id/notation', z.object({ id: AppId }), NotationApplication, (c, e) => c.lireNotationApplication(e))
  // Écrans de la notation (UX-E10-L4, LLD docs/lld/UX-E10-F09.md) : une requête par écran.
  const court = (max: number) => z.string().max(max).optional()
  lecture(serveur, deps, '/notation/parc', z.object({ tri: court(20), sens: court(4) }), NotationParc, (c, e) => c.lireNotationParc(e))
  lecture(serveur, deps, '/notation/carte-time', z.object({ domaine: court(200), criticite: court(10) }), CarteTime, (c, e) => c.lireCarteTime(e))
  lecture(serveur, deps, '/applications/:id/notation/onglet', z.object({ id: AppId }), OngletNotation, (c, e) => c.lireOngletNotation(e))
  lecture(serveur, deps, '/applications/:id/notation/synthese', z.object({ id: AppId }), SyntheseNotation, (c, e) => c.lireSyntheseNotation(e))
  lecture(serveur, deps, '/applications/:id/notation/apercu', z.object({
    id: AppId, dette: court(20), stabilite: court(20), completude: court(20), satisfaction: court(20), contournements: court(20),
    utilisateurs: court(12), architecte: court(1), familles: court(2000), sante: court(10), adequation: court(10),
  }), ApercuNotation, (c, e) => c.apercuNotation(e))
  lecture(serveur, deps, '/parametrage/notation', z.object({}), EtatSeuilsNotation, (c) => c.lireSeuilsNotation())
}

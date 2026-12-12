import type { FastifyInstance } from 'fastify'
import { enregistrerRoutesChat } from './chat.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { enregistrerRoutesAdministration } from './routes-administration.ts'
import { enregistrerRoutesPortefeuilles } from './routes-portefeuilles.ts'
import { enregistrerRoutesDependancesValidation } from './routes-dependances-validation.ts'
import { enregistrerRoutesAdherences } from './routes-adherences.ts'
import { enregistrerRoutesRoadmap } from './routes-roadmap.ts'
import { enregistrerRoutesDocuments } from './routes-documents.ts'
import { enregistrerRoutesDecisions } from './routes-decisions.ts'
import { enregistrerRoutesInstances } from './routes-instances.ts'
import { enregistrerRoutesReferentiel } from './routes-referentiel.ts'
import { enregistrerRoutesLectures } from './routes-lectures.ts'
import { enregistrerRoutesInitiatives } from './routes-initiatives.ts'
import { enregistrerRoutesImport } from './routes-import.ts'
import { enregistrerRoutesSchemas } from './routes-schemas.ts'
import { enregistrerRoutesTranscription } from './routes-transcription.ts'
import { enregistrerRoutesImportObjets } from './routes-import-objets.ts'
import { enregistrerRoutesPerimetres } from './routes-perimetres.ts'
import { enregistrerRoutesBudget } from './routes-budget.ts'
import { enregistrerRoutesNotation } from './routes-notation.ts'
import { enregistrerRoutesValeur } from './routes-valeur.ts'
import { enregistrerRoutesTechnologies } from './routes-technologies.ts'
import { enregistrerRoutesLots } from './routes-lots.ts'
import { enregistrerRoutesEvaluations } from './routes-evaluations.ts'
import { enregistrerRoutesMep } from './routes-mep.ts'
import { enregistrerRoutesIdees } from './routes-idees.ts'
import { enregistrerRoutesEnjeuxTags } from './routes-enjeux-tags.ts'

/** Plafond du corps d'un appel IA (défini dans `routes-communs.ts`, réexporté ici). */
export { CORPS_MAX_IA } from './routes-communs.ts'
export type { DepsRoutes } from './routes-aide.ts'
export const enregistrerRoutes = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  enregistrerRoutesChat(serveur, deps)
  enregistrerRoutesAdministration(serveur, deps)
  enregistrerRoutesPortefeuilles(serveur, deps)

  // Extension Budget (UX-E04)
  enregistrerRoutesBudget(serveur, deps)
  enregistrerRoutesNotation(serveur, deps)
  enregistrerRoutesValeur(serveur, deps)
  enregistrerRoutesTechnologies(serveur, deps)
  enregistrerRoutesLots(serveur, deps)
  enregistrerRoutesEvaluations(serveur, deps)
  enregistrerRoutesMep(serveur, deps)
  enregistrerRoutesIdees(serveur, deps)

  enregistrerRoutesDependancesValidation(serveur, deps)
  enregistrerRoutesAdherences(serveur, deps)
  enregistrerRoutesRoadmap(serveur, deps)
  enregistrerRoutesDocuments(serveur, deps)
  enregistrerRoutesDecisions(serveur, deps)
  enregistrerRoutesInstances(serveur, deps)
  enregistrerRoutesReferentiel(serveur, deps)
  enregistrerRoutesLectures(serveur, deps)
  enregistrerRoutesInitiatives(serveur, deps)
  enregistrerRoutesImport(serveur, deps)
  enregistrerRoutesSchemas(serveur, deps)
  enregistrerRoutesTranscription(serveur, deps)
  enregistrerRoutesImportObjets(serveur, deps)

  // Lien direct initiative → enjeu, tags et export de la liste (LLD initiative-enjeu-tags)
  enregistrerRoutesEnjeuxTags(serveur, deps)

  // Périmètres déclarés du Flash (LLD flash-profil 2.3)
  enregistrerRoutesPerimetres(serveur, deps)
}

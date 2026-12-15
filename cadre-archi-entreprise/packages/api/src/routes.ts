import type { FastifyInstance } from 'fastify'
import { enDomaine } from './catalogue.ts'
import { enregistrerRoutesChat } from './chat.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { enregistrerRoutesAdministration } from './routes-administration.ts'
import { enregistrerRoutesPortefeuilles } from './routes-portefeuilles.ts'
import { enregistrerRoutesTjm } from './routes-tjm.ts'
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
import { enregistrerRoutesMep } from './routes-mep.ts'
import { enregistrerRoutesIdees } from './routes-idees.ts'
import { enregistrerRoutesDonneesMaitres } from './routes-donnees-maitres.ts'
import { enregistrerRoutesRapprochement } from './routes-rapprochement.ts'
import { enregistrerRoutesEnjeuxTags } from './routes-enjeux-tags.ts'
import { enregistrerRoutesFicheInitiative } from './routes-fiche-initiative.ts'
import { enregistrerRoutesDecisionsRevue, enregistrerRoutesRevues } from './routes-revues.ts'

/** Plafond du corps d'un appel IA (défini dans `routes-communs.ts`, réexporté ici). */
export { CORPS_MAX_IA } from './routes-communs.ts'
export type { DepsRoutes } from './routes-aide.ts'
export const enregistrerRoutes = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  enDomaine(serveur, 'chat', () => enregistrerRoutesChat(serveur, deps))
  enDomaine(serveur, 'administration', () => enregistrerRoutesAdministration(serveur, deps))
  enDomaine(serveur, 'portefeuilles', () => enregistrerRoutesPortefeuilles(serveur, deps))
  // TJM interne et externe du Paramétrage (UX-E34)
  enDomaine(serveur, 'tjm', () => enregistrerRoutesTjm(serveur, deps))

  // Extension Budget (UX-E04)
  enDomaine(serveur, 'budget', () => enregistrerRoutesBudget(serveur, deps))
  enDomaine(serveur, 'notation', () => enregistrerRoutesNotation(serveur, deps))
  enDomaine(serveur, 'valeur', () => enregistrerRoutesValeur(serveur, deps))
  enDomaine(serveur, 'technologies', () => enregistrerRoutesTechnologies(serveur, deps))
  enDomaine(serveur, 'lots', () => enregistrerRoutesLots(serveur, deps))
  enDomaine(serveur, 'mep', () => enregistrerRoutesMep(serveur, deps))
  enDomaine(serveur, 'idees', () => enregistrerRoutesIdees(serveur, deps))
  // Données maîtres et leur circulation (UX-E23)
  enDomaine(serveur, 'donnees-maitres', () => enregistrerRoutesDonneesMaitres(serveur, deps))
  enDomaine(serveur, 'rapprochement', () => enregistrerRoutesRapprochement(serveur, deps))

  enDomaine(serveur, 'dependances-validation', () => enregistrerRoutesDependancesValidation(serveur, deps))
  enDomaine(serveur, 'adherences', () => enregistrerRoutesAdherences(serveur, deps))
  enDomaine(serveur, 'roadmap', () => enregistrerRoutesRoadmap(serveur, deps))
  enDomaine(serveur, 'documents', () => enregistrerRoutesDocuments(serveur, deps))
  enDomaine(serveur, 'decisions', () => enregistrerRoutesDecisions(serveur, deps))
  enDomaine(serveur, 'instances', () => enregistrerRoutesInstances(serveur, deps))
  enDomaine(serveur, 'referentiel', () => enregistrerRoutesReferentiel(serveur, deps))
  enDomaine(serveur, 'lectures', () => enregistrerRoutesLectures(serveur, deps))
  enDomaine(serveur, 'initiatives', () => enregistrerRoutesInitiatives(serveur, deps))
  enDomaine(serveur, 'fiche-initiative', () => enregistrerRoutesFicheInitiative(serveur, deps))
  enDomaine(serveur, 'revues', () => enregistrerRoutesRevues(serveur, deps))
  enDomaine(serveur, 'decisions-revue', () => enregistrerRoutesDecisionsRevue(serveur, deps))
  enDomaine(serveur, 'import', () => enregistrerRoutesImport(serveur, deps))
  enDomaine(serveur, 'schemas', () => enregistrerRoutesSchemas(serveur, deps))
  enDomaine(serveur, 'transcription', () => enregistrerRoutesTranscription(serveur, deps))
  enDomaine(serveur, 'import-objets', () => enregistrerRoutesImportObjets(serveur, deps))

  // Lien direct initiative → enjeu, tags et export de la liste (LLD initiative-enjeu-tags)
  enDomaine(serveur, 'enjeux-tags', () => enregistrerRoutesEnjeuxTags(serveur, deps))

  // Périmètres déclarés du Flash (LLD flash-profil 2.3)
  enDomaine(serveur, 'perimetres', () => enregistrerRoutesPerimetres(serveur, deps))
}

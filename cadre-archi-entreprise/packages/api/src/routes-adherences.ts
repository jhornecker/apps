import type { FastifyInstance } from 'fastify'
import { SENS_DEPENDANCE, MAX_EXCLUSIONS, PORTEES_MATRICE_ADHERENCES, OrdreConstruction } from '@cadre/application'
import { IniId, StatutInitiative, Priorite, CodeParametre, NATURES_DEPENDANCE, CRITICITES_DEPENDANCE, QualificationAdherence } from '@cadre/domaine'
import { z } from 'zod'
import { SortieAdherences, SortieParametrageAdherences, SortieQualificationAdherence, SortiePropositionAdherence, SortieNoteArbitrage, SortieMatriceAdherences } from './sorties.ts'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { listeCsv, optionnel, sortieAbandon, sortieReactivation, nul } from './routes-communs.ts'

export const enregistrerRoutesAdherences = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Adhérences (L4-E03)
  commande(serveur, deps, 'qualifierAdherence', strict({
    a: IniId, b: IniId, qualification: QualificationAdherence, sens: optionnel(z.enum(SENS_DEPENDANCE)), nature: optionnel(z.enum(NATURES_DEPENDANCE)), criticite: optionnel(z.enum(CRITICITES_DEPENDANCE)), justification: nul(z.string().max(1000)), aConfirmer: optionnel(z.boolean()),
  }), SortieQualificationAdherence, (c, e) => c.qualifierAdherence(e))
  commande(serveur, deps, 'abandonnerInitiative', strict({ initiative: IniId, autre: IniId, motif: z.string().max(1000) }), sortieAbandon, (c, e) => c.abandonnerInitiative(e))
  commande(serveur, deps, 'reactiverInitiative', strict({ initiative: IniId }), sortieReactivation, (c, e) => c.reactiverInitiative(e))
  commande(serveur, deps, 'proposerQualificationAdherence', strict({
    a: IniId, b: IniId, exclure: optionnel(z.array(strict({ qualification: QualificationAdherence, sens: optionnel(z.enum(SENS_DEPENDANCE)) })).max(MAX_EXCLUSIONS)),
  }), SortiePropositionAdherence, (c, e) => c.proposerQualificationAdherence(e))
  commande(serveur, deps, 'genererNoteArbitrage', strict({ a: IniId, b: IniId }), SortieNoteArbitrage, (c, e) => c.genererNoteArbitrage(e))
  // Matrice (L4-E03-F03) : filtres en listes séparées par des virgules
  lecture(serveur, deps, '/adherences/matrice', z.object({ portefeuilles: optionnel(listeCsv(CodeParametre)), origines: optionnel(listeCsv(CodeParametre)), statuts: optionnel(listeCsv(StatutInitiative)), priorites: optionnel(listeCsv(Priorite)), portee: optionnel(z.enum(PORTEES_MATRICE_ADHERENCES)) }), SortieMatriceAdherences, (c, e) => c.lireMatriceAdherences(e))
  lecture(serveur, deps, '/adherences/ordre', z.object({}), OrdreConstruction, (c) => c.lireOrdreConstruction())
  lecture(serveur, deps, '/adherences', z.object({ parmi: optionnel(IniId) }), SortieAdherences, (c, e) => c.lireAdherences(e))
  lecture(serveur, deps, '/adherences/parametrage', z.object({}), SortieParametrageAdherences, (c) => c.lireParametrageAdherences())
}

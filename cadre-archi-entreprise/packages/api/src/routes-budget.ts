import {
  AnneeExercice, CodeParametre, DebutExercice, DureeTrimestres, Etp, ExerciceId, IniId, MontantEuros, Pourcentage, RunInitiative, SousEnveloppe, StatutBudget, Tj, Trimestre,
  Objet,
} from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'
import { SortieExercices, SortieLectureExercice, SortieMontantsExercice, SortieMontantsInitiative, SortieStatutBudget } from './sorties-budget.ts'

// Extension Budget (UX-E04) : une route par use case, aucune règle ici. Extension inactive : chaque use case répond `extension_inactive`
// (422 côté HTTP) et les clés budget des initiatives sont retirées des réponses par `repondre`.

const sortieExercice = Objet
const sortieInitiative = Objet
const optionnel = <T extends z.ZodType>(s: T) => s.optional()
const nul = <T extends z.ZodType>(s: T) => s.nullable().optional()
const empreinte = optionnel(z.string().min(1).max(64))

export const enregistrerRoutesBudget = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject

  // Exercice (F01)
  lecture(serveur, deps, '/budget/exercices', z.object({}), SortieExercices, (c) => c.listerExercices())
  lecture(serveur, deps, '/budget/exercices/:id', z.object({ id: ExerciceId }), SortieLectureExercice, (c, e) => c.lireExercice(e))
  commande(serveur, deps, 'creerExercice', strict({ annee: AnneeExercice, debutMois: optionnel(DebutExercice), titre: z.string().max(120) }), sortieExercice, (c, e) => c.creerExercice(e))
  commande(serveur, deps, 'definirParametresExercice', strict({
    id: ExerciceId, empreinte, enveloppe: nul(MontantEuros), fraisStructure: nul(MontantEuros), runExistant: nul(MontantEuros), tjInterne: optionnel(Tj),
    joursProductifsEtpAn: optionnel(z.number().int().min(1).max(366)), accompagnementExternePct: optionnel(Pourcentage), plafondMonteeChargePct: optionnel(Pourcentage),
    coutIntegrationEtpJours: optionnel(z.number().int().min(0).max(365)), debutMois: optionnel(DebutExercice),
  }), sortieExercice, (c, e) => c.definirParametresExercice(e))
  commande(serveur, deps, 'definirParametresPortefeuilleExercice', strict({
    id: ExerciceId, empreinte, portefeuille: CodeParametre, enveloppe: nul(MontantEuros), tj: nul(Tj), capaciteEtp: nul(Etp),
  }), sortieExercice, (c, e) => c.definirParametresPortefeuilleExercice(e))
  commande(serveur, deps, 'definirFonctionTransverse', strict({
    id: ExerciceId, empreinte, code: CodeParametre, libelle: nul(z.string().max(120)), pourcentage: optionnel(Pourcentage), capaciteEtp: nul(Etp), active: optionnel(z.boolean()),
  }), sortieExercice, (c, e) => c.definirFonctionTransverse(e))

  // Chiffrage d'une initiative (F02)
  lecture(serveur, deps, '/budget/exercices/:id/montants', z.object({ id: ExerciceId, portefeuille: optionnel(CodeParametre) }), SortieMontantsExercice,
    (c, e) => c.listerMontantsExercice({ exercice: e.id, portefeuille: e.portefeuille }))
  lecture(serveur, deps, '/budget/initiatives/:id/montants', z.object({ id: IniId, exercice: ExerciceId }), SortieMontantsInitiative, (c, e) => c.lireMontantsInitiative(e))
  commande(serveur, deps, 'definirSousEnveloppes', strict({ id: IniId, empreinte, sousEnveloppes: z.array(SousEnveloppe).max(20) }), sortieInitiative, (c, e) => c.definirSousEnveloppes(e))
  commande(serveur, deps, 'definirRunInitiative', strict({ id: IniId, empreinte, run: RunInitiative.nullable() }), sortieInitiative, (c, e) => c.definirRunInitiative(e))
  commande(serveur, deps, 'definirDemarrage', strict({ id: IniId, empreinte, demarrage: Trimestre.nullable(), dureeTrimestres: optionnel(DureeTrimestres) }), sortieInitiative, (c, e) => c.definirDemarrage(e))
  commande(serveur, deps, 'definirStatutBudget', strict({ id: IniId, empreinte, statut: StatutBudget.nullable() }), SortieStatutBudget, (c, e) => c.definirStatutBudget(e))
  commande(serveur, deps, 'definirTransversesInitiative', strict({ id: IniId, empreinte, transversesPct: z.record(CodeParametre, Pourcentage) }), sortieInitiative, (c, e) => c.definirTransversesInitiative(e))
}

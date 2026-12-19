import type { FastifyInstance } from 'fastify'
import { EntreeAffecterEquipeInitiative, EntreeCreerEquipe, EntreeModifierEquipe, EntreeEcartEquipes, SortieEcartEquipes, SortieApercuEcartEquipes, SortieApercuCoutEquipe, EntreeRattacherEquipe } from '@cadre/application'
import { ExerciceId, IniId, ok, CodeParametre, DateSouhaitee, LienLot, LotIniId, MontantEuros, StatutLot, ALERTES_RATTACHEMENT } from '@cadre/domaine'
import { z } from 'zod'
import { SortieSynthesesPortefeuilles } from './sorties-budget.ts'
import { SortieEquipes, SortiePortefeuilles, SortieLots, SortieLotsInitiative } from './sorties.ts'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { sortieObjet, optionnel, nul } from './routes-communs.ts'

export const enregistrerRoutesPortefeuilles = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Portefeuilles, origines et lots (L4-E01)
  commande(serveur, deps, 'rattacherInitiative', strict({ id: IniId, portefeuille: nul(CodeParametre), origine: nul(CodeParametre), dateSouhaitee: nul(DateSouhaitee) }), sortieObjet, (c, e) => c.rattacherInitiative(e))
  commande(serveur, deps, 'ajouterLot', strict({ initiative: IniId, titre: z.string().max(200), livrables: nul(z.string().max(2000)), dureeTrimestres: nul(z.number().int().min(1).max(40)), liens: optionnel(z.array(LienLot).max(50)), demarrage: nul(z.string().max(20)), equipe: nul(z.string().max(200)), chargeJh: nul(z.number().int().min(0).max(1_000_000)), budget: nul(MontantEuros) }), sortieObjet, (c, e) => c.ajouterLot(e))
  commande(serveur, deps, 'modifierLot', strict({ lot: LotIniId, titre: optionnel(z.string().max(200)), livrables: nul(z.string().max(2000)), dureeTrimestres: nul(z.number().int().min(1).max(40)), liens: optionnel(z.array(LienLot).max(50)), demarrage: nul(z.string().max(20)), equipe: nul(z.string().max(200)), chargeJh: nul(z.number().int().min(0).max(1_000_000)), budget: nul(MontantEuros) }), sortieObjet, (c, e) => c.modifierLot(e))
  commande(serveur, deps, 'changerStatutLot', strict({ lot: LotIniId, vers: StatutLot }), sortieObjet, (c, e) => c.changerStatutLot(e))
  commande(serveur, deps, 'supprimerLot', strict({ lot: LotIniId }), sortieObjet, (c, e) => c.supprimerLot(e))
  commande(serveur, deps, 'creerPortefeuille', strict({ code: CodeParametre, libelle: z.string().max(120), proprietaire: nul(z.string().max(120)), instance: nul(z.string().max(40)), plafondP1: nul(z.number().int().min(0)) }), z.object({ code: CodeParametre, libelle: z.string(), proprietaire: z.string().nullable(), instance: z.string().nullable(), plafondP1: z.number().nullable() }), async (c, e) => {
    const r = await c.creerPortefeuille(e)
    return r.ok ? ok({ code: r.valeur.code, libelle: r.valeur.libelle, proprietaire: r.valeur.proprietaire, instance: r.valeur.instance, plafondP1: r.valeur.plafondP1 }) : r
  })
  commande(serveur, deps, 'modifierPortefeuille', strict({ code: CodeParametre, libelle: z.string().max(120), proprietaire: nul(z.string().max(120)), instance: nul(z.string().max(40)), plafondP1: nul(z.number().int().min(0)) }), z.object({ code: CodeParametre, libelle: z.string(), proprietaire: z.string().nullable(), instance: z.string().nullable(), plafondP1: z.number().nullable() }), async (c, e) => {
    const r = await c.modifierPortefeuille(e)
    return r.ok ? ok({ code: r.valeur.code, libelle: r.valeur.libelle, proprietaire: r.valeur.proprietaire, instance: r.valeur.instance, plafondP1: r.valeur.plafondP1 }) : r
  })
  // Référentiel des équipes : déclaration (architecte), affectation à une initiative (architecte, porteur), reprise des anciens textes libres des lots
  const sortieEquipe = z.object({ code: CodeParametre, libelle: z.string(), portefeuille: z.string().nullable(), personnes: z.number().int(), internes: z.number().int().optional(), coutInternes: z.number().int().optional(), externes: z.number().int().optional(), coutExternes: z.number().int().optional(), debut: z.string().optional(), fin: z.string().optional(), active: z.boolean() })
  commande(serveur, deps, 'creerEquipe', EntreeCreerEquipe, sortieEquipe, (c, e) => c.creerEquipe(e))
  commande(serveur, deps, 'modifierEquipe', EntreeModifierEquipe, sortieEquipe, (c, e) => c.modifierEquipe(e))
  commande(serveur, deps, 'affecterEquipeInitiative', EntreeAffecterEquipeInitiative, sortieObjet, (c, e) => c.affecterEquipeInitiative(e))
  commande(serveur, deps, 'rattacherEquipe', EntreeRattacherEquipe, z.object({ lots: z.number().int(), initiatives: z.number().int() }), (c, e) => c.rattacherEquipe(e))
  lecture(serveur, deps, '/teams', z.object({}), SortieEquipes, (c) => c.lireEquipes())
  lecture(serveur, deps, '/teams/gap', EntreeEcartEquipes, SortieEcartEquipes, (c, e) => c.lireEcartEquipes(e))
  // LLD exercice-budgetaire § 2.3 : aperçus des fenêtres d'enveloppe (voyant) et d'équipe (coût facial), à la frappe ; rien n'est stocké.
  lecture(serveur, deps, '/teams/gap/preview', z.object({ trimestre: z.string().max(7), portefeuille: CodeParametre, enveloppe: optionnel(z.coerce.number().int().min(0).max(100_000_000_000)) }),
    SortieApercuEcartEquipes, (c, e) => c.apercuEcartEquipes(e))
  lecture(serveur, deps, '/teams/cost-preview', z.object({ coutInternes: optionnel(z.coerce.number().int().min(0).max(1_000_000_000)), coutExternes: optionnel(z.coerce.number().int().min(0).max(1_000_000_000)) }),
    SortieApercuCoutEquipe, (c, e) => c.apercuCoutEquipe(e))
  lecture(serveur, deps, '/portfolios', z.object({}), SortiePortefeuilles, (c) => c.lirePortefeuilles())
  // UX-E33-F02 : synthèse budgétaire par portefeuille (exercice facultatif : celui du jour) ; sans l'extension Budget, `budget` vaut `non_autorise` et le reste est rendu.
  lecture(serveur, deps, '/portfolios/summaries', z.object({ exercice: optionnel(ExerciceId) }), SortieSynthesesPortefeuilles, (c, e) => c.lireSynthesePortefeuilles({ exercice: e.exercice }))
  lecture(serveur, deps, '/portfolios/:code/summary', z.object({ code: CodeParametre, exercice: optionnel(ExerciceId) }), SortieSynthesesPortefeuilles, (c, e) => c.lireSynthesePortefeuilles({ exercice: e.exercice, portefeuille: e.code }))
  lecture(serveur, deps, '/objects/:id/alerts', z.object({ id: IniId }), z.object({ alertes: z.array(z.enum(ALERTES_RATTACHEMENT)) }), (c, e) => c.alertesInitiative(e))
  lecture(serveur, deps, '/objects/:id/work-packages', z.object({ id: IniId }), SortieLotsInitiative, (c, e) => c.lireLotsInitiative(e))
  lecture(serveur, deps, '/work-packages', z.object({ initiative: optionnel(IniId), statut: optionnel(StatutLot) }), SortieLots, (c, e) => c.listerLots(e))
}

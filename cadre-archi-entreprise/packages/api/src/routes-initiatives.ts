import type { FastifyInstance } from 'fastify'
import { PersonneDesignee, IniId, Lien, QUESTIONS_QUALIFICATION, RegId, StatutInitiative, CategorieInitiative, ClassementInitiative, Echeance, Valeur, SourceReponse, CodeParametre, DateSouhaitee } from '@cadre/domaine'
import { BlocsOpportunite, EntreeCompleterOpportunite } from '@cadre/application'
import { z } from 'zod'
import { commande } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { sortieObjet, optionnel } from './routes-communs.ts'

export const enregistrerRoutesInitiatives = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Initiatives
  // UX-E20-F07 : plus de coût dans la valeur (le budget fait foi) : `cout` est refusé par le schéma strict.
  const valeur = Valeur.omit({ cout: true }).partial()
  commande(serveur, deps, 'creerInitiative', strict({
    titre: z.string(), categorie: CategorieInitiative,
    sponsor: optionnel(z.string()), porteur: optionnel(PersonneDesignee),
    portefeuille: optionnel(CodeParametre), origine: optionnel(CodeParametre), dateSouhaitee: optionnel(DateSouhaitee),
    tags: optionnel(z.array(z.string())), corps: optionnel(z.string()), valeur: optionnel(valeur),
    ...BlocsOpportunite,
  }), sortieObjet, (c, e) => c.creerInitiative(e))
  commande(serveur, deps, 'completerOpportunite', EntreeCompleterOpportunite, sortieObjet, (c, e) => c.completerOpportunite(e), { bodyLimit: 64 * 1024 })
  commande(serveur, deps, 'repondreQualification', strict({
    id: IniId, question: z.enum(QUESTIONS_QUALIFICATION), reponse: z.string().nullable(), source: optionnel(SourceReponse), valide: z.boolean(),
  }), sortieObjet, (c, e) => c.repondreQualification(e))
  commande(serveur, deps, 'lierInitiative', strict({
    id: IniId, action: z.enum(['ajouter', 'retirer']),
    lien: Lien.refine((l): l is Extract<typeof l, { type: 'vise' | 'touche' }> => l.type === 'vise' || l.type === 'touche', { message: 'lien_non_modifiable' }),
  }), sortieObjet, (c, e) => c.lierInitiative({ id: e.id, action: e.action, lien: e.lien }))
  commande(serveur, deps, 'evaluerRegle', strict({
    id: IniId, regle: RegId, evaluation: z.enum(['conforme', 'ecart', 'a_confirmer']),
  }), sortieObjet, (c, e) => c.evaluerRegle(e))
  commande(serveur, deps, 'classerInitiative', strict({
    id: IniId, classement: ClassementInitiative, echeance: optionnel(Echeance),
  }), sortieObjet, (c, e) => c.classerInitiative(e))
  commande(serveur, deps, 'changerEtapeInitiative', strict({ id: IniId, vers: StatutInitiative }), sortieObjet, (c, e) => c.changerEtapeInitiative(e))
  commande(serveur, deps, 'renseignerValeur', strict({ id: IniId, valeur }), sortieObjet, (c, e) => c.renseignerValeur(e))
}

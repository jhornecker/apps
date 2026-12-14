import { ApercuValeur, GestesDecision } from '@cadre/application'
import { DecisionId, IniId, NatureValeur, NoteTaille, Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'

// Valeur des initiatives (UX-E08-F01, LLD docs/lld/UX-E08-F01.md § 5) : une route par use case ; les bornes des notes sont contrôlées dans le use case.

const nul = <T extends z.ZodType>(s: T) => s.nullable().optional()
/** Note passée dans l'URL de l'aperçu : absente (celle de l'initiative), vide (effacée) ou un nombre (contrôlé par le use case). */
const noteRequete = z.string().max(2).optional().transform((v) => {
  if (v === undefined) return undefined
  return v === '' ? null : Number(v)
})

export const enregistrerRoutesValeur = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const note = nul(z.number())
  commande(serveur, deps, 'noterValeur', z.strictObject({
    id: IniId,
    valeurMetier: note,
    urgence: note,
    reductionRisque: note,
    effetLevier: note,
    taille: nul(NoteTaille),
    nature: z.array(NatureValeur).max(NatureValeur.options.length).optional(),
    valeurAttendue: nul(z.string().max(2000)),
  }), Objet, (c, e) => c.noterValeur(e), { bodyLimit: 16_384 })
  lecture(serveur, deps, '/objects/:id/value/preview', z.object({
    id: IniId, valeurMetier: noteRequete, urgence: noteRequete, reductionRisque: noteRequete, effetLevier: noteRequete, taille: noteRequete,
  }), ApercuValeur, (c, e) => c.apercuValeur(e))
  // Écran de décision (UX-E08-F02, RG-VPB-06) : accepter une porte B franchie sans valeur déclarée est annoncé refusé.
  lecture(serveur, deps, '/objects/:id/decision/actions', z.object({ id: DecisionId }), GestesDecision, (c, e) => c.lireGestesDecision(e))
}

import { LotEcriture, LotEcritureId } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'

// Lots d'écriture (UX-E14, V1) : la page « Lot à valider » et « Mes lots ». Aucune règle ici : les use cases contrôlent le rôle, le propriétaire et l'état.
// La validation par cette page est toujours « page_cadre » (le moyen n'est jamais fourni par le client).

const strict = z.strictObject

export const enregistrerRoutesLots = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  commande(serveur, deps, 'creerLot', strict({ lot: LotEcritureId.optional(), operations: z.array(z.unknown()).min(1).max(200) }), LotEcriture, (c, e) => c.creerLot({ ...e, canal: 'chat', client: 'cadre' }), { bodyLimit: 2_000_000 })
  commande(serveur, deps, 'validerLot', strict({ id: LotEcritureId, vu: strict({ modifieLe: z.string().max(40), operations: z.number().int().min(0).max(2000) }) }), LotEcriture, (c, e) => c.validerLot({ id: e.id, moyen: 'page_cadre', vu: e.vu }))
  commande(serveur, deps, 'refuserLot', strict({ id: LotEcritureId }), LotEcriture, (c, e) => c.refuserLot(e.id))
  commande(serveur, deps, 'appliquerLot', strict({ id: LotEcritureId }), LotEcriture, (c, e) => c.appliquerLot(e.id))
  lecture(serveur, deps, '/lots-ecriture', z.object({}), z.array(LotEcriture), (c) => c.listerLotsEcriture())
  lecture(serveur, deps, '/lots-ecriture/:id', z.object({ id: LotEcritureId }), LotEcriture, (c, e) => c.lireLot(e.id))
}

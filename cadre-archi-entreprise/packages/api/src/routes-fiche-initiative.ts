import { SaisieCalendrierEntree, SortieCalendrier } from '@cadre/application'
import { DureeTrimestres, IniId, Trimestre } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'
import { optionnel } from './routes-communs.ts'

// Fiche initiative refondue (UX-E20-F06, LLD docs/lld/fiche-initiative-serveur.md § 2.6), au format cible de la refonte d'API : une route par action de `PERMISSIONS`,
// le calcul est fait par le serveur (le front n'additionne ni ne déduit plus rien), `{id}` est validé par son motif et n'est jamais répété dans le corps.

/** Valeur de requête d'un trimestre ou d'une durée : absente ou vide = non donnée. */
const vide = (v: unknown): unknown => (v === '' ? undefined : v)

/** `?mode=debut&debut=2027-T2&duree=4`, ou `?mode=fin&fin=2027-T4&duree=3`, ou `?mode=fin&fin=2027-T4` (durée tirée du budget) : rebâti en `SaisieCalendrier` strict. */
const QueryApercu = z.strictObject({
  id: IniId,
  mode: z.enum(['debut', 'fin']),
  debut: z.preprocess(vide, Trimestre.optional()),
  fin: z.preprocess(vide, Trimestre.optional()),
  duree: z.preprocess((v) => (v === '' || v === undefined ? undefined : Number(v)), DureeTrimestres.optional()),
}).transform((q, ctx) => {
  const manque = (chemin: string): z.ZodNever => {
    ctx.addIssue({ code: 'custom', path: [chemin], message: 'requis' })
    return z.never()
  }
  if (q.mode === 'debut') {
    if (q.fin !== undefined) manque('fin')
    if (q.debut === undefined) manque('debut')
    if (q.duree === undefined) manque('duree')
    return { id: q.id, saisie: { mode: 'debut' as const, debut: q.debut ?? '2000-T1', duree: q.duree ?? 1 } }
  }
  if (q.debut !== undefined) manque('debut')
  if (q.fin === undefined) manque('fin')
  return { id: q.id, saisie: { mode: 'fin' as const, fin: q.fin ?? '2000-T1', duree: q.duree ?? null } }
})

export const enregistrerRoutesFicheInitiative = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  // `PATCH /initiatives/{id}/calendrier` : un groupe de champs qui a son propre droit.
  commande(serveur, deps, 'definirCalendrier', z.strictObject({
    id: IniId, empreinte: optionnel(z.string().min(1).max(64)), saisie: SaisieCalendrierEntree,
  }), SortieCalendrier, (c, e) => c.definirCalendrier(e), { bodyLimit: 4096 })
  // `GET /initiatives/{id}/calendrier/apercu` : même calcul, rien n'est écrit.
  lecture(serveur, deps, '/initiatives/:id/calendrier/apercu', QueryApercu, SortieCalendrier, (c, e) => c.apercuCalendrier(e))
}

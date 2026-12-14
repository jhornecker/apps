import { DateIso, EnjId, IdeId, IniId, Lien, StatutIdee } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'

// Rapprochement des doublons (UX-E24, LLD docs/lld/rapprochement-doublons.md § 4) : une route par use case, entrées strictes, aucune règle ici. Les droits sont dans `permissions.ts`
// (porte d'entrée) et dans les use cases (rôle fin, périmètre, statut, paire déjà décidée).

const strict = z.strictObject

const Personnes = z.record(z.string(), z.object({ nom: z.string(), direction: z.string().nullable() }))
const Enjeu = z.object({ id: EnjId, titre: z.string(), niveau: z.enum(['strategique', 'operationnel']) })
const Proximite = z.enum(['tres', 'peu'])
const IdeeProche = z.object({
  id: IdeId, titre: z.string(), statut: StatutIdee, votes: z.number().int(), demandeur: z.string(), enjeux: z.array(Enjeu),
  proximite: Proximite, motsCommuns: z.array(z.string()), enjeuxCommuns: z.array(z.string()),
})
const SortieProches = z.object({ proches: z.array(IdeeProche), personnes: Personnes })
const SortieRapprochementIdee = SortieProches.extend({
  liees: z.array(z.object({ id: IdeId, titre: z.string(), statut: StatutIdee, par: z.string(), le: DateIso })),
  fusionnees: z.array(z.object({ id: IdeId, titre: z.string(), le: DateIso })),
  gestes: z.object({ decider: z.boolean(), fusionner: z.boolean() }),
})
const SortieDoublons = z.object({
  couples: z.array(z.object({
    a: IniId, b: IniId, proximite: Proximite, score: z.number().int(),
    raisons: z.array(z.object({ code: z.enum(['memes_applications', 'meme_enjeu', 'meme_gap', 'meme_portefeuille', 'meme_sponsor', 'mots_proches']), elements: z.array(z.string()) })),
  })),
  libelles: z.record(z.string(), z.string()),
})
const Decision = z.object({ cle: z.string(), decision: z.enum(['distinctes', 'liees', 'fusionnees']) })
const Origine = z.enum(['gardee', 'absorbee'])

export const enregistrerRoutesRapprochement = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  // Lectures : `/ideas/similar` et `/initiatives/duplicates` sont des segments statiques, ils l'emportent sur `/ideas/:id` et sur toute route `/initiatives/:id` (find-my-way).
  lecture(serveur, deps, '/ideas/similar', z.object({ titre: z.string().min(1).max(200), enjeux: z.string().max(100).optional() }), SortieProches,
    (c, e) => c.ideesProchesDuTexte({ titre: e.titre, enjeux: e.enjeux === undefined || e.enjeux === '' ? [] : e.enjeux.split(',') }))
  lecture(serveur, deps, '/ideas/:id/similar', z.object({ id: IdeId }), SortieRapprochementIdee, (c, e) => c.rapprochementIdee(e))
  lecture(serveur, deps, '/initiatives/duplicates', z.object({}), SortieDoublons, (c) => c.doublonsInitiatives())

  // Idées
  commande(serveur, deps, 'separerIdees', strict({ a: IdeId, b: IdeId }), Decision, (c, e) => c.separerIdees(e))
  commande(serveur, deps, 'lierIdees', strict({ a: IdeId, b: IdeId }), Decision, (c, e) => c.lierIdees(e))
  commande(serveur, deps, 'fusionnerIdees', strict({ gardee: IdeId, absorbee: IdeId }),
    z.object({ gardee: IdeId, absorbee: IdeId, votes: z.number().int(), enjeuxIgnores: z.array(EnjId) }), (c, e) => c.fusionnerIdees(e))
  commande(serveur, deps, 'annulerFusionIdee', strict({ id: IdeId }), z.object({ gardee: IdeId, absorbee: IdeId, votes: z.number().int() }), (c, e) => c.annulerFusionIdee(e))

  // Initiatives
  commande(serveur, deps, 'separerInitiatives', strict({ a: IniId, b: IniId }), Decision, (c, e) => c.separerInitiatives(e))
  commande(serveur, deps, 'lierInitiatives', strict({ a: IniId, b: IniId }), Decision.extend({ lien: Lien }), (c, e) => c.lierInitiatives(e))
  commande(serveur, deps, 'fusionnerInitiatives', strict({ gardee: IniId, absorbee: IniId, budgetDe: Origine, datesDe: Origine }),
    z.object({
      gardee: IniId, absorbee: IniId, decision: z.string(),
      lotsNonRepris: z.array(z.object({ id: z.string(), titre: z.string(), statut: z.string() })),
      dependancesVersAbsorbee: z.array(z.object({ source: z.string(), cible: z.string() })),
    }), (c, e) => c.fusionnerInitiatives(e))
  commande(serveur, deps, 'annulerFusionInitiative', strict({ id: IniId }), z.object({ gardee: IniId, absorbee: IniId }), (c, e) => c.annulerFusionInitiative(e))
}

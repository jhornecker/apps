import { DateIso, DecisionComite, EntreeModifierChecklistMep, ETATS_RELEASE, IniId, InstanceId, ModeleChecklistMep, NcId, Objet, RelIniId, TypeDocumentGouvernance } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'

// Mises en production et comité de mise en production (UX-E16, LLD `docs/lld/mises-en-production.md`). Une route par use case ; entrées strictes, aucune règle ici
// (droits, états calculés, blocage, rejet exigeant une NC : dans les use cases et le domaine). Les sorties valident ce que le serveur calcule pour le front.

const strict = z.strictObject
const nul = <T extends z.ZodType>(s: T) => s.nullable().optional()

const lienDocument = z.object({ url: z.string(), libelle: z.string(), par: z.string(), le: DateIso })
const release = z.object({
  id: RelIniId, initiative: IniId, titreInitiative: z.string(), lot: z.string().nullable(), titreLot: z.string().nullable(), version: z.string(),
  prevue: DateIso.nullable(), reelle: DateIso.nullable(), commentaire: z.string(), seance: InstanceId.nullable(), dateSeance: DateIso.nullable(), decision: DecisionComite.nullable(),
  documents: z.array(z.object({ type: TypeDocumentGouvernance, fourni: z.boolean() })), nc: z.string().nullable(),
  etat: z.enum(ETATS_RELEASE), inscriptible: z.boolean(), decidable: z.boolean(), retirable: z.boolean(), passages: z.number().int(),
})
const ncMep = z.object({ id: z.string(), initiative: IniId, release: z.string().nullable(), intitule: z.string(), description: z.string(), bloquante: z.boolean(), levee: z.boolean() })
const seance = z.object({ id: InstanceId, date: DateIso, statut: z.string() })
const SortieMisesEnProduction = z.object({
  documents: z.array(z.object({ type: TypeDocumentGouvernance, lien: lienDocument.nullable() })),
  releases: z.array(release), ncs: z.array(ncMep), lots: z.array(z.object({ id: z.string(), titre: z.string() })), seances: z.array(seance), bloqueePar: z.string().nullable(), alertes: z.array(z.literal('documents_gouvernance_manquants')),
  gestes: z.object({ documents: z.boolean(), releases: z.boolean(), inscrire: z.boolean(), ncs: z.boolean() }),
})
const SortieSeanceMep = z.object({ seance, releases: z.array(release), inscriptibles: z.array(release), gestes: z.object({ inscrire: z.boolean(), decider: z.boolean() }) })

export const enregistrerRoutesMep = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  lecture(serveur, deps, '/objects/:initiative/production-releases', strict({ initiative: IniId }), SortieMisesEnProduction, (c, e) => c.lireMisesEnProduction(e))
  lecture(serveur, deps, '/instances/:seance/production-releases', strict({ seance: InstanceId }), SortieSeanceMep, (c, e) => c.lireComiteMep(e))

  commande(serveur, deps, 'definirDocumentGouvernance', strict({ initiative: IniId, type: TypeDocumentGouvernance, url: z.string().max(2000).nullable(), libelle: nul(z.string().max(200)) }), Objet, (c, e) => c.definirDocumentGouvernance(e))
  const champs = { lot: nul(z.string().max(40)), prevue: nul(z.string().max(10)), reelle: nul(z.string().max(10)), commentaire: z.string().max(500).optional() }
  commande(serveur, deps, 'ajouterRelease', strict({ initiative: IniId, version: z.string().max(40), ...champs }), Objet, (c, e) => c.ajouterRelease(e))
  commande(serveur, deps, 'modifierRelease', strict({ release: RelIniId, version: z.string().max(40).optional(), ...champs }), Objet, (c, e) => c.modifierRelease(e))
  commande(serveur, deps, 'retirerRelease', strict({ release: RelIniId }), Objet, (c, e) => c.retirerRelease(e))
  commande(serveur, deps, 'inscrireRelease', strict({ release: RelIniId, seance: InstanceId }), Objet, (c, e) => c.inscrireRelease(e))
  commande(serveur, deps, 'retirerInscription', strict({ release: RelIniId }), Objet, (c, e) => c.retirerInscription(e))
  commande(serveur, deps, 'deciderRelease', strict({
    release: RelIniId, seance: InstanceId, decision: DecisionComite,
    nc: strict({ intitule: z.string().max(200), description: z.string().max(2000).optional(), bloquante: z.boolean() }).optional(),
  }), Objet, (c, e) => c.deciderRelease(e))
  commande(serveur, deps, 'requalifierNc', strict({ nc: NcId, bloquante: z.boolean() }), Objet, (c, e) => c.requalifierNc(e))
  commande(serveur, deps, 'ouvrirNcComite', strict({ initiative: IniId, intitule: z.string().max(200), description: z.string().max(2000).optional(), bloquante: z.boolean() }), Objet, (c, e) => c.ouvrirNcComite(e))
  commande(serveur, deps, 'leverNcComite', strict({ nc: NcId }), Objet, (c, e) => c.leverNcComite(e))

  // Checklist du comité de mise en production (UX-E37, LLD seance-mep § 2.1) : lecture ouverte, modèle réglé par l'architecte ou le responsable de la production (contrôlé dans les use cases)
  lecture(serveur, deps, '/settings/production-checklist', z.object({}), z.object({
    modele: ModeleChecklistMep, source: z.enum(['fichier', 'defaut']), erreur: z.string().nullable(), pointsCadre: z.array(z.string()), modifiable: z.boolean(),
  }), (c) => c.lireChecklistMep())
  commande(serveur, deps, 'modifierChecklistMep', EntreeModifierChecklistMep, ModeleChecklistMep, (c, e) => c.modifierChecklistMep(e), { bodyLimit: 65536 })
  commande(serveur, deps, 'reinitialiserChecklistMep', strict({}), ModeleChecklistMep, (c) => c.reinitialiserChecklistMep())
}

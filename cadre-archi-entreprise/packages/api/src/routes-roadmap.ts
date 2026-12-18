import type { FastifyInstance } from 'fastify'
import { DureeTrimestres, ExerciceId, InstanceId, IniId, ok, Trimestre, TrimestreEquipe } from '@cadre/domaine'
import { EntreeChiffrerInitiative, EntreeDefinirChargeTransverse, EntreeRedigerNoteCadrage, EntreeEnregistrerLots, SchemaApercuCreation } from '@cadre/application'
import { z } from 'zod'
import { SortieApercuChargeEquipes, SortieApercuCreation, SortieVueRoadmap, SortieExportRoadmap } from './sorties.ts'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { optionnel, PPTX, sortieObjet } from './routes-communs.ts'

export const enregistrerRoutesRoadmap = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Roadmap en lecture seule (UX-E12-F03) : les dates des initiatives, sans composition ni sélection
  lecture(serveur, deps, '/roadmap/views', z.strictObject({
    exercice: optionnel(ExerciceId), annee: optionnel(z.coerce.number().int().min(2000).max(2100)), nonRetenues: optionnel(z.enum(['1', '0']).transform((v) => v === '1')),
  }), SortieVueRoadmap, (c, e) => c.lireRoadmapVues(e))
  // Aperçu de la charge des équipes d'un projet en cours de saisie (wizards du porteur) : même calcul que la Roadmap capacitaire, rien n'est écrit
  commande(serveur, deps, 'previsualiserChargeEquipes', strict({
    id: IniId, avecLots: z.boolean(), demarrage: optionnel(Trimestre.nullable()), dureeTrimestres: optionnel(DureeTrimestres.max(8).nullable()), equipe: optionnel(z.string().max(60).nullable()),
    budget: optionnel(z.number().int().min(0).nullable()),
    lots: optionnel(z.array(strict({ id: optionnel(z.string().max(40)), titre: z.string().min(1).max(200), debut: z.union([Trimestre, z.literal('a_la_suite')]), dureeTrimestres: DureeTrimestres, equipe: z.string().max(60).nullable(), budget: z.number().int().min(0).nullable() })).max(20)),
  }), SortieApercuChargeEquipes, (c, e) => c.previsualiserChargeEquipes(e), { bodyLimit: 16 * 1024 })

  // Aperçu de l'assistant de création (étapes, qualification, voisines, placement) : lecture seule, rien n'est écrit
  commande(serveur, deps, 'previsualiserCreation', SchemaApercuCreation, SortieApercuCreation, (c, e) => c.previsualiserCreation(e), { bodyLimit: 64 * 1024 })

  // Planning et lots d'une initiative en une écriture atomique (wizards du porteur : calendrier, lots, build)
  commande(serveur, deps, 'enregistrerLots', EntreeEnregistrerLots, sortieObjet, (c, e) => c.enregistrerLots(e), { bodyLimit: 64 * 1024 })

  // Chiffrage d'une porte (A : build, run, calendrier ; B : prévisions, sous-enveloppes), une écriture
  commande(serveur, deps, 'chiffrerInitiative', EntreeChiffrerInitiative, sortieObjet, (c, e) => c.chiffrerInitiative(e), { bodyLimit: 64 * 1024 })

  // Note de cadrage (porte B) et charge transverse en un total
  // Proposition de note de cadrage depuis un document déjà déposé (assistant) : ne retient ni n'écrit rien, la personne relit puis `redigerNoteCadrage` écrit.
  commande(serveur, deps, 'proposerNoteCadrage', z.strictObject({ id: IniId, piece: optionnel(z.string().max(255)) }),
    z.object({ degrade: z.boolean(), piece: z.string(), perimetre: z.string(), horsPerimetre: z.string(), enjeux: z.array(z.string()) }),
    (c, e) => c.proposerNoteCadrage({ id: e.id, ...(e.piece === undefined ? {} : { piece: e.piece }) }), { bodyLimit: 4096 })
  commande(serveur, deps, 'redigerNoteCadrage', EntreeRedigerNoteCadrage, sortieObjet, (c, e) => c.redigerNoteCadrage(e), { bodyLimit: 16 * 1024 })
  commande(serveur, deps, 'definirChargeTransverse', EntreeDefinirChargeTransverse, sortieObjet, (c, e) => c.definirChargeTransverse(e))

  // Export pptx de la Roadmap en vision simple : rend la même lecture que l'écran en fichier, base64 dans la réponse ; rien n'est écrit ni stocké
  commande(serveur, deps, 'exporterRoadmap', strict({
    exercice: optionnel(ExerciceId), annee: optionnel(z.number().int().min(2000).max(2100)), nonRetenues: optionnel(z.boolean()),
  }), SortieExportRoadmap, async (c, e) => {
    const r = await c.exporterRoadmap(e)
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 4 * 1024 })

  // Export pptx de la slide « coût par équipe » d'un trimestre : même lecture que `GET /equipes/ecart`, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideCoutEquipes', strict({ trimestre: TrimestreEquipe }), SortieExportRoadmap, async (c, e) => {
    const r = await c.exporterSlideCoutEquipes(e)
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la slide Budget d'un exercice : même lecture que `GET /budget/exercices/:id/syntheses-campagnes`, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideBudget', strict({ exercice: ExerciceId }), SortieExportRoadmap, async (c, e) => {
    const r = await c.exporterSlideBudget(e)
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la slide Gaps : même lecture que la matrice des gaps, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideGaps', strict({}), SortieExportRoadmap, async (c) => {
    const r = await c.exporterSlideGaps()
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la slide Applications : même lecture que la notation du parc, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideApplications', strict({}), SortieExportRoadmap, async (c) => {
    const r = await c.exporterSlideApplications()
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la slide « Règles en écart » : les non-conformités en cours, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideReglesEcart', strict({}), SortieExportRoadmap, async (c) => {
    const r = await c.exporterSlideReglesEcart()
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la carte TIME : même lecture que `GET /notation/carte` (mêmes filtres), base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideTime', strict({ domaine: z.string().optional(), criticite: z.string().optional() }), SortieExportRoadmap, async (c, e) => {
    const r = await c.exporterSlideTime(e)
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la slide d'une instance : même ordre du jour que le pack de revue, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideInstance', strict({ revue: InstanceId }), SortieExportRoadmap, async (c, e) => {
    const r = await c.exporterSlideInstance(e)
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la slide Équipes : même lecture que le référentiel des équipes, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideEquipes', strict({}), SortieExportRoadmap, async (c) => {
    const r = await c.exporterSlideEquipes()
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la slide Capacités métier : même lecture que la carte des capacités, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideCapacites', strict({}), SortieExportRoadmap, async (c) => {
    const r = await c.exporterSlideCapacites()
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la slide Lots par vague : même lecture que l'ordre de construction, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideLots', strict({}), SortieExportRoadmap, async (c) => {
    const r = await c.exporterSlideLots()
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la slide Décisions : les décisions en attente (même lecture que l'écran Décisions), base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideDecisions', strict({}), SortieExportRoadmap, async (c) => {
    const r = await c.exporterSlideDecisions()
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })

  // Export pptx de la Roadmap en frise mensuelle : même lecture et mêmes paramètres que `exporterRoadmap`, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideGantt', strict({
    exercice: optionnel(ExerciceId), annee: optionnel(z.number().int().min(2000).max(2100)), nonRetenues: optionnel(z.boolean()),
  }), SortieExportRoadmap, async (c, e) => {
    const r = await c.exporterSlideGantt(e)
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 4 * 1024 })

  // Export pptx de la slide Enjeux et OKR : même lecture que l'arbre de l'écran Enjeux, base64 dans la réponse ; rien n'est écrit
  commande(serveur, deps, 'exporterSlideEnjeux', strict({}), SortieExportRoadmap, async (c) => {
    const r = await c.exporterSlideEnjeux()
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  }, { bodyLimit: 1024 })
}

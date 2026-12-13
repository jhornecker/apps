import { AdequationFonctionnelle, AdequationTechnique, SyntheseAdequation, ApercuNotation, ApercuSeuils, CarteTime, EcranSeuils, NotationParc, OngletNotation, SyntheseNotation } from '@cadre/application'
import { GrapheEvaluation, GraviteNc, IssueContradiction, NiveauSchema, TAILLE_MAX_GRAPHE_MARKDOWN, CleElement, ok, AppId, AvisFamilleArchitecture, AxeNotation, FamilleRegle, NiveauConformite, RegId, CibleAvis, CritereProposable, Criticite, EtatSeuilsNotation, ModeNote, NiveauCompletude, NiveauContournements, NiveauDette, NiveauSatisfaction, NiveauStabilite, NotationApplication, Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { limiteStricte } from './limite.ts'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'
import { SortieExportRoadmap } from './sorties.ts'

// Notation des applications (UX-E10-L1) : une route par use case, aucune règle ici (rôles, modes, seuils : dans les use cases).

const nul = <T extends z.ZodType>(s: T) => s.nullable().optional()
const strict = z.strictObject
const saisieNote = strict({ mode: ModeNote, note: z.number().int().optional(), motif: nul(z.string().max(2000)) })
const entier = z.number().int()
const PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'

export const enregistrerRoutesNotation = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const criteres = strict({ dette: nul(NiveauDette), stabilite: nul(NiveauStabilite), completude: nul(NiveauCompletude), satisfaction: nul(NiveauSatisfaction), contournements: nul(NiveauContournements) })
  commande(serveur, deps, 'renseignerCriteres', strict({
    id: AppId,
    criteres: criteres.optional(),
    nombreUtilisateurs: nul(entier),
  }), Objet, (c, e) => c.renseignerCriteres(e))
  commande(serveur, deps, 'retenirNotes', strict({ id: AppId, sante: nul(saisieNote), adequation: nul(saisieNote) }), Objet, (c, e) => c.retenirNotes(e))
  // Onglet Notation (UX-E10-L4, audit M2) : toute la saisie en une écriture.
  const choixAxe = strict({ choix: z.enum(['proposee', '1', '2', '3', '4', '5']).nullable(), motif: nul(z.string().max(2000)) })
  commande(serveur, deps, 'noterApplication', strict({
    id: AppId,
    criticite: Criticite.optional(),
    nombreUtilisateurs: nul(entier),
    criteres: criteres.optional(),
    architecte: nul(entier),
    familles: z.array(strict({ cible: CibleAvis, avis: AvisFamilleArchitecture.nullable() })).max(50).optional(),
    sante: choixAxe.optional(),
    adequation: choixAxe.optional(),
  }), Objet, (c, e) => c.noterApplication(e), { bodyLimit: 16_384 })
  // Onglets d'adéquation de la fiche (UX-E19-F02) : un onglet, une écriture, avis général obligatoire.
  const texte = (max: number) => nul(z.string().max(max))
  const saisieFonctionnelle = {
    criticite: Criticite.optional(),
    nombreUtilisateurs: nul(entier),
    criteres: strict({ completude: nul(NiveauCompletude), satisfaction: nul(NiveauSatisfaction), contournements: nul(NiveauContournements) }).optional(),
  }
  const saisieTechnique = {
    criteres: strict({ dette: nul(NiveauDette), stabilite: nul(NiveauStabilite) }).optional(),
    verdicts: z.array(strict({ regle: RegId, niveau: NiveauConformite.nullable(), raison: texte(500), explication: texte(2000) })).max(300).optional(),
    familles: z.array(strict({ famille: FamilleRegle, niveau: NiveauConformite.nullable(), motif: texte(500) })).max(FamilleRegle.options.length).optional(),
    globale: strict({ note: z.number().int().nullable(), motif: texte(1000) }).optional(),
  }
  commande(serveur, deps, 'noterAdequationFonctionnelle', strict({ id: AppId, avis: z.string().max(4000), ...saisieFonctionnelle, retenue: choixAxe.optional() }), Objet,
    (c, e) => c.noterAdequationFonctionnelle(e), { bodyLimit: 16_384 })
  commande(serveur, deps, 'noterAdequationTechnique', strict({ id: AppId, avis: z.string().max(4000), ...saisieTechnique, retenue: choixAxe.optional() }), Objet,
    (c, e) => c.noterAdequationTechnique(e), { bodyLimit: 128 * 1024 })
  // Aperçus du brouillon (lecture seule, en POST car la saisie est volumineuse) : les mêmes contrôles et la même cascade que l'enregistrement.
  commande(serveur, deps, 'apercuAdequationFonctionnelle', strict({ id: AppId, ...saisieFonctionnelle }), AdequationFonctionnelle, (c, e) => c.apercuAdequationFonctionnelle(e), { bodyLimit: 16_384 })
  commande(serveur, deps, 'apercuAdequationTechnique', strict({ id: AppId, ...saisieTechnique }), AdequationTechnique, (c, e) => c.apercuAdequationTechnique(e), { bodyLimit: 128 * 1024 })
  // Graphe, schémas et NC de la fiche (UX-E19-F03)
  commande(serveur, deps, 'modifierGrapheApplication', strict({ id: AppId, graphe: GrapheEvaluation }), Objet, (c, e) => c.modifierGrapheApplication(e), { bodyLimit: 256 * 1024 })
  commande(serveur, deps, 'importerGrapheMarkdownApplication', strict({ id: AppId, markdown: z.string().max(TAILLE_MAX_GRAPHE_MARKDOWN) }), Objet, (c, e) => c.importerGrapheMarkdownApplication(e), { bodyLimit: 1024 * 1024 })
  commande(serveur, deps, 'trancherContradictionApplication', strict({
    id: AppId, cle: CleElement, issue: IssueContradiction.nullable(), retenue: nul(z.number().int().min(0).max(4)), question: texte(1000),
  }), Objet, (c, e) => c.trancherContradictionApplication(e))
  commande(serveur, deps, 'validerGrapheApplication', strict({ id: AppId }), Objet, (c, e) => c.validerGrapheApplication(e))
  commande(serveur, deps, 'ouvrirNcDepuisVerdict', strict({ id: AppId, gravite: GraviteNc, regles: z.array(RegId).max(300).optional() }),
    z.object({ application: Objet, nc: z.array(Objet) }), (c, e) => c.ouvrirNcDepuisVerdict(e))
  commande(serveur, deps, 'proposerVerdictsApplication', strict({ id: AppId }), z.object({ degrade: z.boolean(), propositions: z.number().int(), sansPreuve: z.number().int() }),
    (c, e) => c.proposerVerdictsApplication(e), { bodyLimit: 1024, config: limiteStricte(5, 60_000) })
  commande(serveur, deps, 'retenirVerdictsProposesApplication', strict({ id: AppId, regles: z.array(RegId).min(1).max(300).optional() }),
    z.object({ application: Objet, retenues: z.array(z.string()), ignorees: z.array(z.string()) }), (c, e) => c.retenirVerdictsProposesApplication(e), { bodyLimit: 16 * 1024 })
  commande(serveur, deps, 'ecarterVerdictProposeApplication', strict({ id: AppId, regle: RegId }), Objet, (c, e) => c.ecarterVerdictProposeApplication(e))
  commande(serveur, deps, 'exporterSchemaApplication', strict({ id: AppId, niveau: NiveauSchema }), SortieExportRoadmap, async (c, e) => {
    const r = await c.exporterSchemaApplication(e)
    return r.ok ? ok({ nom: r.valeur.nom, type: PPTX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64') }) : r
  })
  commande(serveur, deps, 'marquerNotationRevue', strict({ id: AppId }), Objet, (c, e) => c.marquerNotationRevue(e))
  commande(serveur, deps, 'modifierSeuilsNotation', strict({
    seuils: strict({
      prioriteRefonte: strict({ adequationMax: entier.optional(), utilisateursHaute: entier.optional(), utilisateursMoyenne: entier.optional() }).optional(),
      delaiRevueMois: entier.optional(),
      horizonFinSupportMois: entier.optional(),
      synchronisationAuto: z.boolean().optional(),
    }),
    motif: nul(z.string().max(2000)),
  }), EtatSeuilsNotation, (c, e) => c.modifierSeuilsNotation(e), { bodyLimit: 4096 })
  // Propositions de l'assistant (UX-E10-F12) : à la demande seulement, limite stricte ; retenues ou rejetées par l'architecte.
  commande(serveur, deps, 'demanderPropositionsNotation', strict({ applications: z.array(AppId).min(1).max(20).optional(), sansNote: z.boolean().optional() }),
    z.object({ degrade: z.boolean(), resultats: z.array(z.object({ application: z.string(), statut: z.string(), propositions: entier, ecartees: entier })), propositions: entier }),
    (c, e) => c.demanderPropositionsNotation(e), { bodyLimit: 2048, config: limiteStricte(5, 60_000) })
  commande(serveur, deps, 'retenirPropositionsNotation', strict({ id: AppId, criteres: z.array(CritereProposable).min(1).max(6).optional(), axe: AxeNotation.optional() }),
    Objet, (c, e) => c.retenirPropositionsNotation(e))
  commande(serveur, deps, 'ecarterPropositionNotation', strict({ id: AppId, critere: CritereProposable }), Objet, (c, e) => c.ecarterPropositionNotation(e))
  // Export et import xlsx du parc (UX-E10-F14) : fichier en base64, rien n'est stocké ; l'application relit et revalide le classeur.
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  const tailleEchange = deps.tailleMaxImport ?? 10 * 1024 * 1024
  const fichier = { nom: z.string().max(255), contenuBase64: z.string() }
  const octets = (b64: string) => new Uint8Array(Buffer.from(b64, 'base64'))
  commande(serveur, deps, 'exporterNotationParc', strict({}), z.object({ nom: z.string(), type: z.string(), contenuBase64: z.string(), taille: entier, lignes: entier }), async (c) => {
    const r = await c.exporterNotationParc()
    return r.ok ? ok({ nom: r.valeur.nom, type: XLSX, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64'), taille: r.valeur.contenu.length, lignes: r.valeur.lignes }) : r
  }, { bodyLimit: 1024, config: limiteStricte(10, 60_000) })
  const valeur = z.union([z.string(), z.number()]).nullable()
  const LigneImport = z.object({
    ligne: entier, application: z.string(), titre: z.string().nullable(),
    changements: z.array(z.object({ champ: z.string(), avant: valeur, apres: valeur })),
    sante: z.object({ avant: entier.nullable(), apres: entier.nullable() }), adequation: z.object({ avant: entier.nullable(), apres: entier.nullable() }),
    erreurs: z.array(z.object({ colonne: z.string(), code: z.string() })),
  })
  commande(serveur, deps, 'previsualiserImportNotation', strict(fichier), z.object({ lignes: z.array(LigneImport), inchangees: entier, erreurs: entier, aAppliquer: entier }),
    (c, e) => c.previsualiserImportNotation({ nom: e.nom, contenu: octets(e.contenuBase64) }), { bodyLimit: Math.ceil(tailleEchange * 1.4) + 4096, config: limiteStricte(5, 60_000) })
  commande(serveur, deps, 'appliquerImportNotation', strict({ ...fichier, retenus: z.array(AppId).max(2000).optional() }), z.object({ appliquees: entier, ecartees: entier, applications: z.array(z.string()), echecs: z.array(z.object({ application: z.string(), code: z.string() })) }),
    (c, e) => c.appliquerImportNotation({ nom: e.nom, contenu: octets(e.contenuBase64), retenus: e.retenus }), { bodyLimit: Math.ceil(tailleEchange * 1.4) + 4096 + 2000 * 12, config: limiteStricte(5, 60_000) })
  lecture(serveur, deps, '/applications/:id/notation', z.object({ id: AppId }), NotationApplication, (c, e) => c.lireNotationApplication(e))
  // Écrans de la notation (UX-E10-L4, LLD docs/lld/UX-E10-F09.md) : une requête par écran.
  const court = (max: number) => z.string().max(max).optional()
  lecture(serveur, deps, '/notation/parc', z.object({ tri: court(20), sens: court(4) }), NotationParc, (c, e) => c.lireNotationParc(e))
  lecture(serveur, deps, '/notation/carte-time', z.object({ domaine: court(200), criticite: court(10) }), CarteTime, (c, e) => c.lireCarteTime(e))
  lecture(serveur, deps, '/applications/:id/notation/onglet', z.object({ id: AppId }), OngletNotation, (c, e) => c.lireOngletNotation(e))
  // Fiche application, onglets d'adéquation (UX-E19-F02)
  lecture(serveur, deps, '/applications/:id/adequation/synthese', z.object({ id: AppId }), SyntheseAdequation, (c, e) => c.lireSyntheseAdequation(e))
  lecture(serveur, deps, '/applications/:id/adequation/fonctionnelle', z.object({ id: AppId }), AdequationFonctionnelle, (c, e) => c.lireAdequationFonctionnelle(e))
  lecture(serveur, deps, '/applications/:id/adequation/technique', z.object({ id: AppId }), AdequationTechnique, (c, e) => c.lireAdequationTechnique(e))
  lecture(serveur, deps, '/applications/:id/notation/synthese', z.object({ id: AppId }), SyntheseNotation, (c, e) => c.lireSyntheseNotation(e))
  lecture(serveur, deps, '/applications/:id/notation/apercu', z.object({
    id: AppId, dette: court(20), stabilite: court(20), completude: court(20), satisfaction: court(20), contournements: court(20),
    utilisateurs: court(12), architecte: court(1), familles: court(2000), sante: court(10), adequation: court(10),
  }), ApercuNotation, (c, e) => c.apercuNotation(e))
  lecture(serveur, deps, '/parametrage/notation', z.object({}), EtatSeuilsNotation, (c) => c.lireSeuilsNotation())
  // Écran des seuils (maquette 08) et aperçu de l'effet sur le parc avant d'enregistrer.
  lecture(serveur, deps, '/parametrage/notation/ecran', z.object({}), EcranSeuils, (c) => c.lireEcranSeuils())
  lecture(serveur, deps, '/parametrage/notation/apercu', z.object({
    adequationMax: court(4), utilisateursHaute: court(12), utilisateursMoyenne: court(12), delaiRevueMois: court(4), horizonFinSupportMois: court(4),
  }), ApercuSeuils, (c, e) => c.apercuSeuilsNotation(e))
}

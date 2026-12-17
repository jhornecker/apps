import {
  AppId, AvisGeneral, BAREME_CONFORMITE, ClassementTime, Criticite, ok, DateIso, dispositionDe, Disposition, contradictionsOuvertes, echangesEnQuestion, ecartTime, EtatFamille, etatRevueAxe,
  FamilleRegle, finDeSupportApplication, GraviteNc, Preuve, GrapheApplication, NiveauConformite, NiveauRegle, noteArchitectureCascade, NoteArchitectureCascade, noteProposee, NoteSurCinq, NotationApplication,
  niveauDepuisNote, optionsRetenue, prioriteRefonte, RegId, resoudreChoix, schemasEvaluation, StatutRevue, timePropose, VerdictApplication, VerificationRegle,
  fluxAbsents, ModeEchange, OrigineSchema, SourceSchema, type ContenuSchema, type NiveauSchema,
  type Application, type AxeNotation, type NotationConformite, type Regle, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { extensionsActives } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { niveauDepuisProposition } from '../commandes/verdicts-proposes-application.ts'
import { transformationFonctionnelle, transformationTechnique, type Appliquer, type SaisieFonctionnelle, type SaisieTechnique } from '../commandes/noter-adequation.ts'
import { tous, type DepsRequete } from './commun.ts'
import { stacksDuGraphe } from './stacks-schema.ts'
import { TraitLien, traitsLiens } from './traits-liens.ts'
import { geste } from './notation-parc.ts'
import { Geste, SignalEcran, TechnologieUtilisee, AxeApercu } from './notation-ecrans-sorties.ts'
import { choixLus, entreesProposition, notationDe, type DepsSeuilsNotation } from './notation.ts'
import { libelleVersion, signauxEcran } from './notation-signaux.ts'
import { avecNoms, SortieNoms } from './noms.ts'
import { contexte, lireApplication, technologiesUtilisees, type Contexte } from './onglet-notation.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { etatSchemaApplication } from '../schemas/application.ts'

// Lectures des onglets d'adéquation de la fiche application (UX-E19-F02, LLD docs/lld/UX-E19.md § 3.2) : le front affiche, il ne calcule rien.

type Deps = DepsRequete & DepsSeuilsNotation & { documents: StockageDocuments }

const Application_ = z.strictObject({ id: AppId, titre: z.string(), criticite: Criticite })

/** Mise à jour d'un onglet : date, auteur, prochaine revue conseillée et signaux « à revoir ». */
export const RevueOnglet = z.strictObject({
  statut: StatutRevue,
  aRevoir: z.boolean(),
  revueLe: DateIso.nullable(),
  prochaineRevue: DateIso.nullable(),
  motifs: z.array(SignalEcran),
  /** « Revu sans changement » : qui et quand, tant que cette confirmation est la dernière mise à jour de l'onglet ; nul sinon. */
  sansChangement: z.strictObject({ par: z.string(), le: DateIso }).nullable(),
})

const AxeSynthese = z.strictObject({
  /** Note retenue, mode, et note proposée du moment. */
  note: NoteSurCinq.nullable(),
  mode: z.enum(['proposee', 'forcee', 'manuelle']).nullable(),
  proposee: NoteSurCinq.nullable(),
  motif: z.string().nullable(),
  /** Avis général de l'onglet (texte complet : la coupe est faite par le front), `null` : à rédiger. */
  avis: AvisGeneral.nullable(),
  revue: RevueOnglet,
})

export const SyntheseAdequation = z.strictObject({
  application: Application_,
  poids: z.strictObject({ criticite: Criticite, utilisateurs: z.number().int().nullable(), prioriteRefonte: z.string().nullable(), signaux: z.array(SignalEcran) }),
  time: z.strictObject({ propose: ClassementTime.nullable(), decide: ClassementTime.nullable(), ecart: z.boolean() }),
  fonctionnelle: AxeSynthese,
  technique: AxeSynthese,
  gestes: z.strictObject({ noterFonctionnelle: Geste, noterTechnique: Geste, marquerRevue: Geste }),
  noms: SortieNoms,
})
export type SyntheseAdequation = z.infer<typeof SyntheseAdequation>

export const AdequationFonctionnelle = z.strictObject({
  application: Application_,
  utilisateurs: z.number().int().nullable(),
  criteres: NotationApplication.shape.criteres,
  apercu: AxeApercu,
  choix: z.string().nullable(),
  avis: AvisGeneral.nullable(),
  /** Avis proposé par l'assistant (UX-E32), non écrit : visible tant que la personne ne l'a pas enregistré tel quel. `null` : rien à proposer. */
  avisPropose: z.string().nullable(),
  revue: RevueOnglet,
  gestes: z.strictObject({ noter: Geste, marquerRevue: Geste }),
  /** Noms des auteurs cités (avis, saisies, verdicts), par identifiant. */
  noms: SortieNoms,
})
export type AdequationFonctionnelle = z.infer<typeof AdequationFonctionnelle>

export const RegleConformite = z.strictObject({
  id: RegId,
  titre: z.string(),
  niveau: NiveauRegle,
  verification: VerificationRegle,
  critere: z.string(),
  /** Règle retirée du référentiel mais qui porte encore un verdict. */
  retiree: z.boolean(),
  verdict: VerdictApplication.nullable(),
})
export const FamilleConformite = z.strictObject({
  famille: FamilleRegle,
  regles: z.array(RegleConformite),
  notees: z.number().int(),
  /** Règles actives de la famille (les retirées qui portent encore un verdict n'y comptent pas) : l'écran affiche « notées sur actives ». */
  actives: z.number().int(),
  calcule: NiveauConformite.nullable(),
  effectif: NiveauConformite.nullable(),
  etat: EtatFamille,
  /** Niveau saisi ou forcé de la famille, avec son motif ; `null` : on suit le calcul. */
  saisie: z.strictObject({ niveau: NiveauConformite, motif: z.string().nullable(), par: z.string(), le: DateIso }).nullable(),
})

/** Verdict proposé par l'assistant et pas encore traité : `niveau` est celui que prendrait le verdict retenu, `null` pour un « à confirmer » (la règle reste non notée). */
export const VerdictProposeLu = z.strictObject({
  regle: RegId,
  niveau: NiveauConformite.nullable(),
  gravite: GraviteNc.nullable(),
  question: z.string().nullable(),
  explication: z.string().nullable(),
  preuve: Preuve.nullable(),
})
/** Dernière demande de verdicts à l'assistant : seules les propositions en attente sont rendues. `null` : aucune demande. */
export const PropositionsVerdictsLues = z.strictObject({ demandeeLe: DateIso, enAttente: z.number().int(), propositions: z.array(VerdictProposeLu) })

/** Flux nommé par les boîtes du schéma calculé (comme l'écart d'une initiative). */
const FluxNommeLu = z.strictObject({ de: z.string(), vers: z.string(), deNom: z.string(), versNom: z.string(), libelle: z.string(), technologie: z.string(), mode: ModeEchange.nullable() })
/**
 * Schéma C1 / C2 enregistré sur l'application (UX-E22-F08) : la fiche le dessine à la place du calculé. `fluxAbsents` : flux du référentiel apparus
 * depuis la dernière écriture et absents du schéma (calculés par le serveur ; ajoutés seulement au clic de l'architecte).
 */
export const SchemaPropreApplication = z.strictObject({
  source: SourceSchema,
  disposition: Disposition,
  revision: z.number().int(),
  derniereVersion: z.strictObject({ genese: z.strictObject({ origine: OrigineSchema, le: DateIso }), le: DateIso, origine: OrigineSchema, par: z.string() }),
  fluxAbsents: z.array(FluxNommeLu),
})
export type SchemaPropreApplication = z.infer<typeof SchemaPropreApplication>

export const AdequationTechnique = z.strictObject({
  application: Application_,
  criteres: NotationApplication.shape.criteres,
  apercu: AxeApercu,
  choix: z.string().nullable(),
  finDeSupport: z.strictObject({ niveau: z.string(), le: DateIso.nullable(), ref: z.string().nullable(), objet: z.string().nullable() }).nullable(),
  technologies: z.array(TechnologieUtilisee),
  conformite: z.strictObject({
    note: NoteArchitectureCascade.shape.note,
    etat: NoteArchitectureCascade.shape.etat,
    calculee: NoteArchitectureCascade.shape.calculee,
    globale: z.strictObject({ note: NoteSurCinq, motif: z.string().nullable(), par: z.string(), le: DateIso }).nullable(),
    familles: z.array(FamilleConformite),
    /** Barème du serveur : note globale d'un niveau saisi au panneau (conforme 5, moyennement 3, non conforme 1). */
    bareme: z.strictObject({ conforme: NoteSurCinq, moyennement_conforme: NoteSurCinq, non_conforme: NoteSurCinq }),
    /** Niveau d'une note globale de 1 à 5 (index = note − 1), pour relire une note saisie ou importée dans le panneau. */
    niveauxDesNotes: z.array(NiveauConformite).length(5),
    comptes: z.strictObject({ conforme: z.number().int(), moyennement: z.number().int(), nonConforme: z.number().int(), nonApplicable: z.number().int(), nonNotees: z.number().int() }),
  }),
  graphe: z.strictObject({
    graphe: GrapheApplication,
    valide: z.boolean(),
    contradictionsOuvertes: z.array(z.string()),
    echangesEnQuestion: z.array(z.string()),
    /** Schémas calculés du graphe (référentiel). */
    schemas: z.strictObject({ c1: Disposition.nullable(), c2: Disposition.nullable() }),
    /** Schémas enregistrés sur l'application (UX-E22-F08), nuls tant que l'architecte n'a rien enregistré : la fiche dessine l'enregistré s'il existe, sinon le calculé. */
    propres: z.strictObject({ c1: SchemaPropreApplication.nullable(), c2: SchemaPropreApplication.nullable() }),
    traits: z.strictObject({ c1: z.array(TraitLien).nullable(), c2: z.array(TraitLien).nullable() }),
  }),
  propositionsVerdicts: PropositionsVerdictsLues.nullable(),
  avis: AvisGeneral.nullable(),
  /** Avis proposé par l'assistant (UX-E32), non écrit : visible tant que la personne ne l'a pas enregistré tel quel. `null` : rien à proposer. */
  avisPropose: z.string().nullable(),
  revue: RevueOnglet,
  gestes: z.strictObject({ noter: Geste, marquerRevue: Geste, graphe: Geste, /** « Valider le schéma » : droit, puis contradictions ouvertes. */ validerGraphe: Geste, /** « Modifier le schéma » (éditeur C1/C2, UX-E22-F08). */ schema: Geste, exporter: Geste, ouvrirNc: Geste, /** Retenir ou écarter un verdict proposé par l'assistant. */ propositions: Geste, /** Nombre de verdicts « non conforme » sans NC. */ ncAOuvrir: z.number().int() }),
  noms: SortieNoms,
})
export type AdequationTechnique = z.infer<typeof AdequationTechnique>

const revueDe = (app: Application, axe: AxeNotation, ctx: Contexte, signaux: ReturnType<typeof signauxEcran>, finDeSupport: ReturnType<typeof finDeSupportApplication>, evenements: Parameters<typeof etatRevueAxe>[1]['evenements']): z.infer<typeof RevueOnglet> => {
  const r = etatRevueAxe(axe, {
    app, evenements, finDeSupport: finDeSupport === null ? null : { le: finDeSupport.le, connueLe: finDeSupport.connueLe, ref: finDeSupport.ref }, aujourdhui: ctx.aujourdhui, seuils: ctx.seuils,
  })
  const motifs = signaux.filter((s) => r.motifs.some((m) => m.motif === s.motif && m.ref === s.ref && m.le === s.le))
  const confirmation = axe === 'sante' ? app.confirmationTechnique : app.confirmationFonctionnelle
  const sansChangement = confirmation !== null && confirmation.le === r.revueLe ? { par: typeof confirmation.par === 'string' ? confirmation.par : '', le: confirmation.le } : null
  // Un avis enregistré sans note retenue date quand même l'onglet : la carte ne dit pas « jamais » alors que la revue a eu lieu.
  const datee = r.revueLe ?? (axe === 'sante' ? app.revueTechniqueLe : app.revueFonctionnelLe) ?? null
  return { statut: r.statut, aRevoir: r.aRevoir, revueLe: datee, prochaineRevue: r.prochaineRevue, motifs, sansChangement }
}

/** Contexte de lecture commun : l'application, ses technologies, les règles (la cascade en a besoin). */
const lire = async (
  deps: Deps, action: 'lireSyntheseAdequation' | 'lireAdequationFonctionnelle' | 'lireAdequationTechnique' | 'apercuAdequationFonctionnelle' | 'apercuAdequationTechnique', id: string,
  transformation?: Result<Appliquer, ErreurCommande>,
) => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  if (transformation !== undefined && !transformation.ok) return transformation
  const lu = await lireApplication(deps, id)
  if (!lu.ok) return lu
  const [ctx, initiatives] = await Promise.all([contexte(deps, lu.valeur), tous(deps.index, 'initiative')])
  // Aperçu : la saisie du brouillon est appliquée en mémoire, rien n'est écrit ; mêmes contrôles que l'enregistrement.
  const app = transformation === undefined ? ok(lu.valeur) : transformation.valeur(lu.valeur, ctx.regles, acces.valeur.id, ctx.aujourdhui)
  if (!app.ok) return app
  return ok({ app: app.valeur, u: acces.valeur, ctx, regles: ctx.regles, initiatives })
}

const apercuAxe = (app: Application, axe: AxeNotation, ctx: Contexte, regles: readonly Regle[]): z.infer<typeof AxeApercu> => {
  const entrees = entreesProposition(app, ctx.technologies, ctx.aujourdhui, regles)
  const proposition = noteProposee(axe, entrees)
  const choix = resoudreChoix(choixLus(app)[axe], proposition.note)
  return { proposition, options: optionsRetenue(proposition.note), choix, motifDemande: choix?.mode === 'forcee' }
}

type LecturePartielle = { app: Application; ctx: Contexte; regles: readonly Regle[]; initiatives: Parameters<typeof notationDe>[1] }

const notationDeLecture = (l: LecturePartielle) => notationDe(l.app, l.initiatives, l.ctx.aujourdhui, l.ctx.seuils, l.ctx.technologies, l.regles)

const resume = (l: LecturePartielle, axe: AxeNotation) => {
  const n = notationDeLecture(l)
  const a = axe === 'sante' ? n.sante : n.adequation
  return { n, a }
}

/** Synthèse de la fiche (onglet d'arrivée) : poids, état de chaque adéquation, avis et mise à jour. Tout rôle reconnu. */
export const lireSyntheseAdequation =
  (deps: Deps) =>
  async (entree: { id: string }): Promise<Result<SyntheseAdequation, ErreurCommande>> => {
    const l = await lire(deps, 'lireSyntheseAdequation', entree.id)
    if (!l.ok) return l
    const { app, u, ctx, regles } = l.valeur
    const part: LecturePartielle = { app, ctx, regles, initiatives: l.valeur.initiatives }
    const { n } = resume(part, 'sante')
    const signaux = signauxEcran(n, ctx.technologies, ctx.aujourdhui)
    const fin = finDeSupportApplication(app, ctx.technologies)
    const evenements = n.revue.motifs.filter((m) => m.motif === 'livraison' || m.motif === 'referentiel_techno')
    const axe = (nom: AxeNotation, avis: Application['avisFonctionnel']) => {
      const a = nom === 'sante' ? n.sante : n.adequation
      return { note: a.retenue, mode: a.mode, proposee: a.proposition.note, motif: a.motif, avis, revue: revueDe(app, nom, ctx, signaux, nom === 'sante' ? fin : null, evenements) }
    }
    const propose = timePropose(app.adequationFonctionnelle, app.santeTechnique)
    return ok(await avecNoms(deps, {
      application: { id: app.id, titre: app.titre, criticite: app.criticite },
      poids: { criticite: app.criticite, utilisateurs: app.nombreUtilisateurs?.valeur ?? null, prioriteRefonte: prioriteRefonte(app.adequationFonctionnelle, app.criticite, ctx.seuils), signaux },
      time: { propose, decide: app.time, ecart: ecartTime(app.time, propose) },
      fonctionnelle: axe('adequation', app.avisFonctionnel),
      technique: axe('sante', app.avisTechnique),
      gestes: { noterFonctionnelle: geste(u, 'noterAdequationFonctionnelle'), noterTechnique: geste(u, 'noterAdequationTechnique'), marquerRevue: geste(u, 'marquerAdequationRevue') },
    }))
  }

const avisProposeDe = (propose: string | null, pose: Application['avisFonctionnel']): string | null => (propose === null || pose?.texte === propose ? null : propose)

/** Onglet « Adéquation fonctionnelle » : critères, aperçu de la note, avis, mise à jour. Tout rôle reconnu. */
const construireFonctionnelle = async (deps: Deps, action: 'lireAdequationFonctionnelle' | 'apercuAdequationFonctionnelle', id: string, saisie?: SaisieFonctionnelle): Promise<Result<AdequationFonctionnelle, ErreurCommande>> => {
    const l = await lire(deps, action, id, saisie === undefined ? undefined : transformationFonctionnelle(saisie))
    if (!l.ok) return l
    const { app, u, ctx, regles, initiatives } = l.valeur
    const { n } = resume({ app, ctx, regles, initiatives }, 'adequation')
    const signaux = signauxEcran(n, ctx.technologies, ctx.aujourdhui)
    return ok(await avecNoms(deps, {
      application: { id: app.id, titre: app.titre, criticite: app.criticite },
      utilisateurs: app.nombreUtilisateurs?.valeur ?? null,
      criteres: app.criteres,
      apercu: apercuAxe(app, 'adequation', ctx, regles),
      choix: choixLus(app).adequation,
      avis: app.avisFonctionnel,
      avisPropose: avisProposeDe(app.propositionsNotation?.avis?.fonctionnel ?? null, app.avisFonctionnel),
      revue: revueDe(app, 'adequation', ctx, signaux, null, n.revue.motifs.filter((m) => m.motif === 'livraison')),
      gestes: { noter: geste(u, 'noterAdequationFonctionnelle'), marquerRevue: geste(u, 'marquerAdequationRevue') },
    }))
}
export const lireAdequationFonctionnelle = (deps: Deps) => (entree: { id: string }): Promise<Result<AdequationFonctionnelle, ErreurCommande>> =>
  construireFonctionnelle(deps, 'lireAdequationFonctionnelle', entree.id)
/** Aperçu de l'onglet fonctionnel avec la saisie du brouillon (rien n'est écrit) : l'écran n'a rien à calculer. */
export const apercuAdequationFonctionnelle = (deps: Deps) => (entree: { id: string } & SaisieFonctionnelle): Promise<Result<AdequationFonctionnelle, ErreurCommande>> => {
  const { id, ...saisie } = entree
  return construireFonctionnelle(deps, 'apercuAdequationFonctionnelle', id, saisie)
}

/** « Valider le schéma » : refusé sans le droit, puis pour un graphe déjà validé ou qui a des contradictions ouvertes (même ordre que la commande). */
const gesteValider = (droit: z.infer<typeof Geste>, graphe: GrapheApplication): z.infer<typeof Geste> =>
  !droit.permis ? droit
    : graphe.valideLe !== null ? { permis: false, raison: 'graphe_valide' }
      : contradictionsOuvertes(graphe).length > 0 ? { permis: false, raison: 'contradictions' } : droit

const comptesDe = (verdicts: readonly VerdictApplication[], actives: number) => {
  const c = (niveau: VerdictApplication['niveau']) => verdicts.filter((v) => v.niveau === niveau).length
  return { conforme: c('conforme'), moyennement: c('moyennement_conforme'), nonConforme: c('non_conforme'), nonApplicable: c('non_applicable'), nonNotees: Math.max(0, actives - verdicts.length) }
}

const propositionsEnAttente = (bloc: NotationConformite['propositionsVerdicts']): z.infer<typeof PropositionsVerdictsLues> | null => {
  if (bloc === null) return null
  const propositions = bloc.propositions.filter((p) => p.etat === 'propose')
    .map((p) => ({ regle: p.regle, niveau: niveauDepuisProposition(p), gravite: p.gravite, question: p.question, explication: p.explication, preuve: p.preuve }))
  return { demandeeLe: bloc.demandeeLe, enAttente: propositions.length, propositions }
}

/** Schéma enregistré d'un niveau, avec sa disposition et les flux du référentiel absents ; nul sans source lisible (la fiche montre alors le calculé). */
const schemaPropre = async (deps: Deps, app: Application, niveau: NiveauSchema, calcule: ContenuSchema | null): Promise<SchemaPropreApplication | null> => {
  const etat = await etatSchemaApplication(deps, app, niveau)
  if (etat.source === undefined) return null
  const s = etat.source
  return {
    source: s, disposition: dispositionDe(s), revision: s.revision,
    derniereVersion: { genese: s.genese ?? { origine: s.origine, le: s.genereLe }, le: s.genereLe, origine: s.origine, par: etat.par },
    fluxAbsents: fluxAbsents(calcule, s),
  }
}

/** Onglet « Adéquation technique » : santé, conformité à l'architecture (cascade), schémas C1 / C2, avis, mise à jour. Tout rôle reconnu. */
const construireTechnique = async (deps: Deps, action: 'lireAdequationTechnique' | 'apercuAdequationTechnique', id: string, saisie?: SaisieTechnique): Promise<Result<AdequationTechnique, ErreurCommande>> => {
    const l = await lire(deps, action, id, saisie === undefined ? undefined : transformationTechnique(saisie))
    if (!l.ok) return l
    const { app, u, ctx, regles, initiatives } = l.valeur
    const { n } = resume({ app, ctx, regles, initiatives }, 'sante')
    const signaux = signauxEcran(n, ctx.technologies, ctx.aujourdhui)
    const fin = finDeSupportApplication(app, ctx.technologies)
    const c = app.conformite
    const cascade = noteArchitectureCascade(c, regles)
    const verdicts = new Map(c.verdicts.map((v) => [v.regle as string, v]))
    const familles = cascade.familles.map((f) => ({
      famille: f.famille,
      regles: regles.filter((r) => r.famille === f.famille && (r.statut === 'active' || verdicts.has(r.id))).toSorted((a, b) => a.id.localeCompare(b.id))
        .map((r) => ({ id: r.id, titre: r.titre, niveau: r.niveau, verification: r.verification, critere: r.critere, retiree: r.statut !== 'active', verdict: verdicts.get(r.id) ?? null })),
      actives: regles.filter((r) => r.famille === f.famille && r.statut === 'active').length,
      notees: f.notees, calcule: f.calcule, effectif: f.effectif, etat: f.etat,
      saisie: f.saisie === null ? null : { niveau: f.saisie.niveau, motif: f.saisie.motif, par: f.saisie.par, le: f.saisie.le },
    })).filter((f) => f.regles.length > 0 || f.saisie !== null)
    const enQuestion = echangesEnQuestion(c.graphe)
    const contenus = schemasEvaluation(c.graphe, { id: app.id, titre: app.titre }, await stacksDuGraphe(deps, app))
    const c1 = contenus.c1 === null ? null : dispositionDe({ niveau: 'c1', ...contenus.c1 })
    const c2 = contenus.c2 === null ? null : dispositionDe({ niveau: 'c2', ...contenus.c2 })
    const propres = { c1: await schemaPropre(deps, app, 'c1', contenus.c1), c2: await schemaPropre(deps, app, 'c2', contenus.c2) }
    const technologies = technologiesUtilisees(app, ctx)
    const ncAOuvrir = c.verdicts.filter((v) => v.niveau === 'non_conforme' && v.nc === null).length
    const entrees = entreesProposition(app, ctx.technologies, ctx.aujourdhui, regles)
    return ok(await avecNoms(deps, {
      application: { id: app.id, titre: app.titre, criticite: app.criticite },
      criteres: app.criteres,
      apercu: apercuAxe(app, 'sante', ctx, regles),
      choix: choixLus(app).sante,
      finDeSupport: fin === null || entrees.finDeSupport === null ? null : { niveau: entrees.finDeSupport, le: fin.le, ref: fin.ref, objet: libelleVersion(fin.ref, ctx.technologies) },
      technologies,
      conformite: {
        note: cascade.note, etat: cascade.etat, calculee: cascade.calculee,
        globale: c.globale === null ? null : { note: c.globale.note, motif: c.globale.motif, par: c.globale.par, le: c.globale.le },
        familles,
        bareme: { ...BAREME_CONFORMITE },
        niveauxDesNotes: [1, 2, 3, 4, 5].map(niveauDepuisNote),
        comptes: comptesDe(c.verdicts, regles.filter((r) => r.statut === 'active').length),
      },
      graphe: {
        graphe: c.graphe,
        valide: c.graphe.valideLe !== null,
        contradictionsOuvertes: contradictionsOuvertes(c.graphe),
        echangesEnQuestion: enQuestion,
        schemas: { c1, c2 },
        propres,
        traits: { c1: traitsLiens(c1, { graphe: c.graphe }, enQuestion), c2: traitsLiens(c2, { graphe: c.graphe }, enQuestion) },
      },
      propositionsVerdicts: propositionsEnAttente(c.propositionsVerdicts),
      avis: app.avisTechnique,
      avisPropose: avisProposeDe(app.propositionsNotation?.avis?.technique ?? null, app.avisTechnique),
      revue: revueDe(app, 'sante', ctx, signaux, fin, n.revue.motifs.filter((m) => m.motif === 'livraison' || m.motif === 'referentiel_techno')),
      gestes: {
        noter: geste(u, 'noterAdequationTechnique'),
        marquerRevue: geste(u, 'marquerAdequationRevue'),
        graphe: geste(u, 'modifierGrapheApplication', 'trancherContradictionApplication', 'validerGrapheApplication'),
        validerGraphe: gesteValider(geste(u, 'validerGrapheApplication'), c.graphe),
        schema: geste(u, 'enregistrerSchemaApplication'),
        exporter: geste(u, 'exporterSchemaApplication'),
        ouvrirNc: !extensionsActives(deps).includes('architecture') ? { permis: false, raison: 'extension_inactive' }
          : ncAOuvrir === 0 ? { permis: false, raison: 'aucune_nc' } : geste(u, 'ouvrirNcDepuisVerdict'),
        propositions: geste(u, 'retenirVerdictsProposesApplication', 'ecarterVerdictProposeApplication'),
        ncAOuvrir,
      },
    }))
}
export const lireAdequationTechnique = (deps: Deps) => (entree: { id: string }): Promise<Result<AdequationTechnique, ErreurCommande>> => construireTechnique(deps, 'lireAdequationTechnique', entree.id)
/** Aperçu de l'onglet technique avec la saisie du brouillon (verdicts, niveaux, note globale) : la cascade est celle du serveur, rien n'est écrit. */
export const apercuAdequationTechnique = (deps: Deps) => (entree: { id: string } & SaisieTechnique): Promise<Result<AdequationTechnique, ErreurCommande>> => {
  const { id, ...saisie } = entree
  return construireTechnique(deps, 'apercuAdequationTechnique', id, saisie)
}



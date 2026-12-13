import {
  AppId, AvisFamilleArchitecture, CibleAvis, CRITERES_SAISIS, CriteresNotation, ecartTime, err, finDeSupportApplication,
  NombreUtilisateurs, noteArchitecture, noteProposee, NoteSurCinq, ok, optionsRetenue, prioriteRefonte, resoudreChoix, timePropose,
  versionsUtilisees, niveauVersion, finRetenue, finAtteinteSansDate,
  type Application, type AxeNotation, type Evaluation, type NiveauFinDeSupport, type Regle, type Result, type SeuilsNotation, type Technologie,
} from '@cadre/domaine'
import { liensGerablesPour } from '../commandes/gerer-lien.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, tousVisibles, type DepsRequete } from './commun.ts'
import { noteArchitectureDe } from './lire-note-architecture.ts'
import { geste } from './notation-parc.ts'
import { gesteAssistant, propositionsEcran } from './propositions-notation.ts'
import { choixLus, entreesProposition, etatSeuils, evaluationRetenueDe, notationDe, technologiesDe, type DepsSeuilsNotation } from './notation.ts'
import type { ApercuNotation, OngletNotation, SyntheseNotation } from './notation-ecrans-sorties.ts'
import { libelleVersion, signauxEcran } from './notation-signaux.ts'

// Onglet Notation de la fiche application, aperçu sans écriture et synthèse (UX-E10-F08, LLD docs/lld/UX-E10-F09.md N9-6, N9-7, N9-12).

type Deps = DepsRequete & DepsSeuilsNotation & { assistant?: { readonly actif: boolean } | undefined }
/** `regles` : la cascade de la conformité portée par l'application en a besoin (UX-E19), sinon le critère « architecture » retombe sur l'ancien calcul. */
export type Contexte = { technologies: readonly Technologie[]; evaluations: readonly Evaluation[]; regles: readonly Regle[]; seuils: SeuilsNotation; aujourdhui: string }
const refus = (chemin: string): Result<never, ErreurCommande> => err({ code: 'validation', chemin, detail: 'valeur_invalide' })

export const lireApplication = async (deps: Deps, id: string): Promise<Result<Application, ErreurCommande>> => {
  const lu = AppId.safeParse(id)
  if (!lu.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
  const app = await deps.index.lire(lu.data)
  return app?.type === 'application' ? ok(app) : err({ code: 'objet_introuvable', id })
}

export const contexte = async (deps: Deps, app: Application): Promise<Contexte> => {
  const [technologies, evaluations, regles, etat] = await Promise.all([technologiesDe(app, (i) => deps.index.lire(i)), tous(deps.index, 'evaluation'), tous(deps.index, 'regle'), etatSeuils(deps)])
  return { technologies, evaluations, regles, seuils: etat.seuils, aujourdhui: deps.horloge.aujourdhui() }
}

/** Aperçu d'une application (éventuellement modifiée sans écriture) et des choix de retenue : rien n'est calculé par le front (RG-ONO-04, 05). */
const calculerApercu = (app: Application, ctx: Contexte, choix: Record<AxeNotation, string | null>): ApercuNotation => {
  const evaluation = evaluationRetenueDe(app, ctx.evaluations)
  const entrees = entreesProposition(app, ctx.technologies, ctx.aujourdhui, evaluation, ctx.regles)
  const axe = (nom: AxeNotation): ApercuNotation['sante'] => {
    const proposition = noteProposee(nom, entrees)
    const resolu = resoudreChoix(choix[nom], proposition.note)
    return { proposition, options: optionsRetenue(proposition.note), choix: resolu, motifDemande: resolu?.mode === 'forcee' }
  }
  const sante = axe('sante')
  const adequation = axe('adequation')
  const propose = timePropose(adequation.choix?.note ?? null, sante.choix?.note ?? null)
  const fin = finDeSupportApplication(app, ctx.technologies)
  const architecture = noteArchitecture(app.architecture, evaluation)
  return {
    sante,
    adequation,
    architecture: { note: architecture.note, niveau: architecture.niveau },
    finDeSupport: fin === null || entrees.finDeSupport === null ? null : { niveau: entrees.finDeSupport, le: fin.le, ref: fin.ref, objet: libelleVersion(fin.ref, ctx.technologies) },
    time: { propose, decide: app.time, ecart: ecartTime(app.time, propose) },
    prioriteRefonte: prioriteRefonte(adequation.choix?.note ?? null, app.criticite, ctx.seuils),
  }
}

const PIRE: Record<NiveauFinDeSupport, number> = { supportee: 0, moins_de_2_ans: 1, hors_support: 2 }

/** Technologies utilisées, une puce chacune, avec la fin et le niveau de chaque version citée (RG-ONO-03). */
export const technologiesUtilisees = (app: Application, ctx: Contexte): OngletNotation['technologies'] => {
  const parTech = new Map<string, OngletNotation['technologies'][number]>()
  for (const { technologie, version } of versionsUtilisees(app, ctx.technologies)) {
    const niveau = niveauVersion(version, ctx.aujourdhui)
    const t = parTech.get(technologie.id) ?? { technologie: technologie.id, titre: technologie.titre, versions: [], niveau: null }
    t.versions.push({ cycle: version.cycle, fin: finRetenue(version), atteinte: finAtteinteSansDate(version), niveau })
    if (niveau !== null && (t.niveau === null || PIRE[niveau] > PIRE[t.niveau])) t.niveau = niveau
    parTech.set(technologie.id, t)
  }
  return [...parTech.values()]
}

/** Onglet Notation (UX-E10-F08) : notation lue, aperçu de l'état lu, technologies, note d'architecture, gestes selon le rôle. Tout rôle reconnu. */
export const lireOngletNotation =
  (deps: Deps) =>
  async (entree: { id: string }): Promise<Result<OngletNotation, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireOngletNotation', entree.id)
    if (!acces.ok) return acces
    const lu = await lireApplication(deps, entree.id)
    if (!lu.ok) return lu
    const app = lu.valeur
    const u = acces.valeur
    const [ctx, initiatives, regles, catalogue] = await Promise.all([contexte(deps, app), tous(deps.index, 'initiative'), tous(deps.index, 'regle'), tous(deps.index, 'technologie', 'active')])
    const choix = choixLus(app)
    const techno = liensGerablesPour(app, u).some((l) => l.lien === 'utilise')
    const notation = notationDe(app, initiatives, ctx.aujourdhui, ctx.seuils, ctx.technologies, ctx.evaluations, ctx.regles)
    const liees = new Set(ctx.technologies.map((t) => t.id as string))
    return ok({
      application: { id: app.id, titre: app.titre, criticite: app.criticite },
      notation,
      apercu: calculerApercu(app, ctx, choix),
      choix,
      technologies: technologiesUtilisees(app, ctx),
      ajoutables: catalogue.filter((t) => !liees.has(t.id)).map((t) => ({ technologie: t.id, titre: t.titre, versions: t.versions.map((v) => v.cycle) }))
        .toSorted((a, b) => a.titre.localeCompare(b.titre, 'fr')),
      signaux: signauxEcran(notation, ctx.technologies, ctx.aujourdhui),
      architecture: noteArchitectureDe(app, ctx.evaluations, regles),
      propositions: propositionsEcran(app, ctx),
      gestes: {
        noter: geste(u, 'noterApplication'),
        revue: geste(u, 'marquerNotationRevue'),
        architecture: geste(u, 'noterArchitecture', 'evaluerFamilles'),
        technologies: techno ? { permis: true, raison: null } : { permis: false, raison: 'role' },
        assistant: gesteAssistant(u, deps.assistant, 'demanderPropositionsNotation'),
        propositions: geste(u, 'retenirPropositionsNotation', 'ecarterPropositionNotation'),
      },
    })
  }

export type EntreeApercuNotation = {
  id: string
  /** Critère non fourni : valeur enregistrée ; `''` : effacé. */
  dette?: string | undefined
  stabilite?: string | undefined
  completude?: string | undefined
  satisfaction?: string | undefined
  contournements?: string | undefined
  utilisateurs?: string | undefined
  /** Note de l'architecte (niveau 1), `''` l'efface. */
  architecte?: string | undefined
  /** Avis par famille ou principe : `integration:conforme,securite:` (avis vide : retiré). */
  familles?: string | undefined
  /** Choix de retenue : `proposee`, `1` à `5`, `''` (rien). Non fourni : celui de l'état lu. */
  sante?: string | undefined
  adequation?: string | undefined
}

type ArchitectureApp = Application['architecture']

/** Critères saisis : une valeur vide efface le critère, une valeur identique à l'enregistrée la laisse telle quelle. */
const appliquerCriteres = (app: Application, e: EntreeApercuNotation, par: string, le: string): Result<CriteresNotation, ErreurCommande> => {
  const criteres: Record<string, unknown> = { ...app.criteres }
  for (const c of CRITERES_SAISIS) {
    const v = e[c]
    if (v === undefined) continue
    criteres[c] = v === '' ? null : app.criteres[c]?.valeur === v ? app.criteres[c] : { valeur: v, provenance: 'saisi', par, le }
  }
  const lus = CriteresNotation.safeParse(criteres)
  return lus.success ? ok(lus.data) : refus(lus.error.issues[0]?.path[0]?.toString() ?? 'criteres')
}

const appliquerUtilisateurs = (app: Application, e: EntreeApercuNotation, par: string, le: string): Result<Application['nombreUtilisateurs'], ErreurCommande> => {
  if (e.utilisateurs === undefined) return ok(app.nombreUtilisateurs)
  const n = e.utilisateurs === '' ? null : NombreUtilisateurs.safeParse({ valeur: Number(e.utilisateurs), provenance: 'saisi', par, le })
  if (n !== null && !n.success) return refus('utilisateurs')
  if (n === null) return ok(null)
  return ok(n.data.valeur === app.nombreUtilisateurs?.valeur ? app.nombreUtilisateurs : n.data)
}

const appliquerNoteArchitecte = (architecture: ArchitectureApp, e: EntreeApercuNotation, par: string, le: string): Result<ArchitectureApp, ErreurCommande> => {
  if (e.architecte === undefined) return ok(architecture)
  const note = e.architecte === '' ? null : NoteSurCinq.safeParse(Number(e.architecte))
  if (note !== null && !note.success) return refus('architecte')
  const actuelle = architecture.noteArchitecte
  return ok({ ...architecture, noteArchitecte: note === null ? null : { note: note.data, commentaire: actuelle?.commentaire ?? null, provenance: 'saisi', par, le } })
}

/** Avis par famille ou principe (`integration:conforme,securite:`) ; un avis vide retire l'avis de la cible. */
const appliquerAvisFamilles = (architecture: ArchitectureApp, e: EntreeApercuNotation, par: string, le: string): Result<ArchitectureApp, ErreurCommande> => {
  if (e.familles === undefined || e.familles === '') return ok(architecture)
  const avis = new Map(architecture.avisFamilles.map((a) => [a.cible as string, a]))
  for (const paire of e.familles.split(',')) {
    const [cibleBrute, avisBrut = ''] = paire.split(':')
    const cible = CibleAvis.safeParse(cibleBrute)
    if (!cible.success) return refus('familles')
    if (avisBrut === '') {
      avis.delete(cible.data)
      continue
    }
    const valeur = AvisFamilleArchitecture.safeParse(avisBrut)
    if (!valeur.success) return refus('familles')
    if (avis.get(cible.data)?.avis !== valeur.data) avis.set(cible.data, { cible: cible.data, avis: valeur.data, par, le })
  }
  return ok({ ...architecture, avisFamilles: [...avis.values()] })
}

/** Application modifiée en mémoire selon la saisie de l'aperçu (jamais écrite). */
const appliquerSaisie = (app: Application, e: EntreeApercuNotation, par: string, le: string): Result<Application, ErreurCommande> => {
  const criteres = appliquerCriteres(app, e, par, le)
  if (!criteres.ok) return criteres
  const nombreUtilisateurs = appliquerUtilisateurs(app, e, par, le)
  if (!nombreUtilisateurs.ok) return nombreUtilisateurs
  const note = appliquerNoteArchitecte(app.architecture, e, par, le)
  if (!note.ok) return note
  const architecture = appliquerAvisFamilles(note.valeur, e, par, le)
  if (!architecture.ok) return architecture
  return ok({ ...app, criteres: criteres.valeur, nombreUtilisateurs: nombreUtilisateurs.valeur, architecture: architecture.valeur })
}

/** Aperçu sans écriture (RG-ONO-04, 05 ; N9-7) : notes proposées et leur explication, options et choix résolus, TIME, priorité. Tout rôle reconnu. */
export const apercuNotation =
  (deps: Deps) =>
  async (entree: EntreeApercuNotation): Promise<Result<ApercuNotation, ErreurCommande>> => {
    const acces = autoriser(deps, 'apercuNotation', entree.id)
    if (!acces.ok) return acces
    const lu = await lireApplication(deps, entree.id)
    if (!lu.ok) return lu
    const modifiee = appliquerSaisie(lu.valeur, entree, acces.valeur.id, deps.horloge.aujourdhui())
    if (!modifiee.ok) return modifiee
    for (const axe of ['sante', 'adequation'] as const) {
      const v = entree[axe]
      if (v !== undefined && v !== '' && v !== 'proposee' && !NoteSurCinq.safeParse(Number(v)).success) return refus(axe)
    }
    const lus = choixLus(lu.valeur)
    const choix = { sante: entree.sante ?? lus.sante, adequation: entree.adequation ?? lus.adequation }
    return ok(calculerApercu(modifiee.valeur, await contexte(deps, lu.valeur), choix))
  }

/**
 * Synthèse de la notation sur la fiche (RG-ONO-08, N9-12) : notation lue, décision qui a posé le TIME, propositions de l'assistant en
 * attente avec leur effet (RG-IAN-07). Tout rôle reconnu.
 */
export const lireSyntheseNotation =
  (deps: Deps) =>
  async (entree: { id: string }): Promise<Result<SyntheseNotation, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSyntheseNotation', entree.id)
    if (!acces.ok) return acces
    const lu = await lireApplication(deps, entree.id)
    if (!lu.ok) return lu
    const app = lu.valeur
    const [ctx, initiatives, decisions] = await Promise.all([contexte(deps, app), tous(deps.index, 'initiative'), tousVisibles(deps, 'decision', 'acceptee')])
    const decisionTime = decisions
      .filter((d) => d.liens.some((l) => l.type === 'modifie' && l.cible === app.id && l.champ === 'time'))
      .map((d) => ({ id: d.id, le: d.dateDecision ?? d.modifieLe }))
      .toSorted((a, b) => (a.le === b.le ? b.id.localeCompare(a.id) : a.le < b.le ? 1 : -1))[0] ?? null
    const notation = notationDe(app, initiatives, ctx.aujourdhui, ctx.seuils, ctx.technologies, ctx.evaluations, ctx.regles)
    return ok({
      notation,
      decisionTime,
      signaux: signauxEcran(notation, ctx.technologies, ctx.aujourdhui),
      assistant: (propositionsEcran(app, ctx)?.liste ?? []).filter((p) => p.etat === 'propose'),
      noter: geste(acces.valeur, 'renseignerCriteres', 'retenirNotes'),
    })
  }

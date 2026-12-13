import {
  AppId, choixCourant, conformiteRenseignee, critereFinDeSupport, derniereEvaluationValidee, ecartTime, err, etatRevue, finDeSupportApplication, marquesNotation, modeEffectif, noteArchitecture, noteGlobaleEffective, noteProposee, ok,
  prioriteRefonte, SEUILS_NOTATION_PAR_DEFAUT, signauxLivraison, signauxReferentielTechno, signauxRevueArchitecture, timePropose,
  type Application, type AxeNotation, type Evaluation, type EntreesProposition, type EtatSeuilsNotation, type NotationApplication, type Objet, type ObjetId, type Regle, type Result, type SeuilsNotation, type Technologie,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { ParametrageNotationPort } from '../ports/parametrage-notation.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

/** Valeur du sélecteur de chaque axe dans l'état lu (`proposee`, `1` à `5`, `null`) ; une note sans retenue est manuelle (implicite). */
export const choixLus = (app: Application): Record<AxeNotation, string | null> => ({
  sante: choixCourant(app.santeTechnique, app.retenueSante?.mode ?? (app.santeTechnique === null ? null : 'manuelle')),
  adequation: choixCourant(app.adequationFonctionnelle, app.retenueAdequation?.mode ?? (app.adequationFonctionnelle === null ? null : 'manuelle')),
})

/** Dépendance facultative des use cases de notation : absente, les seuils valent leurs défauts et ne se modifient pas. */
export type DepsSeuilsNotation = { seuilsNotation?: ParametrageNotationPort | undefined }

/** État des seuils : ceux du paramétrage, ou les défauts du domaine. */
export const etatSeuils = async (deps: DepsSeuilsNotation): Promise<EtatSeuilsNotation> =>
  (await deps.seuilsNotation?.lire()) ?? { seuils: SEUILS_NOTATION_PAR_DEFAUT, source: 'defaut', erreur: null, modifications: [] }

/**
 * Entrées du calcul de la note proposée (F01, LLD N1-5) : un seul point d'accroche. La fin de support se calcule depuis les technologies
 * utilisées (F04, RG-TEC-07, 08) ; la note d'architecture (F06, RG-NAR-07) est celle du niveau le plus fin, avec la dernière évaluation
 * validée fournie par l'appelant (`evaluationRetenueDe`).
 */
export const entreesProposition = (
  app: Application, technologies: readonly Technologie[], aujourdhui: string, evaluation: Evaluation | null = null, regles: readonly Pick<Regle, 'id' | 'famille'>[] = [],
): EntreesProposition => ({
  criteres: app.criteres,
  finDeSupport: critereFinDeSupport(finDeSupportApplication(app, technologies), aujourdhui),
  noteArchitecture: noteArchitectureDeLApplication(app, evaluation, regles),
})

/**
 * Note du critère « architecture » (UX-E19) : la cascade de la conformité portée par l'application quand elle est renseignée et que les
 * règles sont fournies ; sinon l'ancien calcul à trois niveaux (retiré avec `architecture` à l'étape 5).
 */
export const noteArchitectureDeLApplication = (app: Application, evaluation: Evaluation | null, regles: readonly Pick<Regle, 'id' | 'famille'>[]): number | null =>
  regles.length > 0 && conformiteRenseignee(app.conformite) ? noteGlobaleEffective(app.conformite, regles) : noteArchitecture(app.architecture, evaluation).note

/** Dernière évaluation validée de l'application (UX-E10-F06, LLD N6-4), parmi les objets lus. */
export const evaluationRetenueDe = (app: Pick<Application, 'id'>, objets: readonly Objet[]): Evaluation | null =>
  derniereEvaluationValidee(objets.filter((o): o is Evaluation => o.type === 'evaluation'), app.id)

/** Technologies citées par les liens `utilise` d'une application, lues par `lire` (l'index pour une requête, le dépôt pour une commande). */
export const technologiesDe = async (app: Pick<Application, 'liens'>, lire: (id: ObjetId) => Promise<Objet | undefined>): Promise<Technologie[]> => {
  const ids = [...new Set(app.liens.flatMap((l) => (l.type === 'utilise' ? [l.cible] : [])))]
  const lues = await Promise.all(ids.map((id) => lire(id)))
  return lues.filter((o): o is Technologie => o?.type === 'technologie')
}

const axe = (app: Application, nom: AxeNotation, entrees: EntreesProposition): NotationApplication['sante'] => {
  const proposition = noteProposee(nom, entrees)
  const retenue = nom === 'sante' ? app.santeTechnique : app.adequationFonctionnelle
  const detail = nom === 'sante' ? app.retenueSante : app.retenueAdequation
  const { mode, implicite } = modeEffectif(retenue, detail)
  const nouvelle = mode === 'proposee' && proposition.note !== null && proposition.note !== retenue ? proposition.note : null
  return {
    proposition, retenue, mode, implicite,
    motif: detail?.motif ?? null, proposeeAuGeste: detail?.proposee ?? null, provenance: detail?.provenance ?? null, par: detail?.par ?? null, le: detail?.le ?? null,
    nouvelleProposition: nouvelle,
  }
}

/** Notation complète d'une application (pure, sur ce qui a été lu) : le front ne calcule rien. */
export const notationDe = (
  app: Application, initiatives: Parameters<typeof signauxLivraison>[1], aujourdhui: string, seuils: SeuilsNotation, technologies: readonly Technologie[] = [],
  evaluations: readonly Evaluation[] = [],
  regles: readonly Pick<Regle, 'id' | 'famille'>[] = [],
): NotationApplication => {
  const entrees = entreesProposition(app, technologies, aujourdhui, evaluationRetenueDe(app, evaluations), regles)
  const fin = finDeSupportApplication(app, technologies)
  const sante = axe(app, 'sante', entrees)
  const adequation = axe(app, 'adequation', entrees)
  const propose = timePropose(app.adequationFonctionnelle, app.santeTechnique)
  return {
    application: app.id,
    criteres: app.criteres,
    nombreUtilisateurs: app.nombreUtilisateurs,
    sante,
    adequation,
    time: { propose, decide: app.time, justification: app.timeJustification, ecart: ecartTime(app.time, propose) },
    marques: marquesNotation(sante, adequation),
    prioriteRefonte: prioriteRefonte(app.adequationFonctionnelle, app.criticite, seuils),
    finDeSupport: fin === null || entrees.finDeSupport === null ? null : { ...fin, niveau: entrees.finDeSupport },
    revue: etatRevue({
      app,
      evenements: [...signauxLivraison(app.id, initiatives), ...signauxReferentielTechno(app, technologies), ...signauxRevueArchitecture(app.id, evaluations)],
      finDeSupport: fin === null ? null : { le: fin.le, connueLe: fin.connueLe, ref: fin.ref },
      aujourdhui,
      seuils,
    }),
    seuils,
  }
}

/** Notation d'une application (UX-E10-F01 à F03) : critères, proposées, retenues, TIME, priorité, état de revue. Tout rôle reconnu. */
export const lireNotationApplication =
  (deps: DepsRequete & DepsSeuilsNotation) =>
  async (entree: { id: string }): Promise<Result<NotationApplication, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireNotationApplication', entree.id)
    if (!acces.ok) return acces
    const id = AppId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const app = await deps.index.lire(id.data)
    if (app?.type !== 'application') return err({ code: 'objet_introuvable', id: entree.id })
    const [etat, initiatives, technologies, evaluations, regles] = await Promise.all([
      etatSeuils(deps), tous(deps.index, 'initiative'), technologiesDe(app, (i) => deps.index.lire(i)), tous(deps.index, 'evaluation'), tous(deps.index, 'regle'),
    ])
    return ok(notationDe(app, initiatives, deps.horloge.aujourdhui(), etat.seuils, technologies, evaluations, regles))
  }

/** Seuils de la notation et leur trace (tout rôle reconnu : ce sont des règles de calcul, pas des données personnelles sensibles). */
export const lireSeuilsNotation =
  (deps: DepsRequete & DepsSeuilsNotation) =>
  async (): Promise<Result<EtatSeuilsNotation, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSeuilsNotation')
    return acces.ok ? ok(await etatSeuils(deps)) : acces
  }

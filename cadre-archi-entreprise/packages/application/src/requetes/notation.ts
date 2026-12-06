import {
  AppId, ecartTime, err, etatRevue, marquesNotation, modeEffectif, noteProposee, ok, prioriteRefonte, SEUILS_NOTATION_PAR_DEFAUT, signauxLivraison, timePropose,
  type Application, type AxeNotation, type EntreesProposition, type EtatSeuilsNotation, type NotationApplication, type Result, type SeuilsNotation,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { ParametrageNotationPort } from '../ports/parametrage-notation.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

/** Dépendance facultative des use cases de notation : absente, les seuils valent leurs défauts et ne se modifient pas. */
export type DepsSeuilsNotation = { seuilsNotation?: ParametrageNotationPort | undefined }

/** État des seuils : ceux du paramétrage, ou les défauts du domaine. */
export const etatSeuils = async (deps: DepsSeuilsNotation): Promise<EtatSeuilsNotation> =>
  (await deps.seuilsNotation?.lire()) ?? { seuils: SEUILS_NOTATION_PAR_DEFAUT, source: 'defaut', erreur: null, modifications: [] }

/**
 * Entrées du calcul de la note proposée (F01, LLD N1-5) : un seul point d'accroche. La fin de support (F04) et la note d'architecture
 * (F06) n'existent pas encore : critères vides, ignorés.
 */
export const entreesProposition = (app: Application): EntreesProposition => ({ criteres: app.criteres, finDeSupport: null, noteArchitecture: null })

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
export const notationDe = (app: Application, initiatives: Parameters<typeof signauxLivraison>[1], aujourdhui: string, seuils: SeuilsNotation): NotationApplication => {
  const entrees = entreesProposition(app)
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
    prioriteRefonte: prioriteRefonte(app.adequationFonctionnelle, app.nombreUtilisateurs?.valeur ?? null, seuils),
    revue: etatRevue({ app, evenements: signauxLivraison(app.id, initiatives), finDeSupport: null, aujourdhui, seuils }),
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
    const [etat, initiatives] = await Promise.all([etatSeuils(deps), tous(deps.index, 'initiative')])
    return ok(notationDe(app, initiatives, deps.horloge.aujourdhui(), etat.seuils))
  }

/** Seuils de la notation et leur trace (tout rôle reconnu : ce sont des règles de calcul, pas des données personnelles sensibles). */
export const lireSeuilsNotation =
  (deps: DepsRequete & DepsSeuilsNotation) =>
  async (): Promise<Result<EtatSeuilsNotation, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSeuilsNotation')
    return acces.ok ? ok(await etatSeuils(deps)) : acces
  }

import type { GrapheApplication} from '@cadre/domaine';
import {
  err, ok, PropositionsVerdicts, RegId, VerdictApplication, type Application, type NiveauConformite, type Regle, type Result, type VerdictPropose,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande } from './appel-assistant.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type ErreurCommande } from './commun.ts'
import { sourcesApplication, verifierCitation, type SourcesLues } from './sources-notation.ts'
import { blocRegles, CONSIGNE, MAX_REGLES_DEMANDE, sortieEvaluerReglesPour, type DepsVerdictsProposes } from './verdicts-proposes.ts'

// Verdicts proposés par l'assistant sur l'application (UX-E19-F04, LLD docs/lld/UX-E19.md § 3.1) : mêmes règles que UX-E10-F13, avec
// trois changements : le graphe est celui de l'application, « à confirmer » ne devient jamais un verdict (la règle reste non notée), et
// retenir un verdict n'exige pas l'avis général (il est demandé à l'enregistrement suivant de l'onglet).

export type SortieProposerVerdictsApplication = { degrade: boolean; propositions: number; sansPreuve: number }

const blocGraphe = (g: GrapheApplication): string => [
  'Éléments :', ...g.elements.map((x) => `  ${x.cle} : ${x.nom} (${x.type})`),
  'Échanges :', ...g.echanges.map((x) => `  ${x.cle} : ${x.de} → ${x.vers} (${x.mode})${x.libelle === null ? '' : ` ${x.libelle}`}`),
].join('\n')

/** Règles actives sans verdict, par ID, 60 au plus. */
const reglesAEvaluer = async (deps: DepsVerdictsProposes, app: Application): Promise<Regle[]> => {
  const jugees = new Set(app.conformite.verdicts.map((v) => v.regle as string))
  const regles = (await deps.depot.lister('regle')) as Regle[]
  return regles.filter((r) => r.statut === 'active' && !jugees.has(r.id)).toSorted((a, b) => a.id.localeCompare(b.id)).slice(0, MAX_REGLES_DEMANDE)
}

/** Niveau d'un écart proposé : mineur → moyennement conforme, moyen et majeur → non conforme. */
export const niveauDepuisProposition = (p: Pick<VerdictPropose, 'statut' | 'gravite'>): Exclude<NiveauConformite, 'non_applicable'> | null => {
  if (p.statut === 'conforme') return 'conforme'
  if (p.statut === 'ecart') return p.gravite === 'mineure' ? 'moyennement_conforme' : 'non_conforme'
  return null
}

/**
 * Demande des verdicts à l'assistant sur l'application. Règle hors liste, en double ou appui absent du graphe : sortie rejetée entière.
 * Preuve invérifiable : le verdict devient `a_confirmer` sans preuve. Le bloc remplace la demande précédente. Graphe validé exigé.
 */
export const proposerVerdictsApplication =
  (deps: DepsVerdictsProposes) =>
  async (entree: { id: string }): Promise<Result<SortieProposerVerdictsApplication, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerVerdictsApplication', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!actif(deps)) return ok({ degrade: true, propositions: 0, sansPreuve: 0 })
    const lu = await charger(deps.depot, entree.id, 'application')
    if (!lu.ok) return lu
    const app = lu.valeur as Application
    const g = app.conformite.graphe
    if (g.valideLe === null) return err(validation('graphe', 'graphe_non_valide'))
    const regles = await reglesAEvaluer(deps, app)
    if (regles.length === 0) return err(validation('regles', 'aucune_regle'))
    const le = deps.horloge.aujourdhui()
    const lues: SourcesLues = await sourcesApplication(deps, app, le)
    const schema = sortieEvaluerReglesPour(new Set(regles.map((x) => x.id as string)), new Set([...g.elements, ...g.echanges].map((x) => x.cle as string)))
    const r = await appeler(deps, par, {
      usage: 'evaluer_regles', objet: app.id,
      donnees: [{ nom: 'consigne', contenu: CONSIGNE }, { nom: 'graphe', contenu: blocGraphe(g) }, { nom: 'regles', contenu: blocRegles(regles) }, ...lues.donnees],
    }, schema)
    if (!r.ok) return err(enErreurCommande(r.erreur))
    let sansPreuve = 0
    const propositions = r.valeur.sortie.verdicts.map((v) => {
      if (v.preuve === null) return v
      const preuve = verifierCitation({ ...v.preuve, locuteur: null }, lues)
      if (preuve !== null) return { ...v, preuve: { source: preuve.source, repere: preuve.repere, extrait: preuve.extrait } }
      sansPreuve += 1
      return { ...v, statut: 'a_confirmer' as const, gravite: null, preuve: null }
    })
    const trace = { demandeeLe: le, demandeePar: par, modele: r.valeur.reponse.modele.slice(0, 200), versionPrompt: r.valeur.reponse.versionPrompt.slice(0, 40) }
    const bloc = PropositionsVerdicts.safeParse({ ...trace, sources: lues.sources, propositions })
    if (!bloc.success) return err(validation('sortie', 'sortie_assistant_invalide'))
    const ecrit = await enEcriture(async () => {
      const actuel = await charger(deps.depot, app.id, 'application')
      if (!actuel.ok) return actuel
      const a = actuel.valeur as Application
      return enregistrer(deps, { ...a, conformite: { ...a.conformite, propositionsVerdicts: bloc.data } }, par, noteAction('proposerVerdictsApplication'))
    })
    if (!ecrit.ok) return ecrit
    return ok({ degrade: false, propositions: bloc.data.propositions.length, sansPreuve })
  }

export type SortieRetenirVerdictsApplication = { application: Application; retenues: string[]; ignorees: string[] }

/** Applique `modifier` au bloc sous le verrou et écrit l'application ; `null` rend l'erreur donnée. */
const modifierBloc = async (
  deps: DepsVerdictsProposes, action: 'retenirVerdictsProposesApplication' | 'ecarterVerdictProposeApplication', id: string,
  transformer: (app: Application, bloc: PropositionsVerdicts, par: string, le: string) => Promise<Result<Partial<Application['conformite']>, ErreurCommande>> | Result<Partial<Application['conformite']>, ErreurCommande>,
): Promise<Result<Application, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const par = acces.valeur.id
  return enEcriture(async () => {
    const lu = await charger(deps.depot, id, 'application')
    if (!lu.ok) return lu
    const app = lu.valeur as Application
    const bloc = app.conformite.propositionsVerdicts
    if (bloc === null) return err(validation('regles', 'aucune_proposition'))
    const delta = await transformer(app, bloc, par, deps.horloge.aujourdhui())
    if (!delta.ok) return delta
    const ecrit = await enregistrer(deps, { ...app, conformite: { ...app.conformite, ...delta.valeur } }, par, noteAction(action))
    return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
  })
}

/**
 * Retient des verdicts proposés : sans `regles`, tous ceux en attente qui ont un niveau (les « à confirmer » restent en attente, règle non
 * notée). Une règle qui a reçu un verdict entre-temps, ou qui n'est plus active, est sautée (`ignorees`). Ne touche pas aux dates de revue.
 */
export const retenirVerdictsProposesApplication =
  (deps: DepsVerdictsProposes) =>
  async (entree: { id: string; regles?: string[] | undefined }): Promise<Result<SortieRetenirVerdictsApplication, ErreurCommande>> => {
    if (entree.regles !== undefined && (entree.regles.length === 0 || entree.regles.some((x) => !RegId.safeParse(x).success))) return err(validation('regles', 'valeur_invalide'))
    const retenues: string[] = []
    const ignorees: string[] = []
    const ecrit = await modifierBloc(deps, 'retenirVerdictsProposesApplication', entree.id, async (app, bloc, par, le) => {
      const choisis = bloc.propositions.filter((p) => p.etat === 'propose' && niveauDepuisProposition(p) !== null && (entree.regles === undefined || entree.regles.includes(p.regle)))
      if (choisis.length === 0) return err(validation('regles', 'aucune_proposition'))
      const verdicts = [...app.conformite.verdicts]
      // L'appui cité par l'assistant doit encore exister : le graphe a pu changer depuis la proposition (il repasse alors en brouillon).
      const cles = new Set<string>([...app.conformite.graphe.elements, ...app.conformite.graphe.echanges].map((x) => x.cle))
      for (const p of choisis) {
        const niveau = niveauDepuisProposition(p)
        if (niveau === null || verdicts.some((v) => v.regle === p.regle)) { ignorees.push(p.regle); continue }
        const regle = await deps.depot.lire(p.regle)
        if (!regle.ok || regle.valeur.type !== 'regle' || regle.valeur.statut !== 'active') { ignorees.push(p.regle); continue }
        const v = VerdictApplication.safeParse({ regle: p.regle, niveau, raison: null, explication: p.explication, preuve: p.preuve, appui: p.appui !== null && cles.has(p.appui) ? p.appui : null, nc: null, provenance: 'assistant', par, le })
        if (!v.success) return err(validation(`regles.${p.regle}`, 'verdict_incoherent'))
        verdicts.push(v.data)
        retenues.push(p.regle)
      }
      const propositions = bloc.propositions.map((p): VerdictPropose => (retenues.includes(p.regle) ? { ...p, etat: 'retenue' } : p))
      return ok({ verdicts, propositionsVerdicts: { ...bloc, propositions } })
    })
    return ecrit.ok ? ok({ application: ecrit.valeur, retenues, ignorees }) : ecrit
  }

/** Rejette un verdict proposé : il passe `ecartee`. */
export const ecarterVerdictProposeApplication =
  (deps: DepsVerdictsProposes) =>
  async (entree: { id: string; regle: string }): Promise<Result<Application, ErreurCommande>> =>
    modifierBloc(deps, 'ecarterVerdictProposeApplication', entree.id, (_app, bloc) => {
      if (!bloc.propositions.some((p) => p.regle === entree.regle && p.etat === 'propose')) return err(validation('regle', 'aucune_proposition'))
      return ok({ propositionsVerdicts: { ...bloc, propositions: bloc.propositions.map((p) => (p.regle === entree.regle ? { ...p, etat: 'ecartee' as const } : p)) } })
    })

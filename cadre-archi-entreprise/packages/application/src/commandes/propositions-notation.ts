import { comparerCodes,
  AppId, axeDuCritere, CitationNotation, CritereProposable, err, noteProposee, ok, PropositionsNotation,
  propositionDejaEnPlace, retenirNote, valeurProposeeValide, avecPropositions, type Application, type NoteRetenue, type PropositionCritere, type Regle, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { entreesProposition, technologiesDe } from '../requetes/notation.ts'
import { actif, appeler, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type ErreurCommande } from './commun.ts'
import { sourcesApplication, verifierCitation, type DepsSources } from './sources-notation.ts'

// Propositions de l'assistant pour la notation (UX-E10-F12, LLD docs/lld/UX-E10-F12.md N12-1 à N12-11) : à la demande seulement ;
// tout ce que l'assistant rend est une proposition qu'un architecte retient ou rejette.

export type DepsPropositionsNotation = DepsAssistant & DepsSources

export const MAX_APPLICATIONS_DEMANDE = 20

/** Sortie attendue du modèle (`noter_application`) : rejetée entière si invalide ou si un critère revient deux fois. */
export const SortieNoterApplication = z.strictObject({
  propositions: z.array(z.strictObject({
    critere: CritereProposable,
    valeur: z.union([z.string().max(40), z.number()]),
    motif: z.string().trim().min(1).max(300),
    citations: z.array(CitationNotation).min(1).max(3),
  }).refine((p) => valeurProposeeValide(p.critere, p.valeur), { message: 'valeur_invalide', path: ['valeur'] }))
    .max(CritereProposable.options.length)
    .refine((l) => new Set(l.map((p) => p.critere)).size === l.length, { message: 'critere_en_double' }),
  /** Avis général proposé (UX-E32) : texte seulement, aucune citation ; la personne le relit et l'enregistre. */
  avis: z.strictObject({ fonctionnel: z.string().trim().min(1).max(2000).nullable().default(null), technique: z.string().trim().min(1).max(2000).nullable().default(null) }).nullable().default(null),
})

const CONSIGNE = [
  'Codes autorisés par critère :',
  '  dette : faible | moyenne | forte',
  '  stabilite : bonne | moyenne | mauvaise',
  '  completude : complete | partielle | insuffisante',
  '  satisfaction : bonne | moyenne | mauvaise',
  '  contournements : aucun | quelques_uns | nombreux',
  'Citer pour chaque proposition le nom exact du bloc source et un extrait recopié mot pour mot.',
].join('\n')

export type StatutDemandeNotation = 'propose' | 'indisponible' | 'sortie_invalide' | 'erreur'
export type ResultatDemandeNotation = { application: string; statut: StatutDemandeNotation; propositions: number; ecartees: number }
/** `propositions` : total des valeurs proposées sur le lot (rendu par le serveur, audit m6). */
export type SortieDemandePropositions = { degrade: boolean; resultats: ResultatDemandeNotation[]; propositions: number }

export type EntreeDemanderPropositions = { applications?: string[] | undefined; sansNote?: boolean | undefined }

/** Applications visées : la liste donnée (1 à 20, ID valides), ou celles du parc sans note retenue sur un axe (les 20 premières par ID). */
const cibles = async (deps: DepsPropositionsNotation, entree: EntreeDemanderPropositions): Promise<Result<string[], ErreurCommande>> => {
  if (entree.sansNote === true) {
    const apps = (await deps.depot.lister('application')) as Application[]
    return ok(apps.filter((a) => a.statut !== 'decommissionnee' && (a.santeTechnique === null || a.adequationFonctionnelle === null))
      .map((a) => a.id as string).toSorted(comparerCodes).slice(0, MAX_APPLICATIONS_DEMANDE))
  }
  const ids = entree.applications ?? []
  if (ids.length === 0) return err(validation('applications', 'requis'))
  if (ids.length > MAX_APPLICATIONS_DEMANDE) return err(validation('applications', 'trop_long'))
  if (ids.some((id) => !AppId.safeParse(id).success)) return err(validation('applications', 'id_invalide'))
  return ok([...new Set(ids)])
}

/** Demande et vérifie les propositions d'une application ; `arret` : le service est indisponible, les suivantes ne sont pas tentées. */
const proposerPourApplication = async (
  deps: DepsPropositionsNotation, par: string, id: string,
): Promise<{ resultat: ResultatDemandeNotation; arret: boolean }> => {
  const echec = (): { resultat: ResultatDemandeNotation; arret: boolean } => ({ resultat: { application: id, statut: 'erreur', propositions: 0, ecartees: 0 }, arret: false })
  const lu = await charger(deps.depot, id, 'application')
  if (!lu.ok) return echec()
  const le = deps.horloge.aujourdhui()
  const lues = await sourcesApplication(deps, lu.valeur, le)
  const r = await appeler(deps, par, { usage: 'noter_application', objet: id, donnees: [{ nom: 'consigne', contenu: CONSIGNE }, ...lues.donnees] }, SortieNoterApplication)
  if (!r.ok) {
    const statut: StatutDemandeNotation = ouvreDegrade(r.erreur) ? 'indisponible' : r.erreur.code === 'validation' ? 'sortie_invalide' : 'erreur'
    return { resultat: { application: id, statut, propositions: 0, ecartees: 0 }, arret: ouvreDegrade(r.erreur) }
  }
  const verifiees = r.valeur.sortie.propositions.flatMap((p) => {
    const citations = p.citations.map((c) => verifierCitation(c, lues))
    return citations.every((c) => c !== null) ? [{ ...p, citations: citations.filter((c) => c !== null) }] : []
  })
  const ecartees = r.valeur.sortie.propositions.length - verifiees.length
  try {
    deps.diagnostic?.({ evenement: 'propositions_notation', objet: id, retenues: verifiees.length, ecartees })
  } catch {
    // Le diagnostic ne coupe jamais une demande.
  }
  const bloc = PropositionsNotation.parse({
    demandeeLe: le, demandeePar: par, modele: r.valeur.reponse.modele.slice(0, 200), versionPrompt: r.valeur.reponse.versionPrompt.slice(0, 40),
    sources: lues.sources, propositions: verifiees.map((p) => ({ ...p, statut: 'propose' })), avis: r.valeur.sortie.avis,
  })
  const ecrit = await enEcriture(async () => {
    const actuel = await charger(deps.depot, id, 'application')
    if (!actuel.ok) return actuel
    return enregistrer(deps, { ...actuel.valeur, propositionsNotation: bloc }, par, noteAction('demanderPropositionsNotation'))
  })
  if (!ecrit.ok) return echec()
  return { resultat: { application: id, statut: 'propose', propositions: verifiees.length, ecartees }, arret: false }
}

/**
 * Demande à l'assistant des propositions pour une ou plusieurs applications (N12-7) : un appel tracé par application, en séquence. Chaque
 * citation est vérifiée par le code ; une proposition non vérifiable est écartée (seul son compte est rendu). Une nouvelle demande
 * remplace le bloc de propositions de l'application. Indisponibilité ou quota : arrêt, les suivantes sont rendues `indisponible` ; toute
 * autre erreur sur une application est rendue pour elle (`erreur`) et la demande continue (audit m3).
 * Mode dégradé : aucun appel, `{ degrade: true, resultats: [], propositions: 0 }`.
 */
export const demanderPropositionsNotation =
  (deps: DepsPropositionsNotation) =>
  async (entree: EntreeDemanderPropositions): Promise<Result<SortieDemandePropositions, ErreurCommande>> => {
    const acces = autoriser(deps, 'demanderPropositionsNotation', entree.applications?.[0] ?? '')
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!actif(deps)) return ok({ degrade: true, resultats: [], propositions: 0 })
    const ids = await cibles(deps, entree)
    if (!ids.ok) return ids
    const resultats: ResultatDemandeNotation[] = []
    let arret = false
    for (const id of ids.valeur) {
      if (arret) {
        resultats.push({ application: id, statut: 'indisponible', propositions: 0, ecartees: 0 })
        continue
      }
      const fait = await proposerPourApplication(deps, par, id)
      resultats.push(fait.resultat)
      if (fait.arret) arret = true
    }
    return ok({ degrade: false, resultats, propositions: resultats.reduce((n, r) => n + r.propositions, 0) })
  }

export type EntreeRetenirPropositions = { id: string; criteres?: string[] | undefined; axe?: string | undefined }

const avecStatut = (bloc: PropositionsNotation, criteres: ReadonlySet<string>, statut: PropositionCritere['statut']): PropositionsNotation => ({
  ...bloc, propositions: bloc.propositions.map((p) => (criteres.has(p.critere) && p.statut === 'propose' ? { ...p, statut } : p)),
})

/**
 * Retient des propositions en attente (N12-9, N12-10) : sans `criteres` ni `axe`, toutes ; un critère prend la provenance `assistant`
 * (auteur : celui qui retient). Avec `axe` (case ✓ du parc) : les propositions de l'axe
 * **et** la note proposée qui en résulte, retenue en mode `proposee` avec la provenance `assistant`. Une seule écriture.
 */
export const retenirPropositionsNotation =
  (deps: DepsPropositionsNotation) =>
  async (entree: EntreeRetenirPropositions): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'retenirPropositionsNotation', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
    if (entree.criteres !== undefined && (entree.criteres.length === 0 || entree.criteres.some((c) => !CritereProposable.safeParse(c).success))) {
      return err(validation('criteres', 'valeur_invalide'))
    }
    const axe = entree.axe === undefined ? null : z.enum(['sante', 'adequation']).safeParse(entree.axe)
    if (axe !== null && !axe.success) return err(validation('axe', 'valeur_invalide'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      const app = lu.valeur
      const bloc = app.propositionsNotation
      // « Tout retenir » ne réécrit pas ce qui est déjà en place (audit m4).
      const enAttente = (bloc?.propositions ?? []).filter((p) => p.statut === 'propose' && !propositionDejaEnPlace(app, p))
      const choisies = enAttente.filter((p) => (axe !== null ? axeDuCritere(p.critere) === axe.data : entree.criteres === undefined || entree.criteres.includes(p.critere)))
      if (bloc === null || (choisies.length === 0 && axe === null)) return err(validation('criteres', 'aucune_proposition'))
      const le = deps.horloge.aujourdhui()
      const modifiee = avecPropositions(app, choisies, { par, le })
      const champs: Record<string, unknown> = {}
      if (axe !== null) {
        const technologies = await technologiesDe(modifiee, async (i) => { const r = await deps.depot.lire(i); return r.ok ? r.valeur : undefined })
        const proposee = noteProposee(axe.data, entreesProposition(modifiee, technologies, le, (await deps.depot.lister('regle')).filter((o): o is Regle => o.type === 'regle'))).note
        if (proposee === null) return err(validation('axe', 'aucune_note_proposee'))
        const note = retenirNote(axe.data, { mode: 'proposee' }, proposee)
        if (!note.ok) return note
        const [cleNote, cleRetenue] = axe.data === 'sante' ? ['santeTechnique', 'retenueSante'] : ['adequationFonctionnelle', 'retenueAdequation']
        Object.assign(champs, { [cleNote]: note.valeur, [cleRetenue]: { mode: 'proposee', proposee, motif: null, provenance: 'assistant', par, le } satisfies NoteRetenue, revueNotationLe: le })
      }
      const propositionsNotation = avecStatut(bloc, new Set(choisies.map((p) => p.critere)), 'retenue')
      const ecrit = await enregistrer(deps, { ...modifiee, ...champs, propositionsNotation }, par, noteAction('retenirPropositionsNotation'))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }

/** Rejette une proposition en attente (N12-11) : elle passe `ecartee`, rien d'autre ne change. */
export const ecarterPropositionNotation =
  (deps: DepsPropositionsNotation) =>
  async (entree: { id: string; critere: string }): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'ecarterPropositionNotation', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
    const critere = CritereProposable.safeParse(entree.critere)
    if (!critere.success) return err(validation('critere', 'valeur_invalide'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      const bloc = lu.valeur.propositionsNotation
      if (bloc === null || !bloc.propositions.some((p) => p.critere === critere.data && p.statut === 'propose')) return err(validation('critere', 'aucune_proposition'))
      const ecrit = await enregistrer(deps, { ...lu.valeur, propositionsNotation: avecStatut(bloc, new Set([critere.data]), 'ecartee') }, par, noteAction('ecarterPropositionNotation'))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }


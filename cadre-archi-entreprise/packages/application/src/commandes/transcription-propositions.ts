import {
  ActionRevue, err, IssueDecision, ok, PropositionsRevue, TacheProposee,
  type Decision, type DecisionId, type PieceJointe, type PropositionIssue, type InstanceId, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { joindrePiecesGenerees } from '../documents/pieces-generees.ts'
import { lirePropositions } from '../requetes/propositions.ts'
import { lireTranscription } from '../requetes/transcription.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { donneesTranscription, motifTrace, nomPropositions, propositionsVersMarkdown, SortieTranscription, verifierSortieTranscription } from '../transcriptions/propositions.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { deciderAdr } from './decisions.ts'
import { charger, enEcriture, enregistrer, estDecidable, validation, type ErreurCommande } from './commun.ts'
import { MAX_CARACTERES } from './assistant.ts'

export type DepsPropositions = DepsAssistant & { documents: StockageDocuments }

const joindre = async (deps: DepsPropositions, revue: InstanceId, p: PropositionsRevue, auteur: string): Promise<Result<PieceJointe, ErreurCommande>> => {
  const r = await joindrePiecesGenerees(deps, revue, 'instance', [{ nom: nomPropositions(revue), extension: '.md', contenu: propositionsVersMarkdown(p) }], auteur)
  if (!r.ok) return r
  const piece = r.valeur[0]
  return piece === undefined ? err(validation('piece', 'piece_absente')) : ok(piece)
}

export type ResultatProposition = {
  /** `true` : pas d'assistant utilisable, aucune proposition n'a été écrite. */
  degrade: boolean
  propositions: PropositionsRevue | null
}

/**
 * Propose, depuis la transcription importée, une issue par ADR inscrit sans issue (avec le passage qui la justifie) et les
 * actions. Brouillon tracé (modèle, version du prompt, empreinte de la transcription) dans la pièce `propositions-<REV>.md` ;
 * aucun objet n'est modifié. La transcription est passée en données délimitées ; la sortie est validée par schéma puis par le
 * code (ADR, segments, extraits) et rejetée entière au moindre écart.
 */
export const proposerIssuesDepuisTranscription =
  (deps: DepsPropositions) =>
  async (entree: { revue: InstanceId }): Promise<Result<ResultatProposition, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerIssuesDepuisTranscription', entree.revue)
    if (!acces.ok) return acces
    const revue = await charger(deps.depot, entree.revue, 'instance')
    if (!revue.ok) return revue
    if (revue.valeur.statut === 'planifiee') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
    const transcription = await lireTranscription(deps, revue.valeur)
    if (!transcription.ok) return transcription
    if (transcription.valeur === null) return err(validation('transcription', 'transcription_absente'))
    const t = transcription.valeur.transcription
    if (t.segments.reduce((n, s) => n + s.texte.length, 0) > MAX_CARACTERES) return err(validation('transcription', 'transcription_trop_longue'))
    const existantes = await lirePropositions(deps, revue.valeur)
    if (!existantes.ok) return existantes
    const dejaAppliquee = existantes.valeur?.propositions
    if (dejaAppliquee !== undefined && [...dejaAppliquee.issues, ...dejaAppliquee.actions].some((p) => p.statut === 'appliquee')) {
      return err(validation('propositions', 'propositions_deja_appliquees'))
    }
    if (!actif(deps)) return ok({ degrade: true, propositions: null })

    const candidats = (await deps.depot.lister('decision')).filter(
      (a): a is Decision => a.type === 'decision' && estDecidable(a) && a.liens.some((l) => l.type === 'inscrit_a' && l.cible === revue.valeur.id && l.issue === null),
    )
    const r = await appeler(
      deps, acces.valeur.id,
      { usage: 'transcription', objet: revue.valeur.id, donnees: donneesTranscription(candidats, t) },
      SortieTranscription,
    )
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok({ degrade: true, propositions: null }) : err(enErreurCommande(r.erreur))
    const verifiee = verifierSortieTranscription(r.valeur.sortie, { adrs: new Set(candidats.map((a) => a.id as string)), segments: t.segments })
    if (!verifiee.ok) return verifiee
    const propositions = PropositionsRevue.safeParse({
      revue: revue.valeur.id, origine: 'assistant', genereLe: deps.horloge.aujourdhui(), generePar: acces.valeur.id,
      modele: r.valeur.reponse.modele, versionPrompt: r.valeur.reponse.versionPrompt, transcription: transcription.valeur.empreinte,
      issues: verifiee.valeur.issues, actions: verifiee.valeur.actions,
    })
    if (!propositions.success) return err(validation('sortie', 'sortie_assistant_invalide'))
    const ecrit = await joindre(deps, revue.valeur.id, propositions.data, acces.valeur.id)
    return ecrit.ok ? ok({ degrade: false, propositions: propositions.data }) : ecrit
  }

export type DecisionIssue = {
  adr: DecisionId
  decision: 'retenir' | 'ecarter'
  /** Issue retenue si elle diffère de la proposition. */
  issue?: z.infer<typeof IssueDecision> | undefined
  taches?: readonly TacheProposee[] | undefined
  commentaire?: string | undefined
}
export type DecisionAction = {
  index: number
  decision: 'retenir' | 'ecarter'
  libelle?: string | undefined
  responsable?: string | undefined
  echeance?: string | undefined
}
export type EntreeValiderPropositions = { revue: InstanceId; issues: readonly DecisionIssue[]; actions: readonly DecisionAction[] }

const Decisions = z.object({ taches: z.array(TacheProposee).max(5) })

/**
 * L'architecte retient, corrige ou écarte chaque proposition. Une action retenue entre dans les actions de la revue (une
 * seule écriture, sans doublon) ; une issue retenue attend le décideur (`appliquerIssuesRetenues`). Tout est validé avant
 * la première écriture ; une proposition déjà appliquée ne change plus ; des propositions obsolètes sont refusées.
 */
export const validerPropositionsRevue =
  (deps: DepsPropositions) =>
  async (entree: EntreeValiderPropositions): Promise<Result<{ propositions: PropositionsRevue; actionsAjoutees: number }, ErreurCommande>> => {
    const acces = autoriser(deps, 'validerPropositionsRevue', entree.revue)
    if (!acces.ok) return acces
    const revue = await charger(deps.depot, entree.revue, 'instance')
    if (!revue.ok) return revue
    const lue = await lirePropositions(deps, revue.valeur)
    if (!lue.ok) return lue
    if (lue.valeur === null) return err(validation('propositions', 'propositions_absentes'))
    if (lue.valeur.obsolete) return err(validation('propositions', 'propositions_obsoletes'))
    const courant = lue.valeur.propositions

    const issues = [...courant.issues]
    const vus = new Set<string>()
    for (const d of entree.issues) {
      const i = issues.findIndex((p) => p.adr === d.adr)
      const cible = issues[i]
      if (cible === undefined) return err(validation(`issues.${d.adr}`, 'proposition_inconnue'))
      if (vus.has(d.adr)) return err(validation(`issues.${d.adr}`, 'decision_en_double'))
      vus.add(d.adr)
      if (cible.statut === 'appliquee') return err({ code: 'etat_incompatible', id: d.adr, statut: cible.statut })
      let suivant: PropositionIssue
      if (d.decision === 'ecarter') suivant = { ...cible, statut: 'ecartee', issueRetenue: null, taches: [] }
      else {
        const issue = IssueDecision.safeParse(d.issue ?? cible.issue)
        if (!issue.success) return err(validation(`issues.${d.adr}`, 'issue_invalide'))
        const taches = Decisions.safeParse({ taches: d.taches ?? [] })
        if (!taches.success) return err(validation(`issues.${d.adr}.taches`, 'tache_invalide'))
        const reportee = issue.data === 'reporte' || issue.data === 'complement_demande'
        if (reportee && taches.data.taches.length === 0) return err(validation(`issues.${d.adr}.taches`, 'taches_requises'))
        if (!reportee && taches.data.taches.length > 0) return err(validation(`issues.${d.adr}.taches`, 'taches_non_attendues'))
        suivant = { ...cible, statut: 'retenue', issueRetenue: issue.data, taches: taches.data.taches, commentaire: d.commentaire?.trim() ?? cible.commentaire }
      }
      issues[i] = suivant
    }

    const actions = [...courant.actions]
    const aAjouter: ActionRevue[] = []
    const indices = new Set<number>()
    for (const d of entree.actions) {
      const cible = actions[d.index]
      if (!Number.isInteger(d.index) || cible === undefined) return err(validation(`actions.${String(d.index)}`, 'proposition_inconnue'))
      if (indices.has(d.index)) return err(validation(`actions.${String(d.index)}`, 'decision_en_double'))
      indices.add(d.index)
      if (cible.statut === 'appliquee') return err({ code: 'etat_incompatible', id: `action-${String(d.index)}`, statut: cible.statut })
      if (d.decision === 'ecarter') {
        actions[d.index] = { ...cible, statut: 'ecartee' }
        continue
      }
      const libelle = d.libelle?.trim() || cible.libelle
      const responsable = d.responsable?.trim() || cible.responsable
      const echeance = d.echeance ?? cible.echeance
      if (responsable === '') return err(validation(`actions.${String(d.index)}`, 'responsable_requis'))
      if (echeance === null) return err(validation(`actions.${String(d.index)}`, 'echeance_requise'))
      const action = ActionRevue.safeParse({ libelle, responsable, echeance, statut: 'a_faire' })
      if (!action.success) return err(validation(`actions.${String(d.index)}`, 'action_invalide'))
      aAjouter.push(action.data)
      actions[d.index] = { ...cible, libelle, responsable, echeance: action.data.echeance, statut: 'appliquee' }
    }

    // Les actions retenues entrent dans la revue en une écriture ; une action identique déjà présente n'est pas dupliquée.
    let ajoutees = 0
    if (aAjouter.length > 0) {
      const ecrit = await enEcriture(async () => {
        const fraiche = await charger(deps.depot, entree.revue, 'instance')
        if (!fraiche.ok) return fraiche
        const clef = (a: ActionRevue): string => JSON.stringify([a.libelle, a.responsable, a.echeance])
        const presentes = new Set(fraiche.valeur.actions.map(clef))
        const nouvelles = aAjouter.filter((a) => !presentes.has(clef(a)))
        ajoutees = nouvelles.length
        if (nouvelles.length === 0) return ok(fraiche.valeur)
        return enregistrer(deps, { ...fraiche.valeur, actions: [...fraiche.valeur.actions, ...nouvelles] }, acces.valeur.id)
      })
      if (!ecrit.ok) return ecrit
    }
    const propositions = PropositionsRevue.safeParse({ ...courant, issues, actions })
    if (!propositions.success) return err(validation('propositions', 'propositions_invalides'))
    const jointe = await joindre(deps, entree.revue, propositions.data, acces.valeur.id)
    return jointe.ok ? ok({ propositions: propositions.data, actionsAjoutees: ajoutees }) : jointe
  }

export type ResultatApplication = {
  appliquees: readonly DecisionId[]
  refusees: readonly { adr: DecisionId; erreur: ErreurCommande }[]
}

/**
 * Le décideur applique les issues retenues par l'architecte : une décision `deciderAdr` par ADR, en séance, avec le motif
 * composé par le code (revue, segment, extrait vérifié, note de l'architecte). Un refus (état, date de revue de dérogation…)
 * n'empêche pas les autres ; les issues appliquées sont marquées et ne se rejouent pas.
 */
export const appliquerIssuesRetenues =
  (deps: DepsPropositions) =>
  async (entree: { revue: InstanceId }): Promise<Result<ResultatApplication, ErreurCommande>> => {
    const acces = autoriser(deps, 'appliquerIssuesRetenues', entree.revue)
    if (!acces.ok) return acces
    const revue = await charger(deps.depot, entree.revue, 'instance')
    if (!revue.ok) return revue
    if (revue.valeur.statut !== 'ordre_du_jour_valide') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
    const lue = await lirePropositions(deps, revue.valeur)
    if (!lue.ok) return lue
    if (lue.valeur === null) return err(validation('propositions', 'propositions_absentes'))
    if (lue.valeur.obsolete) return err(validation('propositions', 'propositions_obsoletes'))
    const courant = lue.valeur.propositions

    const appliquees: DecisionId[] = []
    const refusees: { adr: DecisionId; erreur: ErreurCommande }[] = []
    const issues = [...courant.issues]
    for (const [i, p] of courant.issues.entries()) {
      if (p.statut !== 'retenue' || p.issueRetenue === null) continue
      const r = await deciderAdr(deps)({
        id: p.adr, revue: entree.revue, issue: p.issueRetenue, motif: motifTrace(entree.revue, p.citation, p.commentaire),
        ...(p.taches.length > 0 ? { taches: p.taches } : {}),
      })
      if (r.ok) {
        appliquees.push(p.adr)
        issues[i] = { ...p, statut: 'appliquee' }
      } else refusees.push({ adr: p.adr, erreur: r.erreur })
    }
    if (appliquees.length > 0) {
      const propositions = PropositionsRevue.safeParse({ ...courant, issues })
      if (!propositions.success) return err(validation('propositions', 'propositions_invalides'))
      const jointe = await joindre(deps, entree.revue, propositions.data, acces.valeur.id)
      if (!jointe.ok) return jointe
    }
    return ok({ appliquees, refusees })
  }

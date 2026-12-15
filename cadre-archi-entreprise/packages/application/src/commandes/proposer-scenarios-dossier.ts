import { DecisionId, OptionId, err, ok, refusBudgetRevue, refusOptionsRevue, OPTIONS_MAX, type Decision, type Initiative, type RevueEngagement, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { budgetActif } from '../extensions.ts'
import type { LecteurDocuments, PassageDocument } from '../ports/documents.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, validation, type ErreurCommande } from './commun.ts'
import { contexteBudgetRevue, peutAgirSurRevues, revueDeLaDecision } from './revues-commun.ts'

// Proposer les scénarios d'un dossier de porte (UX-E35-P4, LLD parcours-portes-serveur § 4.5 et 5) : le code lit le texte (pptx ou message), l'assistant PROPOSE, le code CONTRÔLE chaque
// scénario, la personne valide, le code écrit (`definirOptionsDecision`, origine `assistant`). Cette lecture n'écrit RIEN. Le texte du fichier est une donnée, jamais une instruction.

export type DepsProposerScenarios = DepsAssistant & { documents: StockageDocuments; lecteurDocuments: LecteurDocuments }

export const SCENARIOS_MAX = 7
/** Identifiant fictif de l'option candidate (jamais écrit) : seule sa demande est contrôlée. */
const ID_CANDIDAT = OptionId.parse('O9')
const MESSAGE_MAX = 2000
/** Plafonds de ce qui part vers l'assistant : diapositives, caractères par diapositive, caractères au total. */
const PASSAGES_MAX = 40
const PASSAGE_CARACTERES_MAX = 1500
const SOURCE_CARACTERES_MAX = 24_000

export const EntreeProposerScenariosDossier = z.strictObject({
  decision: DecisionId,
  source: z.enum(['pptx', 'echange']),
  message: z.string().trim().max(MESSAGE_MAX).optional(),
  /** Nom d'une pièce `.pptx` déjà jointe à la décision ; absent : le dossier présenté de la décision. */
  piece: z.string().trim().min(1).max(255).optional(),
})
export type EntreeProposerScenariosDossier = z.input<typeof EntreeProposerScenariosDossier>

/** Sortie attendue de l'assistant : validée par schéma, jamais réparée. Les lots sont vérifiés par le code (un identifiant faux refuse le scénario, il ne fait pas échouer la sortie). */
export const SortieScenarios = z.strictObject({
  scenarios: z.array(z.strictObject({
    titre: z.string().trim().min(1).max(120),
    resume: z.string().trim().max(300),
    montant: z.number().finite().nullable(),
    dureeTrimestres: z.number().int().min(1).max(40).nullable(),
    lots: z.array(z.string().max(30)).max(20),
  })).max(SCENARIOS_MAX),
})

export type ScenarioPropose = {
  readonly titre: string
  readonly resume: string
  readonly montant: number | null
  readonly dureeTrimestres: number | null
  readonly lots: readonly string[]
  /** Nul : le code accepte le scénario. Sinon la raison du refus (code neutre) : le scénario est montré avec sa raison, jamais corrigé. */
  readonly refus: string | null
}
export type ResultatScenarios = { readonly source: 'pptx' | 'echange'; readonly degrade: boolean; readonly scenarios: readonly ScenarioPropose[] }

const raisonDe = (e: { readonly code: string }): string => {
  const raison = 'raison' in e && typeof e.raison === 'string' ? e.raison : null
  const detail = 'detail' in e && typeof e.detail === 'string' ? e.detail : null
  return raison ?? detail ?? e.code
}

const clePropre = (t: string): string => t.trim().toLocaleLowerCase('fr')

/** Passages du pptx, plafonnés : jamais plus que ce qu'il faut à l'assistant. */
const extraitSource = (passages: readonly PassageDocument[]): string => {
  const sortie: { repere: string; texte: string }[] = []
  let total = 0
  for (const p of passages.slice(0, PASSAGES_MAX)) {
    const texte = p.texte.slice(0, PASSAGE_CARACTERES_MAX)
    if (total + texte.length > SOURCE_CARACTERES_MAX) break
    total += texte.length
    sortie.push({ repere: p.repere, texte })
  }
  return JSON.stringify(sortie)
}

/** Faits de la revue (demande du projet, budget déjà accordé, lots, scénarios déjà au dossier) : calculés par le code, montants seulement avec l'extension Budget. */
const faitsDeLaRevue = (deps: Pick<DepsProposerScenarios, 'extensions'>, i: Initiative, revue: RevueEngagement, d: Decision): string => {
  const visible = budgetActif(deps)
  const demande = revue.budgetPropose?.ecart
  return JSON.stringify({
    porte: revue.type,
    demandeDuProjet: { montant: visible ? (demande?.montant ?? null) : null, dureeTrimestres: demande?.dureeTrimestres ?? null },
    budgetDejaAccorde: { montant: visible ? i.coutTotalAlloue : null, dureeTrimestres: i.dureeTrimestres },
    lots: i.lots.filter((l) => l.statut !== 'abandonne').map((l) => ({ id: l.id, titre: l.titre })),
    scenariosDejaAuDossier: d.options.map((o) => o.titre),
  })
}

/**
 * Contrôle d'un scénario par le code, avec les règles de `definirOptionsDecision` : titre unique (`option_titre_double`), place libre (`trop_d_options`), lots de l'initiative et
 * périmètre (RG-REV-25), chiffres exigés par le type de porte (RG-REV-34), durée interdite pour la porte A, montant par la règle d'ajustement (RG-AJU-01) — `extension_inactive` sans Budget.
 * Un refus n'est jamais corrigé.
 */
const controler = async (
  deps: DepsProposerScenarios, i: Initiative, revue: RevueEngagement, s: z.infer<typeof SortieScenarios>['scenarios'][number], deja: ReadonlySet<string>, places: number,
): Promise<string | null> => {
  if (deja.has(clePropre(s.titre))) return 'option_titre_double'
  if (places <= 0) return 'trop_d_options'
  const lots = [...new Set(s.lots)]
  if (lots.length !== s.lots.length) return 'lot_en_double'
  const retenus = i.lots.filter((l) => lots.includes(l.id)).map((l) => l.id)
  if (retenus.length !== lots.length) return 'lot_inconnu'
  if (revue.type === 'a' && s.dureeTrimestres !== null) return 'duree_porte_a'
  const perimetre = lots.length === 0 ? { portee: 'initiative' as const } : { portee: 'lots' as const, lots: retenus }
  const demande = { perimetre, ecart: { montant: s.montant, dureeTrimestres: s.dureeTrimestres } }
  const refus = refusOptionsRevue(i, revue, [], [{ id: ID_CANDIDAT, demande }], { budgetActif: budgetActif(deps) })
  if (refus !== null) return raisonDe(refus)
  if (s.montant !== null) {
    const contexte = await contexteBudgetRevue(deps, i)
    if (!contexte.ok) return raisonDe(contexte.erreur)
    if (contexte.valeur === null) return 'extension_inactive'
    const ajustement = refusBudgetRevue(i, contexte.valeur, revue.id, s.montant)
    if (ajustement !== null) return raisonDe(ajustement)
  }
  return null
}

/**
 * Propose les scénarios du dossier d'une décision de revue, depuis un pptx déjà joint (`source: 'pptx'`) ou un message (`source: 'echange'`). N'écrit rien : la proposition revient à la
 * personne, qui garde, modifie ou retire, puis le code écrit par `definirOptionsDecision` (origine `assistant`). Sans assistant ou en cas d'indisponibilité : aucune proposition (`degrade`),
 * le fichier reste déposé. Refus : rôle (architecte, ou porteur de SON initiative), décision hors revue ou rendue, pièce absente, message vide, sortie hors schéma.
 */
export const proposerScenariosDossier =
  (deps: DepsProposerScenarios) =>
  async (entree: EntreeProposerScenariosDossier): Promise<Result<ResultatScenarios, ErreurCommande>> => {
    const lu = EntreeProposerScenariosDossier.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', lu.error.issues[0]?.message ?? 'invalide'))
    const e = lu.data
    const acces = autoriser(deps, 'proposerScenariosDossier', e.decision)
    if (!acces.ok) return acces
    const decision = await charger(deps.depot, e.decision, 'decision')
    if (!decision.ok) return decision
    const d = decision.valeur
    const cible = await revueDeLaDecision(deps, d)
    if (!cible.ok) return cible
    if (cible.valeur === null) return err(validation('decision', 'decision_sans_revue'))
    const { initiative, revue } = cible.valeur
    if (!acces.valeur.roles.includes('architecte') && !peutAgirSurRevues(initiative, acces.valeur)) {
      deps.journal.refus({ utilisateur: acces.valeur.id, usecase: 'proposerScenariosDossier', raison: 'role_insuffisant', objet: e.decision })
      return err({ code: 'non_autorise', usecase: 'proposerScenariosDossier' })
    }
    if (d.statut !== 'brouillon' && d.statut !== 'soumise') return err({ code: 'decision_figee', id: d.id })
    let texte: string
    if (e.source === 'echange') {
      if ((e.message ?? '') === '') return err(validation('message', 'requis'))
      texte = e.message ?? ''
    } else {
      const nom = e.piece ?? (d.document?.nature === 'fichier' ? d.piecesJointes.find((p) => p.chemin === (d.document?.nature === 'fichier' ? d.document.chemin : ''))?.nom : undefined)
      const piece = nom === undefined ? undefined : d.piecesJointes.find((p) => p.nom === nom)
      if (piece === undefined) return err(validation('piece', 'piece_introuvable'))
      if (!actif(deps)) return ok({ source: e.source, degrade: true, scenarios: [] })
      // Le chemin vient de la pièce jointe de la décision, jamais de l'appelant.
      const octets = await deps.documents.lire(piece.chemin)
      if (octets === undefined) return err(validation('piece', 'piece_introuvable'))
      const document = deps.lecteurDocuments.lire({ nom: piece.nom, octets })
      if (!document.ok) return document
      texte = extraitSource(document.valeur.passages)
    }
    if (!actif(deps)) return ok({ source: e.source, degrade: true, scenarios: [] })
    const r = await appeler(deps, acces.valeur.id, {
      usage: 'dossier_scenarios', objet: d.id,
      donnees: [{ nom: 'faits', contenu: faitsDeLaRevue(deps, initiative, revue, d) }, { nom: 'source', contenu: texte }],
    }, SortieScenarios)
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok({ source: e.source, degrade: true, scenarios: [] }) : err(validation('assistant', 'sortie_assistant_invalide'))
    const deja = new Set(d.options.map((o) => clePropre(o.titre)))
    let places = OPTIONS_MAX - d.options.length
    const scenarios: ScenarioPropose[] = []
    for (const s of r.valeur.sortie.scenarios) {
      const refus = await controler(deps, initiative, revue, s, deja, places)
      if (refus === null) {
        deja.add(clePropre(s.titre))
        places -= 1
      }
      scenarios.push({ titre: s.titre, resume: s.resume, montant: s.montant, dureeTrimestres: s.dureeTrimestres, lots: s.lots, refus })
    }
    return ok({ source: e.source, degrade: false, scenarios })
  }

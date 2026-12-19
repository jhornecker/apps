import {
  CheminPieceJointe, CRITERE_AUJOURDHUI, VALEUR_CRITERE_MAX, criteresSansOptionsRetirees, definirCriteres, DecisionId, EffetOption, OrigineOption, decisionFigee, definirDocument, definirOptions, DemandeOption, err, ok, OptionId, refusBudgetRevue, refusOptionsRevue, UrlHttps,
  type Decision, type Initiative, type Lien, type Result, type RevueEngagement, type SaisieOption,
} from '@cadre/domaine'
import { z } from 'zod'
import { budgetActif } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type ErreurCommande } from './commun.ts'
import { contexteBudgetRevue, peutAgirSurRevues, trouverRevue, type DepsRevues } from './revues-commun.ts'

// Options et document d'une décision (UX-E21-R4, LLD § 8.1, 8.2 et 8.10). L'architecte les définit pour toute décision ; le porteur, pour une décision de revue de SON initiative.
// Une décision de revue garde toujours son option `O1` (la demande du projet, lue sur la revue) ; les autres options portent leur demande (RG-REV-33 et 34).

/** Valeur d'un critère : zone de texte sur plusieurs lignes, les retours à la ligne sont gardés. */
const TexteLong = (max: number) => z.string().max(max * 2).transform((t) => t.replaceAll('\r\n', '\n').replaceAll(/[^\P{Cc}\n]/gu, ' ').trim()).pipe(z.string().max(max))
const Texte = (max: number) => z.string().trim().max(max).transform((t) => t.replaceAll(/\p{Cc}/gu, ' ').trim())

export const EntreeOptionDecision = z.strictObject({
  id: OptionId.optional(),
  titre: Texte(120),
  resume: Texte(300).optional(),
  recommandee: z.boolean().optional(),
  demande: DemandeOption.nullable().optional(),
  /** UX-E29 : effet structuré, « ce qu'on accepte » et origine ; non précisés sur une option existante, ils sont conservés. */
  effet: EffetOption.nullable().optional(),
  accepte: Texte(300).optional(),
  origine: OrigineOption.optional(),
})

export const EntreeDefinirOptionsDecision = z.strictObject({ decision: DecisionId, options: z.array(EntreeOptionDecision).max(8) })
export type EntreeDefinirOptionsDecision = z.input<typeof EntreeDefinirOptionsDecision>

export const EntreeDocumentDecision = z.discriminatedUnion('nature', [
  z.strictObject({ nature: z.literal('lien'), url: UrlHttps, libelle: Texte(200) }),
  z.strictObject({ nature: z.literal('fichier'), chemin: CheminPieceJointe }),
])
export const EntreeDefinirDocumentDecision = z.strictObject({ decision: DecisionId, document: EntreeDocumentDecision.nullable() })
export type EntreeDefinirDocumentDecision = z.input<typeof EntreeDefinirDocumentDecision>

const invalide = (e: z.ZodError): ErreurCommande => validation(e.issues[0]?.path.join('.') ?? '', e.issues[0]?.message ?? 'invalide')

type Revue = { readonly initiative: Initiative; readonly revue: RevueEngagement }

/** Garde commune : lit la décision (et sa revue, s'il y en a une), contrôle le droit (porteur : décision de revue de son initiative), exécute sous le verrou d'écriture. */
export const surDecision = async <T>(
  deps: DepsRevues, action: Action, id: z.output<typeof DecisionId>,
  faire: (decision: Decision, revue: Revue | null, auteur: string) => Promise<Result<T, ErreurCommande>>,
): Promise<Result<T, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const u = acces.valeur
  return enEcriture(async () => {
    const lue = await charger(deps.depot, id, 'decision')
    if (!lue.ok) return lue
    const franchit = lue.valeur.liens.find((l): l is Extract<Lien, { type: 'franchit' }> => l.type === 'franchit' && l.revue !== undefined)
    let revue: Revue | null = null
    if (franchit?.revue !== undefined) {
      const ini = await charger(deps.depot, franchit.cible, 'initiative')
      if (!ini.ok) return ini
      const r = trouverRevue(ini.valeur, franchit.revue)
      if (!r.ok) return r
      revue = { initiative: ini.valeur, revue: r.valeur }
    }
    const architecte = u.roles.includes('architecte')
    if (!architecte && !(revue !== null && peutAgirSurRevues(revue.initiative, u))) {
      deps.journal.refus({ utilisateur: u.id, usecase: action, raison: 'role_insuffisant', objet: id })
      return err({ code: 'non_autorise', usecase: action })
    }
    return faire(lue.valeur, revue, u.id)
  })
}

/**
 * Remplace la liste entière des options d'une décision (ajouter, modifier, retirer = renvoyer la liste ; les identifiants existants sont gardés, `O<n>` jamais réutilisé).
 * Décision de revue : `O1` reste (RG-REV-33), les autres options portent une demande complète (RG-REV-34) contrôlée par la règle d'ajustement ; une demande sur `O1` est refusée
 * (elle se lit sur la revue). Autres décisions : options sans demande (RG-REV-35). Une décision rendue ne change plus (RG-REV-36).
 */
export const definirOptionsDecision =
  (deps: DepsRevues) =>
  async (entree: EntreeDefinirOptionsDecision): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeDefinirOptionsDecision.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    return surDecision(deps, 'definirOptionsDecision', e.decision, async (decision, revue, auteur) => {
      // Une demande budgétaire ne passe que par sa demande formelle (`demanderBudget`, `demanderRallonge`) : ses options sont figées et nul autre arbitrage ne porte un effet « accorder ».
      if (decision.demandeBudgetaire !== null) return err(validation('options', 'options_de_demande_figees'))
      if (e.options.some((o) => o.effet?.code === 'accorder' || o.effet?.code === 'accorder_partiel')) return err(validation('options.effet', 'effet_demande_reserve'))
      const saisies: SaisieOption[] = e.options.map((o) => ({ ...o }))
      const definies = definirOptions(decision, saisies)
      if (!definies.ok) return definies
      const { options, compteurOptions } = definies.valeur
      if (revue === null) {
        if (options.some((o) => o.demande !== null)) return err(validation('options.demande', 'demande_hors_revue'))
      } else {
        if (options.some((o) => o.id === 'O1' && o.demande !== null)) return err(validation('options.demande', 'demande_du_projet_lue_sur_la_revue'))
        const refus = refusOptionsRevue(revue.initiative, revue.revue, decision.options, options, { budgetActif: budgetActif(deps) })
        if (refus !== null) return err(refus)
        for (const o of options) {
          const montant = o.demande?.ecart.montant ?? null
          if (montant === null) continue
          const contexte = await contexteBudgetRevue(deps, revue.initiative)
          if (!contexte.ok) return contexte
          if (contexte.valeur === null) return err({ code: 'extension_inactive', extension: 'budget' })
          const ajustement = refusBudgetRevue(revue.initiative, contexte.valeur, revue.revue.id, montant)
          if (ajustement !== null) return err(ajustement)
        }
      }
      const ecrit = await enregistrer(deps, { ...decision, options, compteurOptions, criteres: criteresSansOptionsRetirees(decision.criteres, options) }, auteur, noteAction('definirOptionsDecision'))
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

/**
 * Pose, remplace (l'ancien reste dans l'historique de la décision) ou retire (`null`) le **document unique** de la décision : un lien https (jamais téléchargé) ou une pièce déjà
 * jointe à la décision (RG-REV-37). Refusé une fois la décision rendue (RG-REV-38).
 */
export const definirDocumentDecision =
  (deps: DepsRevues) =>
  async (entree: EntreeDefinirDocumentDecision): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeDefinirDocumentDecision.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    return surDecision(deps, 'definirDocumentDecision', e.decision, async (decision, _revue, auteur) => {
      const date = deps.horloge.aujourdhui()
      let document: Decision['document'] = null
      if (e.document === null) {
        if (decisionFigee(decision)) return err({ code: 'decision_figee', id: decision.id })
      } else {
        const defini = definirDocument(decision, e.document, auteur, date)
        if (!defini.ok) return defini
        document = defini.valeur
      }
      const ecrit = await enregistrer(deps, { ...decision, document }, auteur, noteAction('definirDocumentDecision'))
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

export const EntreeDefinirCriteresDecision = z.strictObject({
  decision: DecisionId,
  criteres: z.array(z.strictObject({ id: z.string().regex(/^C\d{1,3}$/).optional(), libelle: Texte(80), valeurs: z.record(z.union([OptionId, z.literal(CRITERE_AUJOURDHUI)]), TexteLong(VALEUR_CRITERE_MAX)).optional(), origine: z.enum(['personne', 'assistant', 'document']).optional() })).max(12),
})
export type EntreeDefinirCriteresDecision = z.input<typeof EntreeDefinirCriteresDecision>

/** Remplace la liste entière des critères libres d'un ADR ou d'un arbitrage (UX-E36 § 4.7) : mêmes droits que les options ; refusé une fois la décision rendue. */
export const definirCriteresDecision =
  (deps: DepsRevues) =>
  async (entree: EntreeDefinirCriteresDecision): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeDefinirCriteresDecision.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    return surDecision(deps, 'definirCriteresDecision', e.decision, async (decision, _revue, auteur) => {
      const definis = definirCriteres(decision, e.criteres)
      if (!definis.ok) return definis
      const ecrit = await enregistrer(deps, { ...decision, ...definis.valeur }, auteur, noteAction('definirCriteresDecision'))
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

import {
  clePaireRapprochement, comparerIds, err, fusionAnnulable, IniId as SchemaIniId, ok,
  type BudgetRepris, type ClePaire, type DatesReprises, type DecisionId, type DecisionPaire, type Decision, type IniId, type Initiative, type Lien, type PieceJointe, type Result,
} from '@cadre/domaine'
import { abandonnerSansVerrou, reactiverSansVerrou } from '../commandes/abandon-initiative.ts'
import { charger, enEcriture, enregistrer, noteAction, noterPersonne, validation, type ErreurCommande } from '../commandes/commun.ts'
import { ecrireLienAdherence, evaluerPaireAdherence, lienAdherencePose, type DepsAdherences, type LienAdherence, type Paire } from '../commandes/qualifier-adherence.ts'
import { horsStatut } from '../ideation/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from '../requetes/commun.ts'
import { paireLibre, pairesOu, type DepsRapprochement } from './commun.ts'

// Rapprochement des initiatives (UX-E24, LLD docs/lld/rapprochement-doublons.md § 4.3) : Pas la même, Liées mais distinctes, C'est la même (fusion), Annuler la fusion.
// Le droit est celui de `permissions.ts` (architecte et gouvernance) ; le statut et la paire déjà décidée se contrôlent ici.

/** Ce que les commandes d'initiatives demandent : le rapprochement, plus ce qu'il faut pour recalculer les signaux d'une adhérence. */
export type DepsRapprochementInitiatives = DepsRapprochement & DepsAdherences

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']
const CHEMIN_FUSION = 'fusion'

type PaireInitiatives = { readonly cle: ClePaire; readonly a: Initiative; readonly b: Initiative }

const idIni = (valeur: string, chemin: string): Result<IniId, ErreurCommande> => {
  const lu = SchemaIniId.safeParse(valeur)
  return lu.success ? ok(lu.data) : err(validation(chemin, 'id_invalide'))
}

const estFinale = (i: Pick<Initiative, 'statut'>): boolean => FINALS.includes(i.statut)

/** Deux ID d'initiative valides et distincts, les deux initiatives existent et ne sont pas finales (`initiative_finale`). */
const chargerPaireInitiatives = async (deps: DepsRapprochementInitiatives, x: string, y: string, champs: readonly [string, string]): Promise<Result<PaireInitiatives, ErreurCommande>> => {
  const ia = idIni(x, champs[0])
  if (!ia.ok) return ia
  const ib = idIni(y, champs[1])
  if (!ib.ok) return ib
  const cle = clePaireRapprochement(ia.valeur, ib.valeur)
  if (!cle.ok) return cle
  const a = await charger(deps.depot, ia.valeur, 'initiative')
  if (!a.ok) return a
  const b = await charger(deps.depot, ib.valeur, 'initiative')
  if (!b.ok) return b
  if (estFinale(a.valeur) || estFinale(b.valeur)) return err(validation('initiative', 'initiative_finale'))
  return ok({ cle: cle.valeur, a: a.valeur, b: b.valeur })
}

type SortieDecisionPaire = { readonly cle: ClePaire; readonly decision: DecisionPaire }

/** « Pas la même » : la paire est décidée `distinctes` et n'est plus proposée. */
export const separerInitiatives =
  (deps: DepsRapprochementInitiatives) =>
  async (entree: { a: string; b: string }): Promise<Result<SortieDecisionPaire, ErreurCommande>> => {
    const acces = autoriser(deps, 'separerInitiatives')
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const paires = pairesOu(deps)
    if (!paires.ok) return paires
    return enEcriture(async () => {
      const paire = await chargerPaireInitiatives(deps, entree.a, entree.b, ['a', 'b'])
      if (!paire.ok) return paire
      const libre = await paireLibre(paires.valeur, paire.valeur.cle)
      if (!libre.ok) return libre
      const ecrit = await paires.valeur.decider(paire.valeur.cle, { decision: 'distinctes', par: acces.valeur.id, le: deps.horloge.aujourdhui() })
      return ecrit.ok ? ok({ cle: paire.valeur.cle, decision: 'distinctes' as const }) : ecrit
    })
  }

/**
 * « Liées mais distinctes » : pose l'adhérence `voisinage` (le même lien que `qualifierAdherence`, signaux et score recalculés par le code, rangé dans l'initiative de plus
 * petit ID), puis décide la paire `liees`.
 */
export const lierInitiatives =
  (deps: DepsRapprochementInitiatives) =>
  async (entree: { a: string; b: string }): Promise<Result<SortieDecisionPaire & { readonly lien: LienAdherence }, ErreurCommande>> => {
    const acces = autoriser(deps, 'lierInitiatives')
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const paires = pairesOu(deps)
    if (!paires.ok) return paires
    const u = acces.valeur
    return enEcriture(async () => {
      const lue = await chargerPaireInitiatives(deps, entree.a, entree.b, ['a', 'b'])
      if (!lue.ok) return lue
      const { cle, a, b } = lue.valeur
      const libre = await paireLibre(paires.valeur, cle)
      if (!libre.ok) return libre
      const [petite, grande] = comparerIds(a.id, b.id) <= 0 ? [a, b] : [b, a]
      const paire: Paire = { a, b, petite, grande }
      const evaluation = await evaluerPaireAdherence(deps, paire)
      if (!evaluation.ok) return evaluation
      const lien = lienAdherencePose(paire, 'voisinage', evaluation.valeur, u.id, deps.horloge.aujourdhui(), null)
      const ecrit = await ecrireLienAdherence(deps, u.id, petite.id, lien)
      if (!ecrit.ok) return ecrit
      const decidee = await paires.valeur.decider(cle, { decision: 'liees', par: u.id, le: deps.horloge.aujourdhui() })
      return decidee.ok ? ok({ cle, decision: 'liees' as const, lien }) : decidee
    })
  }

// --- Fusion ---

const TYPES_REPRIS: readonly Lien['type'][] = ['touche', 'sert', 'vise', 'evaluee_sur', 'depend_de']
const memeLien = (x: Lien, y: Lien): boolean => x.type === y.type && x.cible === y.cible
/** Cible d'un lien qui est l'initiative ou l'un de ses lots (`INI-009`, `INI-009-L1`). */
const viseInitiative = (cible: string, id: string): boolean => cible === id || cible.startsWith(`${id}-`)

const extensionDe = (chemin: string): string => {
  const i = chemin.lastIndexOf('.')
  return i <= 0 ? '' : chemin.slice(i).toLowerCase()
}

export type EntreeFusionnerInitiatives = { gardee: string; absorbee: string; budgetDe: string; datesDe: string }
export type LotNonRepris = { readonly id: string; readonly titre: string; readonly statut: string }
export type DependanceVersAbsorbee = { readonly source: string; readonly cible: string }
export type SortieFusionnerInitiatives = {
  readonly gardee: IniId
  readonly absorbee: IniId
  readonly decision: DecisionId
  /** Les lots de l'absorbée : ils ne sont pas repris en V1 (LLD § 4.3.1). */
  readonly lotsNonRepris: readonly LotNonRepris[]
  /** Les dépendances d'autres initiatives vers l'absorbée (initiative ou lot qui dépend, cible visée) : elles ne bougent pas en V1. */
  readonly dependancesVersAbsorbee: readonly DependanceVersAbsorbee[]
}

const origineChoisie = (valeur: string, chemin: string): Result<'gardee' | 'absorbee', ErreurCommande> =>
  valeur === 'gardee' || valeur === 'absorbee' ? ok(valeur) : err(validation(chemin, 'valeur_invalide'))

const dependancesVers = (initiatives: readonly Initiative[], absorbee: Initiative): readonly DependanceVersAbsorbee[] =>
  initiatives.filter((i) => i.id !== absorbee.id).flatMap((i) => [
    ...i.liens.flatMap((l) => (l.type === 'depend_de' && viseInitiative(l.cible, absorbee.id) ? [{ source: i.id as string, cible: l.cible as string }] : [])),
    ...i.lots.flatMap((lot) => lot.liens.flatMap((l) => (l.type === 'depend_de' && viseInitiative(l.cible, absorbee.id) ? [{ source: lot.id as string, cible: l.cible as string }] : []))),
  ])

/**
 * Fusionne deux initiatives (LLD § 4.3.1), sous le verrou d'écriture : celle qui reste reprend les liens (`touche`, `sert`, `vise`, `evaluee_sur`, `depend_de` ; une cible déjà
 * présente garde la version de celle qui reste), les tags et les pièces jointes (copiées) de l'absorbée ; budget et dates viennent de l'une ou de l'autre, **jamais additionnés** ;
 * les décisions qui décident pour l'absorbée décident aussi pour celle qui reste ; l'absorbée est abandonnée par le code d'`abandonnerInitiative` (décision d'arbitrage acceptée)
 * et porte `fusion` ; la paire est décidée `fusionnees`. Les lots, les revues et les dépendances entrantes ne bougent pas : la réponse les rend.
 */
export const fusionnerInitiatives =
  (deps: DepsRapprochementInitiatives) =>
  async (entree: EntreeFusionnerInitiatives): Promise<Result<SortieFusionnerInitiatives, ErreurCommande>> => {
    const acces = autoriser(deps, 'fusionnerInitiatives')
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const paires = pairesOu(deps)
    if (!paires.ok) return paires
    const budgetDe = origineChoisie(entree.budgetDe, 'budgetDe')
    if (!budgetDe.ok) return budgetDe
    const datesDe = origineChoisie(entree.datesDe, 'datesDe')
    if (!datesDe.ok) return datesDe
    const u = acces.valeur
    return enEcriture(async () => {
      const lue = await chargerPaireInitiatives(deps, entree.gardee, entree.absorbee, ['gardee', 'absorbee'])
      if (!lue.ok) return lue
      const { cle, a: gardee, b: absorbee } = lue.valeur
      const libre = await paireLibre(paires.valeur, cle)
      if (!libre.ok) return libre
      const jour = deps.horloge.aujourdhui()
      const note = noteAction('fusionnerInitiatives')

      // 1 et 2. Ce que celle qui reste reprend : liens, tags, pièces jointes copiées, puis budget et dates.
      const liensRepris = absorbee.liens.filter((l) => TYPES_REPRIS.includes(l.type)
        && !(l.type === 'depend_de' && (viseInitiative(l.cible, gardee.id) || viseInitiative(l.cible, absorbee.id)))
        && !gardee.liens.some((x) => memeLien(x, l)))
      const tagsRepris = absorbee.tags.filter((t) => !gardee.tags.includes(t))
      const copies: PieceJointe[] = []
      if (deps.documents !== undefined) {
        for (const p of absorbee.piecesJointes) {
          const contenu = await deps.documents.lire(p.chemin)
          if (contenu !== undefined) copies.push({ ...p, chemin: await deps.documents.deposer(gardee.id, extensionDe(p.chemin), contenu) })
        }
      }
      const budgetAvant: BudgetRepris | null = budgetDe.valeur === 'absorbee' ? { sousEnveloppes: gardee.sousEnveloppes, run: gardee.run } : null
      const datesAvant: DatesReprises | null = datesDe.valeur === 'absorbee' ? { demarrage: gardee.demarrage, dureeTrimestres: gardee.dureeTrimestres, dateSouhaitee: gardee.dateSouhaitee } : null
      const reprise = await enregistrer(deps, {
        ...gardee,
        liens: [...gardee.liens, ...liensRepris], tags: [...gardee.tags, ...tagsRepris], piecesJointes: [...gardee.piecesJointes, ...copies],
        ...(budgetAvant === null ? {} : { sousEnveloppes: absorbee.sousEnveloppes, run: absorbee.run }),
        ...(datesAvant === null ? {} : { demarrage: absorbee.demarrage, dureeTrimestres: absorbee.dureeTrimestres, dateSouhaitee: absorbee.dateSouhaitee }),
      }, u.id, note)
      if (!reprise.ok) {
        for (const p of copies) await deps.documents?.supprimer(p.chemin)
        return reprise
      }

      // 3. Les décisions qui décident pour l'absorbée décident aussi pour celle qui reste (même `bloquant`, même `requisAvant`).
      const decisionsLiees: DecisionId[] = []
      const decisions = (await deps.depot.lister('decision')).filter((o): o is Decision => o.type === 'decision').toSorted((x, y) => x.id.localeCompare(y.id))
      for (const d of decisions) {
        const vers = d.liens.find((l): l is Extract<Lien, { type: 'decide_pour' }> => l.type === 'decide_pour' && l.cible === absorbee.id)
        if (vers === undefined || d.liens.some((l) => l.type === 'decide_pour' && l.cible === gardee.id)) continue
        const ecrit = await enregistrer(deps, { ...d, liens: [...d.liens, { type: 'decide_pour', cible: gardee.id, bloquant: vers.bloquant, requisAvant: vers.requisAvant }] }, u.id, note)
        if (!ecrit.ok) return ecrit
        decisionsLiees.push(d.id)
      }

      // 4. L'absorbée est abandonnée par le code d'`abandonnerInitiative`, puis porte son renvoi.
      const abandon = await abandonnerSansVerrou(deps, u.id, { initiative: absorbee.id, autre: gardee.id, motif: `Fusionnée dans ${gardee.id}` })
      if (!abandon.ok) return abandon
      const renvoi = await enregistrer(deps, {
        ...abandon.valeur.initiative,
        fusion: {
          dans: gardee.id, par: u.id, le: jour, decision: abandon.valeur.decision.id,
          reprise: { liens: liensRepris, tags: tagsRepris, piecesJointes: copies.map((p) => p.chemin), decisions: decisionsLiees, budgetAvant, datesAvant },
        },
      }, u.id, note)
      if (!renvoi.ok) return renvoi

      // 5. La paire est décidée.
      const decidee = await paires.valeur.decider(cle, { decision: 'fusionnees', par: u.id, le: jour })
      if (!decidee.ok) return decidee
      const toutes = await tous(deps.index, 'initiative')
      return ok({
        gardee: gardee.id, absorbee: absorbee.id, decision: abandon.valeur.decision.id,
        lotsNonRepris: absorbee.lots.map((l) => ({ id: l.id as string, titre: l.titre, statut: l.statut as string })),
        dependancesVersAbsorbee: dependancesVers(toutes, absorbee),
      })
    })
  }

export type SortieAnnulerFusionInitiative = { readonly gardee: IniId; readonly absorbee: IniId }

const sansLiens = (liens: readonly Lien[], retires: readonly Lien[]): Lien[] => liens.filter((l) => !retires.some((r) => memeLien(r, l)))

/**
 * Annule une fusion (`id` = l'absorbée) dans les 30 jours, date de la fusion comprise : `delai_depasse` après, `fusion_non_annulable` si celle qui reste est devenue finale.
 * Retire de celle qui reste les liens, tags et pièces jointes repris **encore présents** (les copies de fichiers sont supprimées), remet le budget et les dates notés, retire les
 * `decide_pour` ajoutés ; l'absorbée est réactivée par le code de `reactiverInitiative` (`fusion` vidée) ; la paire est retirée. La décision d'arbitrage créée reste.
 */
export const annulerFusionInitiative =
  (deps: DepsRapprochementInitiatives) =>
  async (entree: { id: string }): Promise<Result<SortieAnnulerFusionInitiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'annulerFusionInitiative', entree.id)
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const paires = pairesOu(deps)
    if (!paires.ok) return paires
    const id = idIni(entree.id, 'id')
    if (!id.ok) return id
    const u = acces.valeur
    return enEcriture(async () => {
      const lue = await charger(deps.depot, id.valeur, 'initiative')
      if (!lue.ok) return lue
      const absorbee = lue.valeur
      const fusion = absorbee.fusion
      if (fusion === null || absorbee.statut !== 'abandonnee') return err(horsStatut())
      const chargee = await charger(deps.depot, fusion.dans, 'initiative')
      if (!chargee.ok) return chargee
      const gardee = chargee.valeur
      const jour = deps.horloge.aujourdhui()
      if (!fusionAnnulable(fusion.le, jour)) return err(validation(CHEMIN_FUSION, 'delai_depasse'))
      if (estFinale(gardee)) return err(validation(CHEMIN_FUSION, 'fusion_non_annulable'))
      const cle = clePaireRapprochement(gardee.id, absorbee.id)
      if (!cle.ok) return cle
      const note = noteAction('annulerFusionInitiative')
      const { reprise } = fusion

      // Ce qui a été repris et y est encore est retiré ; le budget et les dates d'avant sont remis.
      const piecesRetirees = gardee.piecesJointes.filter((p) => reprise.piecesJointes.includes(p.chemin))
      const rendue = await enregistrer(deps, {
        ...gardee,
        liens: sansLiens(gardee.liens, reprise.liens), tags: gardee.tags.filter((t) => !reprise.tags.includes(t)),
        piecesJointes: gardee.piecesJointes.filter((p) => !reprise.piecesJointes.includes(p.chemin)),
        ...(reprise.budgetAvant === null ? {} : { sousEnveloppes: reprise.budgetAvant.sousEnveloppes, run: reprise.budgetAvant.run }),
        ...(reprise.datesAvant === null ? {} : reprise.datesAvant),
      }, u.id, note)
      if (!rendue.ok) return rendue
      for (const p of piecesRetirees) await deps.documents?.supprimer(p.chemin)

      // Les `decide_pour` ajoutés vers celle qui reste sont retirés.
      for (const decisionId of reprise.decisions) {
        const d = await charger(deps.depot, decisionId, 'decision')
        if (!d.ok) continue
        if (!d.valeur.liens.some((l) => l.type === 'decide_pour' && l.cible === gardee.id)) continue
        const ecrit = await enregistrer(deps, { ...d.valeur, liens: d.valeur.liens.filter((l) => !(l.type === 'decide_pour' && l.cible === gardee.id)) }, u.id, note)
        if (!ecrit.ok) return ecrit
      }

      // L'absorbée est réactivée, `fusion` vidée dans la même écriture ; la paire est retirée (elle peut être reproposée).
      const reactivee = await reactiverSansVerrou(deps, u.id, absorbee.id, { fusion: null })
      if (!reactivee.ok) return reactivee
      const retiree = await paires.valeur.retirer(cle.valeur)
      if (!retiree.ok) return retiree
      return ok({ gardee: gardee.id, absorbee: absorbee.id })
    })
  }

import {
  alertesClassement, alertesRang, changementsClassement, classementEnVigueur, clePaireInitiatives, CodeParametre, comparerIds, construireClassement, err, etatPlafond, etatsPlafond, indexDe,
  ok, ordreWsjf, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, scoreWsjf, IniId,
  type AlerteClassement, type AlertePriorisation, type ChangementClassement, type Decision, type EtatPlafond, type Initiative, type ParametragePortefeuilles, type Periode, type Priorite, type PositionClassement, type Result, type Wsjf,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { Assistant } from '../ports/assistant.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import { chargerAdherences } from './adherences.ts'
import type { DepsCompositions } from './compositions.ts'

export type DepsPriorisation = DepsCompositions & { assistant?: Assistant | undefined }

/** Paramétrage du plafond de P1 : le fichier, le dernier valide, ou le défaut (jamais d'échec). */
export const parametragePlafond = async (deps: Pick<DepsCompositions, 'portefeuilles'>): Promise<ParametragePortefeuilles> =>
  deps.portefeuilles === undefined ? PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT : (await deps.portefeuilles.lire()).parametrage

export type LignePriorisation = {
  readonly id: string
  readonly titre: string
  readonly statut: string
  readonly portefeuille: string | null
  readonly origine: string | null
  readonly priorite: Priorite
  /** Rang en vigueur (nul : P1 non classée, ou hors P1). */
  readonly rang: number | null
  readonly valeur: { readonly nature: readonly string[]; readonly valeurAttendue: string | null }
  readonly cout: { readonly build: number; readonly runAnnuel: number; readonly devise: string } | null
  /** Du début le plus tôt à la fin la plus tardive de ses lots placés dans la composition affichée ; nul : non placée. */
  readonly periode: Periode | null
  readonly dependances: { readonly recues: number; readonly emises: number }
  /** Score cumulé de ses adhérences non qualifiées (L4-E03). */
  readonly scoreAdherence: number
  /** Décisions bloquantes en attente (soumises) qui la visent. */
  readonly decisionsBloquantes: number
  readonly wsjf: { readonly notes: Wsjf | null; readonly coutDuRetard: number | null; readonly score: number | null }
  readonly alertes: readonly AlertePriorisation[]
}

export type BrouillonPriorisation = {
  readonly id: string
  readonly generePar: 'assistant' | null
  /** Les P1 dans l'ordre du brouillon, puis les déclassements. */
  readonly ordre: readonly string[]
  readonly declasses: readonly { readonly id: string; readonly priorite: 'p2' | 'p3' }[]
}

export type EvaluationClassement = {
  readonly ordre: readonly string[]
  readonly declasses: readonly { readonly id: string; readonly priorite: 'p2' | 'p3' }[]
  readonly changements: readonly ChangementClassement[]
  readonly alertes: readonly AlerteClassement[]
  /** Vrai si le classement évalué est le brouillon enregistré. */
  readonly depuisBrouillon: boolean
}

export type VuePriorisation = {
  readonly portefeuille: string
  /** Portefeuilles proposés au sélecteur : ceux du paramétrage et ceux qui portent une P1. */
  readonly portefeuilles: readonly { readonly code: string; readonly libelle: string; readonly nombreP1: number; readonly depasse: boolean }[]
  readonly plafond: EtatPlafond
  /** P1 classées par rang en vigueur. */
  readonly classees: readonly LignePriorisation[]
  /** P1 non classées. */
  readonly nonClassees: readonly LignePriorisation[]
  /** P2 puis P3 (pour promouvoir en P1). */
  readonly autres: readonly LignePriorisation[]
  readonly brouillon: BrouillonPriorisation | null
  /** Évaluation du classement de travail (celui reçu, sinon le brouillon, sinon le classement en vigueur). */
  readonly evaluation: EvaluationClassement
  /** Ordre suggéré par le WSJF (jamais décisif). */
  readonly ordreWsjf: readonly string[]
  /** Décision de priorisation soumise de ce portefeuille, en attente d'une séance. */
  readonly decisionEnAttente: { readonly id: string; readonly statut: string } | null
  readonly assistantActif: boolean
}

const periodeDeLots = (i: Initiative, placements: Readonly<Record<string, { debut: string; duree: number }>>): Periode | null => {
  const ids = i.lots.length === 0 ? [i.id as string] : i.lots.filter((l) => l.statut !== 'abandonne').map((l) => l.id as string)
  const periodes = ids.flatMap((id) => {
    const p = placements[id]
    return p === undefined ? [] : [p]
  })
  const debut = periodes.map((p) => p.debut).sort((x, y) => indexDe(x as Periode['debut']) - indexDe(y as Periode['debut']))[0]
  const fin = periodes.map((p) => indexDe(p.debut as Periode['debut']) + p.duree - 1).sort((x, y) => y - x)[0]
  return debut === undefined || fin === undefined ? null : { debut: debut as Periode['debut'], fin: `${String(Math.floor(fin / 4))}-T${String((fin % 4) + 1)}` as Periode['fin'] }
}

export type DonneesPriorisation = {
  readonly initiatives: readonly Initiative[]
  readonly lignes: ReadonlyMap<string, LignePriorisation>
  readonly parametrage: ParametragePortefeuilles
  readonly contexte: { readonly prerequis: ReadonlyMap<string, readonly string[]>; readonly conflits: ReadonlySet<string>; readonly periodes: ReadonlyMap<string, Periode> }
  readonly decisions: readonly Decision[]
}

/**
 * Calcul commun de l'écran d'arbitrage et des commandes qui enregistrent un brouillon : lignes (valeur, coût, période, dépendances,
 * score d'adhérence, décisions bloquantes, WSJF, alertes de rang) et contexte des alertes de classement. **Tout est calculé par le code.**
 * Aucun contrôle d'accès : l'appelant l'a fait.
 */
export const chargerPriorisation = async (deps: DepsPriorisation): Promise<Result<DonneesPriorisation, ErreurCommande>> => {
  const donnees = await chargerAdherences(deps)
  if (!donnees.ok) return donnees
  const { initiatives, adherences, contexte, dependances } = donnees.valeur
  const parametrage = await parametragePlafond(deps)
  const decisions = await tous(deps.index, 'decision')
  const cumules = new Map<string, number>()
  for (const r of adherences) {
    if (r.etat === 'qualifiee') continue
    cumules.set(r.a, (cumules.get(r.a) ?? 0) + r.score)
    cumules.set(r.b, (cumules.get(r.b) ?? 0) + r.score)
  }
  const prerequis = new Map<string, string[]>()
  const emises = new Map<string, number>()
  const recues = new Map<string, number>()
  for (const d of dependances.resultat.dependances) {
    if (d.cibleInitiative === null || d.cibleInitiative === d.sourceInitiative) continue
    emises.set(d.sourceInitiative, (emises.get(d.sourceInitiative) ?? 0) + 1)
    recues.set(d.cibleInitiative, (recues.get(d.cibleInitiative) ?? 0) + 1)
    const deja = prerequis.get(d.sourceInitiative) ?? []
    if (!deja.includes(d.cibleInitiative)) prerequis.set(d.sourceInitiative, [...deja, d.cibleInitiative])
  }
  const conflits = new Set<string>()
  for (const r of adherences) if (r.qualification === 'conflit') conflits.add(clePaireInitiatives(r.a, r.b))
  const bloquantes = new Map<string, number>()
  for (const d of decisions) {
    if (d.statut !== 'soumise') continue
    for (const l of d.liens) if (l.type === 'decide_pour' && l.bloquant) bloquantes.set(l.cible, (bloquantes.get(l.cible) ?? 0) + 1)
  }
  const alertes = alertesRang(initiatives)
  const periodes = new Map<string, Periode>()
  const lignes = new Map<string, LignePriorisation>()
  for (const i of initiatives) {
    const periode = periodeDeLots(i, contexte.placements)
    if (periode !== null) periodes.set(i.id, periode)
    lignes.set(i.id, {
      id: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille, origine: i.origine, priorite: i.priorite, rang: i.rang,
      valeur: { nature: i.valeur.nature, valeurAttendue: i.valeur.valeurAttendue }, cout: i.valeur.cout, periode,
      dependances: { recues: recues.get(i.id) ?? 0, emises: emises.get(i.id) ?? 0 },
      scoreAdherence: cumules.get(i.id) ?? 0, decisionsBloquantes: bloquantes.get(i.id) ?? 0,
      wsjf: { notes: i.wsjf, ...scoreWsjf(i.wsjf) }, alertes: alertes.get(i.id) ?? [],
    })
  }
  return ok({ initiatives, lignes, parametrage, contexte: { prerequis, conflits, periodes }, decisions })
}

/** Brouillon de priorisation ouvert d'un portefeuille : la décision `priorisation` en `brouillon` (une seule). */
export const brouillonOuvert = (decisions: readonly Decision[], portefeuille: string): Decision | undefined =>
  decisions.filter((d) => d.typeDecision === 'priorisation' && d.statut === 'brouillon' && d.portefeuille === portefeuille).toSorted((a, b) => comparerIds(a.id, b.id))[0]

/** Classement porté par les liens `priorise` d'une décision : les P1 par rang, puis les déclassements. */
export const classementDeDecision = (d: Pick<Decision, 'liens'>): { ordre: readonly string[]; declasses: readonly { id: string; priorite: 'p2' | 'p3' }[] } => {
  const liens = d.liens.flatMap((l) => (l.type === 'priorise' ? [l] : []))
  return {
    ordre: liens.filter((l) => l.priorite === 'p1').toSorted((a, b) => (a.rang ?? 0) - (b.rang ?? 0) || comparerIds(a.cible, b.cible)).map((l) => l.cible as string),
    declasses: liens.flatMap((l) => (l.priorite === 'p1' ? [] : [{ id: l.cible as string, priorite: l.priorite }])),
  }
}

/** Positions d'un classement de travail (P1 par ordre, déclassements sans rang). */
export const positions = (c: { ordre: readonly string[]; declasses: readonly { id: string; priorite: 'p2' | 'p3' }[] }): readonly PositionClassement[] => construireClassement(c.ordre, c.declasses)

const Entree = z.strictObject({
  portefeuille: CodeParametre,
  ordre: z.array(IniId).max(500).optional(),
  declasses: z.array(z.strictObject({ id: IniId, priorite: z.enum(['p2', 'p3']) })).max(500).optional(),
})
export type EntreeLirePriorisation = z.input<typeof Entree>

/**
 * Écran d'arbitrage (L4-E05-F02) d'un portefeuille : ses P1 par rang en vigueur puis non classées, avec valeur, coût, période, dépendances,
 * score d'adhérence cumulé, décisions bloquantes et WSJF ; le plafond (alerte permanente au-delà, sans blocage) ; le brouillon enregistré
 * et l'évaluation d'un classement de travail (`ordre`, `declasses` : changements et alertes), **sans rien écrire** (RG-PRI-03).
 */
export const lirePriorisation =
  (deps: DepsPriorisation) =>
  async (entree: EntreeLirePriorisation): Promise<Result<VuePriorisation, ErreurCommande>> => {
    const acces = autoriser(deps, 'lirePriorisation')
    if (!acces.ok) return acces
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const donnees = await chargerPriorisation(deps)
    if (!donnees.ok) return donnees
    const { initiatives, lignes, parametrage, contexte, decisions } = donnees.valeur
    const code = lu.data.portefeuille
    const vigueur = classementEnVigueur(initiatives, code)
    const ligne = (i: { id: string }): LignePriorisation => lignes.get(i.id) as LignePriorisation
    const plafonds = etatsPlafond(initiatives, parametrage)
    const brouillonDecision = brouillonOuvert(decisions, code)
    const brouillon: BrouillonPriorisation | null =
      brouillonDecision === undefined ? null : { id: brouillonDecision.id, generePar: brouillonDecision.generePar === 'assistant' ? 'assistant' : null, ...classementDeDecision(brouillonDecision) }
    const travail =
      lu.data.ordre !== undefined
        ? { ordre: lu.data.ordre as readonly string[], declasses: lu.data.declasses ?? [], depuisBrouillon: false }
        : brouillon !== null
          ? { ordre: brouillon.ordre, declasses: brouillon.declasses, depuisBrouillon: true }
          : { ordre: [...vigueur.classees, ...vigueur.nonClassees].map((i) => i.id), declasses: [], depuisBrouillon: false }
    const changements = changementsClassement(positions(travail), initiatives)
    const attente = decisions.filter((d) => d.typeDecision === 'priorisation' && d.statut === 'soumise' && d.portefeuille === code).toSorted((a, b) => comparerIds(a.id, b.id))[0]
    const autres = initiatives.filter((i) => i.portefeuille === code && i.priorite !== 'p1' && i.statut !== 'cloturee' && i.statut !== 'abandonnee').toSorted((a, b) => a.priorite.localeCompare(b.priorite) || comparerIds(a.id, b.id))
    return ok({
      portefeuille: code,
      portefeuilles: plafonds.map((e) => ({ code: e.portefeuille, libelle: parametrage.portefeuilles.find((p) => p.code === e.portefeuille)?.libelle ?? e.portefeuille, nombreP1: e.nombre, depasse: e.depasse })),
      plafond: etatPlafond(initiatives, code, parametrage),
      classees: vigueur.classees.map(ligne),
      nonClassees: vigueur.nonClassees.map(ligne),
      autres: autres.map(ligne),
      brouillon,
      evaluation: { ordre: travail.ordre, declasses: travail.declasses, changements, alertes: alertesClassement(travail.ordre, contexte), depuisBrouillon: travail.depuisBrouillon },
      ordreWsjf: ordreWsjf([...vigueur.classees, ...vigueur.nonClassees].map((i) => ({ id: i.id as string, score: ligne(i).wsjf.score }))).map((l) => l.id),
      decisionEnAttente: attente === undefined ? null : { id: attente.id, statut: attente.statut },
      assistantActif: deps.assistant?.actif === true,
    })
  }

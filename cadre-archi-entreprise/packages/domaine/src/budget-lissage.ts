import { z } from 'zod'
import { capaciteSurTrimestres, SANS_CAPACITE, type CapaciteParTrimestre } from './capacite-staffee.ts'
import { CodeParametre } from './codes.ts'
import { ExerciceId, IniId } from './id.ts'
import { apresChangementDeDemarrage } from './budget-arbitrage-gestes.ts'
import { estDatee } from './budget-campagne.ts'
import { anneeDeExercice, montantsInitiative, TRIMESTRES_HORIZON, trimestresHorizon } from './budget-montants.ts'
import { datees, seriesCharge, SerieCharge, type LigneHorizon } from './budget-roadmap.ts'
import { indexDe, Trimestre, trimestreDe } from './consolidation.ts'
import { comparerIds } from './ordre-ids.ts'
import type { Exercice } from './objets/exercice.ts'

// Lissage de la campagne (UX-E04-F09, RG-LIS-01 à 06) : le **code** calcule les décalages (algorithme glouton reproductible, V9-6), jamais l'assistant ;
// seule une commande humaine les applique, après avoir rejoué RG-LIS-05. Fonctions pures et déterministes. Ne décale que vers plus tard (A9-4).

export const Decalage = z.strictObject({ initiative: IniId, de: Trimestre, a: Trimestre })
export type Decalage = z.infer<typeof Decalage>

export const RaisonRestant = z.enum(['aucun_candidat', 'aucun_gain', 'limite_atteinte'])
export type RaisonRestant = z.infer<typeof RaisonRestant>

export const PropositionLissage = z.strictObject({
  exercice: ExerciceId,
  decalages: z.array(Decalage),
  avant: z.array(SerieCharge),
  apres: z.array(SerieCharge),
  restants: z.array(z.strictObject({ portefeuille: CodeParametre, trimestres: z.array(Trimestre), raison: RaisonRestant })),
})
export type PropositionLissage = z.infer<typeof PropositionLissage>

/** Refus d'un décalage à l'application (RG-LIS-05). */
export const RefusDecalage = z.enum([
  'initiative_introuvable', 'hors_campagne', 'reliquat', 'priorite_p1', 'non_datee', 'demarrage_modifie', 'etalement_anterieur', 'decalage_invalide', 'hors_horizon', 'dependance_non_tenue',
])
export type RefusDecalage = z.infer<typeof RefusDecalage>

/** Un décalage est de 1 à 4 trimestres à la fois (RG-LIS-02) ; un décalage cumulé d'une proposition peut aller jusqu'à l'horizon. */
export const DECALAGE_MAX = 4
export const TOURS_MAX = 12
const PRIORITES_DECALABLES: readonly string[] = ['p2', 'p3']
const EPSILON = 1e-6

type Etat = Map<string, LigneHorizon>

const finDe = (l: LigneHorizon): number | null => (l.montants.finEffective === null ? null : indexDe(l.montants.finEffective))
const debutDe = (l: LigneHorizon): number | null => (l.montants.debutEffectif === null ? null : indexDe(l.montants.debutEffectif))

/** Rejoue le calcul d'une initiative avec un nouveau démarrage (RG-ETA-05 et 06 : l'étalement suit s'il reste valide). */
export const deplacer = (l: LigneHorizon, nouveau: Trimestre): LigneHorizon => {
  const apres = apresChangementDeDemarrage(l.source, { ...l.source, demarrage: nouveau }, l.ctx)
  const montants = montantsInitiative(apres, l.ctx)
  return { ...l, source: apres, montants, horizon: trimestresHorizon(apres, montants, l.ctx) }
}

const premierTrimestre = (l: LigneHorizon): number => indexDe(l.ctx.trimestres[0])

/** Une initiative décalable : datée (non « à placer »), hors reliquat, P2 ou P3, d'un étalement qui n'est pas antérieur à l'exercice (RG-PAS-06). */
const decalable = (l: LigneHorizon): boolean =>
  estDatee(l.montants) && !l.montants.reliquatEngage && PRIORITES_DECALABLES.includes(l.priorite) && (l.source.etalement === null || anneeDeExercice(l.source.etalement.exercice) >= anneeDeExercice(l.ctx.exercice))

/**
 * UX-E04-F18 (Q3, audit L11 M3) : périmètre d'un lissage de campagne. `portefeuilles` : ceux de la période (nul : tous) ; `initiatives` : celles qu'on peut décaler,
 * les retenues de la campagne (nul : toutes, campagne annuelle ou lissage de l'exercice).
 */
export type PerimetreLissage = { readonly portefeuilles: readonly string[] | null; readonly initiatives: ReadonlySet<string> | null }
const TOUT: PerimetreLissage = { portefeuilles: null, initiatives: null }

/** RG-LIS-01 : retenues **datées**, hors reliquats, de priorité P2 ou P3, du portefeuille, dont l'ETP du trimestre `k` (rang dans l'horizon) est positif. Jamais une P1. */
export const candidats = (lignes: readonly LigneHorizon[], portefeuille: string, k: number, perimetre: PerimetreLissage = TOUT): LigneHorizon[] =>
  datees(lignes).filter((l) => l.portefeuille === portefeuille && decalable(l) && (perimetre.initiatives === null || perimetre.initiatives.has(l.initiative)) && (l.horizon[k]?.chargeInterneEtp ?? 0) > EPSILON)

const dansEtat = (lignes: readonly LigneHorizon[], etat: Etat): LigneHorizon[] => lignes.map((l) => etat.get(l.initiative) ?? l)

/**
 * RG-LIS-02 : décalage de `l` de `k` trimestres. Permis si la nouvelle fin reste dans l'horizon, si le nouveau début est **après la fin** de chaque dépendance datée de `l`
 * et si chaque initiative datée qui dépend de `l` commence **après** la nouvelle fin (RG-ARB-12 ne lève aucune alerte nouvelle). Rend la ligne décalée, ou un refus.
 */
export const decalagePermis = (l: LigneHorizon, k: number, lignes: readonly LigneHorizon[]): { readonly ligne: LigneHorizon } | { readonly refus: RefusDecalage } => {
  const debut = debutDe(l)
  if (debut === null || k < 1) return { refus: 'decalage_invalide' }
  const apres = deplacer(l, trimestreDe(debut + k))
  const fin = finDe(apres)
  if (fin === null || fin > premierTrimestre(l) + TRIMESTRES_HORIZON - 1) return { refus: 'hors_horizon' }
  const nouveauDebut = debut + k
  const autres = datees(lignes).filter((x) => x.initiative !== l.initiative)
  const deLaquelleDepend = autres.filter((x) => l.dependances.includes(x.initiative))
  if (deLaquelleDepend.some((x) => (finDe(x) ?? -Infinity) >= nouveauDebut)) return { refus: 'dependance_non_tenue' }
  const dependants = autres.filter((x) => x.dependances.includes(l.initiative))
  if (dependants.some((x) => (debutDe(x) ?? Infinity) <= fin)) return { refus: 'dependance_non_tenue' }
  return { ligne: apres }
}

const besoinPortefeuille = (lignes: readonly LigneHorizon[], portefeuille: string): number[] => {
  const ici = datees(lignes).filter((l) => l.portefeuille === portefeuille)
  return Array.from({ length: TRIMESTRES_HORIZON }, (_, k) => ici.reduce((a, l) => a + (l.horizon[k]?.chargeInterneEtp ?? 0), 0))
}

const maximum = (b: readonly number[]): number => Math.max(0, ...b)

/**
 * RG-LIS-03 : trimestre de pic `q*` = premier trimestre de besoin maximal. Pour chaque candidat et chaque `k` permis, le besoin du portefeuille est recalculé (montants
 * recalculés avec le nouveau début, RG-ETA-06 compris). Le couple retenu **minimise le maximum** ; à égalité, le plus petit `k`, puis le plus petit ID. Sans gain strict : aucun.
 */
export const meilleurDecalage = (
  lignes: readonly LigneHorizon[], portefeuille: string, perimetre: PerimetreLissage = TOUT,
): { readonly initiative: IniId; readonly ligne: LigneHorizon } | { readonly raison: 'aucun_candidat' | 'aucun_gain' } => {
  const besoin = besoinPortefeuille(lignes, portefeuille)
  const pic = maximum(besoin)
  const qPic = besoin.findIndex((b) => b >= pic - EPSILON)
  const cands = candidats(lignes, portefeuille, qPic, perimetre)
  if (cands.length === 0) return { raison: 'aucun_candidat' }
  let meilleur: { cle: readonly [number, number, string]; initiative: IniId; ligne: LigneHorizon } | null = null
  for (const c of cands) {
    for (let k = 1; k <= DECALAGE_MAX; k++) {
      const essai = decalagePermis(c, k, lignes)
      if (!('ligne' in essai)) continue
      const max = maximum(besoinPortefeuille(lignes.map((l) => (l.initiative === c.initiative ? essai.ligne : l)), portefeuille))
      if (max >= pic - EPSILON) continue
      const cle = [max, k, c.initiative] as const
      const mieux = meilleur === null || cle[0] < meilleur.cle[0] - EPSILON || (Math.abs(cle[0] - meilleur.cle[0]) <= EPSILON && (cle[1] < meilleur.cle[1] || (cle[1] === meilleur.cle[1] && comparerIds(cle[2], meilleur.cle[2]) < 0)))
      if (mieux) meilleur = { cle, initiative: c.initiative, ligne: essai.ligne }
    }
  }
  return meilleur === null ? { raison: 'aucun_gain' } : { initiative: meilleur.initiative, ligne: meilleur.ligne }
}

/**
 * RG-LIS-04 : pour chaque portefeuille de capacité renseignée (ou le seul demandé, ou ceux du périmètre de la campagne), dans l'ordre de l'exercice, tant que
 * `max(besoin) > capacité` et dans la limite de **12 tours**, RG-LIS-03 est appliquée à l'état en cours (candidats du périmètre seulement). Sortie : décalages cumulés
 * (un par initiative : début d'origine → début final), séries avant et après, portefeuilles restants.
 */
export const proposerLissage = (
  lignes: readonly LigneHorizon[], exercice: Pick<Exercice, 'id' | 'portefeuilles' | 'tjInterne' | 'plafondMonteeChargePct' | 'coutIntegrationEtpJours'>, trimestres: readonly Trimestre[], portefeuille: string | null = null,
  perimetre: PerimetreLissage = TOUT, capacites: CapaciteParTrimestre = SANS_CAPACITE,
): PropositionLissage => {
  // Capacité par trimestre : celle des équipes du Paramétrage (LLD exercice-budgetaire § 2.2) ; un portefeuille sans équipe n'est pas lissé.
  const capaciteDe = (code: string): (number | null)[] => capaciteSurTrimestres(capacites, code, trimestres)
  const depasse = (besoin: readonly number[], capacite: readonly (number | null)[], k: number): boolean => { const c = capacite[k] ?? null; return c !== null && (besoin[k] ?? 0) > c + EPSILON }
  const codes = exercice.portefeuilles
    .filter((p) => capaciteDe(p.portefeuille).some((c) => c !== null) && (portefeuille === null || p.portefeuille === portefeuille) && (perimetre.portefeuilles === null || perimetre.portefeuilles.includes(p.portefeuille)))
    .map((p) => p.portefeuille)
  const etat: Etat = new Map()
  const origine = new Map<string, Trimestre>()
  const restants: PropositionLissage['restants'] = []
  for (const code of codes) {
    const capacite = capaciteDe(code)
    let raison: RaisonRestant | null = null
    for (let tour = 0; tour < TOURS_MAX; tour++) {
      const courantes = dansEtat(lignes, etat)
      const besoin = besoinPortefeuille(courantes, code)
      if (!besoin.some((_, k) => depasse(besoin, capacite, k))) {
        raison = null
        break
      }
      const m = meilleurDecalage(courantes, code, perimetre)
      if ('raison' in m) {
        raison = m.raison
        break
      }
      const avant = courantes.find((l) => l.initiative === m.initiative)
      if (avant !== undefined && avant.montants.debutEffectif !== null && !origine.has(m.initiative)) origine.set(m.initiative, avant.montants.debutEffectif)
      etat.set(m.initiative, m.ligne)
      raison = tour === TOURS_MAX - 1 ? 'limite_atteinte' : null
    }
    const apres = besoinPortefeuille(dansEtat(lignes, etat), code)
    if (apres.some((_, k) => depasse(apres, capacite, k))) {
      restants.push({ portefeuille: code, trimestres: trimestres.filter((_, k) => depasse(apres, capacite, k)), raison: raison ?? 'limite_atteinte' })
    }
  }
  const decalages: Decalage[] = [...etat.entries()]
    .flatMap(([id, l]) => {
      const de = origine.get(id)
      const iniId = IniId.safeParse(id)
      return de !== undefined && l.montants.debutEffectif !== null && l.montants.debutEffectif !== de && iniId.success ? [{ initiative: iniId.data, de, a: l.montants.debutEffectif }] : []
    })
    .sort((a, b) => comparerIds(a.initiative, b.initiative))
  return { exercice: exercice.id, decalages, avant: seriesCharge(lignes, exercice, codes, trimestres, false, capacites).series, apres: seriesCharge(dansEtat(lignes, etat), exercice, codes, trimestres, false, capacites).series, restants }
}

/**
 * RG-LIS-05, rejoué à l'application : chaque initiative est dans le périmètre de la campagne (`hors_campagne` sinon, audit L11 M3), encore **datée** au trimestre `de`, n'est ni P1 ni reliquat, et le décalage `de → a` est permis (RG-LIS-02 :
 * horizon, dépendances) dans l'état obtenu en appliquant **tous** les décalages valides. Un décalage refusé n'empêche pas les autres ; le retrait d'un décalage est
 * rejoué jusqu'à stabilité (les dépendances se jugent sur ce qui sera réellement appliqué).
 */
export const controlerDecalages = (
  decalages: readonly Decalage[], lignes: readonly LigneHorizon[], perimetre: PerimetreLissage = TOUT,
): { readonly valides: Decalage[]; readonly refuses: { readonly initiative: IniId; readonly code: RefusDecalage }[] } => {
  const refuses = new Map<string, RefusDecalage>()
  const premier = lignes[0]
  if (premier === undefined) return { valides: [], refuses: decalages.map((d) => ({ initiative: d.initiative, code: 'initiative_introuvable' as const })) }
  const dernier = premierTrimestre(premier) + TRIMESTRES_HORIZON - 1
  const parId = new Map(lignes.map((l) => [l.initiative, l]))
  let courants: Decalage[] = []
  for (const d of decalages) {
    const l = parId.get(d.initiative)
    const code: RefusDecalage | null =
      l === undefined ? 'initiative_introuvable'
      : (perimetre.initiatives !== null && !perimetre.initiatives.has(l.initiative)) || (perimetre.portefeuilles !== null && (l.portefeuille === null || !perimetre.portefeuilles.includes(l.portefeuille))) ? 'hors_campagne'
      : l.montants.reliquatEngage ? 'reliquat'
      : l.priorite === 'p1' ? 'priorite_p1'
      : !estDatee(l.montants) || l.source.demarrage === null ? 'non_datee'
      : l.source.demarrage !== d.de ? 'demarrage_modifie'
      : l.source.etalement !== null && anneeDeExercice(l.source.etalement.exercice) < anneeDeExercice(l.ctx.exercice) ? 'etalement_anterieur'
      : indexDe(d.a) <= indexDe(d.de) ? 'decalage_invalide'
      : null
    if (code !== null) refuses.set(d.initiative, code)
    else if (!courants.some((c) => c.initiative === d.initiative)) courants.push(d)
    else refuses.set(d.initiative, 'decalage_invalide')
  }
  courants = courants.filter((d) => !refuses.has(d.initiative))
  for (let passe = 0; passe <= courants.length; passe++) {
    const etat: Etat = new Map()
    for (const d of courants) {
      const l = parId.get(d.initiative)
      if (l !== undefined) etat.set(d.initiative, deplacer(l, d.a))
    }
    const apres = dansEtat(lignes, etat)
    const echec = courants.find((d) => {
      const l = etat.get(d.initiative)
      if (l === undefined) return false
      const fin = finDe(l)
      if (fin === null || fin > dernier) {
        refuses.set(d.initiative, 'hors_horizon')
        return true
      }
      const autres = datees(apres).filter((x) => x.initiative !== d.initiative)
      const debut = debutDe(l) ?? 0
      const casse = autres.some((x) => (l.dependances.includes(x.initiative) && (finDe(x) ?? -Infinity) >= debut) || (x.dependances.includes(d.initiative) && (debutDe(x) ?? Infinity) <= fin))
      if (casse) refuses.set(d.initiative, 'dependance_non_tenue')
      return casse
    })
    if (echec === undefined) break
    courants = courants.filter((d) => d.initiative !== echec.initiative)
  }
  return { valides: courants, refuses: [...refuses.entries()].flatMap(([initiative, code]) => { const id = IniId.safeParse(initiative); return id.success ? [{ initiative: id.data, code }] : [] }) }
}

import { comparerCodes,
  etatPlafond, lotsAvantDemarrage, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, Priorite, statutBudgetCoherent, Trimestre,
  type Initiative, type InitiativeClassable, type LigneMasse, type SignalSaisie, type StatutBudget, type TypeMasse,
} from '@cadre/domaine'
import { appliquerDemarrage } from '../../commandes/budget-initiative.ts'
import { budgetActif } from '../../extensions.ts'
import { tousVisibles } from '../../requetes/commun.ts'
import type { DepsChat } from '../deps.ts'

const MAX_SIGNAUX = 10
const MAX_LISTE = 200

/** Codes joints par « , » sans jamais en couper un : ceux qui ne tiennent pas dans `MAX_LISTE` caractères sont remplacés par « … ». */
export const listeCourte = (codes: readonly string[]): string => {
  const gardes: string[] = []
  let taille = 0
  for (const c of codes) {
    const suivante = taille + (gardes.length === 0 ? 0 : 2) + c.length
    if (suivante > MAX_LISTE - 2) break
    gardes.push(c)
    taille = suivante
  }
  return gardes.length === codes.length ? gardes.join(', ') : `${gardes.join(', ')}…`
}

/** Valeur cible d'un champ pour une ligne `modifiee`, ou `undefined` si la consigne ne le touche pas. */
const cibleDe = (l: LigneMasse, champ: string): unknown => l.cibles.find((c) => c.champ === champ)?.valeur

/** Initiative telle qu'elle serait après les valeurs cibles de sa ligne. */
const apresLigne = (i: Initiative, l: LigneMasse): Initiative => {
  const priorite = Priorite.safeParse(cibleDe(l, 'priorite'))
  const portefeuille = cibleDe(l, 'portefeuille')
  const statut = cibleDe(l, 'statut')
  const budget = cibleDe(l, 'statutBudget')
  const demarrage = cibleDe(l, 'demarrage')
  const calendrier = demarrage === undefined ? i : appliquerDemarrage(i, Trimestre.nullable().safeParse(demarrage).data ?? null)
  return {
    ...calendrier,
    ...(priorite.success ? { priorite: priorite.data } : {}),
    ...(typeof portefeuille === 'string' || portefeuille === null ? (portefeuille === undefined ? {} : { portefeuille }) : {}),
    ...(typeof statut === 'string' ? { statut: statut as Initiative['statut'] } : {}),
    ...(typeof budget === 'string' || budget === null ? (budget === undefined ? {} : { statutBudget: budget as StatutBudget | null }) : {}),
  }
}

const classable = (i: Initiative): InitiativeClassable => ({ id: i.id, portefeuille: i.portefeuille, statut: i.statut, priorite: i.priorite })

type Signaux = { readonly alertes: SignalSaisie[]; readonly infos: SignalSaisie[] }

/** Plafond de P1 (RG-PRI-02) : sur l'état complet après, par portefeuille touché ; sans l'extension Budget, aucune trace. */
const signauxPlafond = async (
  deps: DepsChat, initiatives: readonly Initiative[], apres: readonly Initiative[], modifiees: readonly LigneMasse[], parId: ReadonlyMap<string, LigneMasse>,
): Promise<Signaux> => {
  const alertes: SignalSaisie[] = []
  const infos: SignalSaisie[] = []
  const touche = modifiees.some((l) => ['priorite', 'portefeuille', 'statut'].some((c) => cibleDe(l, c) !== undefined))
  if (!budgetActif(deps) || !touche) return { alertes, infos }
  const parametrage = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage
  const avantClassable = initiatives.map(classable)
  const apresClassable = apres.map(classable)
  const portefeuilles = [...new Set(apres.flatMap((i) => (i.portefeuille !== null && parId.has(i.id) ? [i.portefeuille] : [])))].sort(comparerCodes)
  for (const p of portefeuilles) {
    const a = etatPlafond(avantClassable, p, parametrage)
    const b = etatPlafond(apresClassable, p, parametrage)
    if (b.depasse && b.nombre > a.nombre) alertes.push({ code: 'plafond_p1_depasse_masse', parametres: { portefeuille: p, plafond: b.plafond, nombre: b.nombre, ajoutees: b.nombre - a.nombre } })
  }
  if (alertes.length === 0 && portefeuilles.length > 0) infos.push({ code: 'plafond_p1_respecte_masse', parametres: { portefeuilles: listeCourte(portefeuilles) } })
  return { alertes, infos }
}

/** Nombre de lignes dont le démarrage décalé fait passer un lot avant le démarrage de l'initiative. */
const lotsAvantDemarrageMasse = (modifiees: readonly LigneMasse[], avantParId: ReadonlyMap<string, Initiative>, apresParId: ReadonlyMap<string, Initiative>): number =>
  modifiees.filter((l) => {
    if (cibleDe(l, 'demarrage') === undefined) return false
    const avant = avantParId.get(l.cible)
    const nouvelle = apresParId.get(l.cible)
    if (avant === undefined || nouvelle === undefined) return false
    const deja = lotsAvantDemarrage(avant)
    return [...lotsAvantDemarrage(nouvelle)].some((lot) => !deja.has(lot))
  }).length

/** Alertes et infos d'une masse sur des initiatives, calculées sur l'état après application complète des lignes `modifiee`. */
const signauxInitiatives = async (deps: DepsChat, modifiees: readonly LigneMasse[]): Promise<Signaux> => {
  const initiatives = await tousVisibles(deps, 'initiative')
  const parId = new Map(modifiees.map((l) => [l.cible as string, l]))
  const apres = initiatives.map((i) => { const l = parId.get(i.id); return l === undefined ? i : apresLigne(i, l) })
  const { alertes, infos } = await signauxPlafond(deps, initiatives, apres, modifiees, parId)
  const apresParId = new Map(apres.map((i) => [i.id as string, i]))
  const incoherentes = modifiees.filter((l) => {
    const nouvelle = apresParId.get(l.cible)
    return cibleDe(l, 'statutBudget') !== undefined && nouvelle !== undefined && !statutBudgetCoherent(nouvelle)
  }).length
  if (incoherentes > 0) alertes.push({ code: 'statut_budget_incoherent_masse', parametres: { nombre: incoherentes } })
  const lots = lotsAvantDemarrageMasse(modifiees, new Map(initiatives.map((i) => [i.id as string, i])), apresParId)
  if (lots > 0) alertes.push({ code: 'lots_avant_demarrage_masse', parametres: { nombre: lots } })
  return { alertes, infos }
}

/**
 * RG-SEG-06 : alertes et infos **agrégées**, calculées sur l'état après application complète des lignes `modifiee`, jamais bloquantes :
 * `plafond_p1_depasse_masse { portefeuille, plafond, nombre, ajoutees }` (un par portefeuille dépassé et alourdi, `etatPlafond` sur **toutes** les initiatives
 * visibles, Budget actif seulement), `plafond_p1_respecte_masse { portefeuilles }` (si la priorité, le portefeuille ou le statut change), `statut_budget_incoherent_masse
 * { nombre }`, `lots_avant_demarrage_masse { nombre }`, puis `fondee_sur_donnees` et `alerte_non_bloquante` dès une alerte. Infos : `lignes_refusees_non_tentees`
 * (des lignes refusées), `segment_fige { nombre }`. L'information `objets_disparus` est ajoutée par l'appelant, qui connaît le nombre de disparus.
 */
export const alertesMasse = async (
  deps: DepsChat, type: TypeMasse, lignes: readonly LigneMasse[], fondee: boolean,
): Promise<{ readonly alertes: SignalSaisie[]; readonly infos: SignalSaisie[] }> => {
  const alertes: SignalSaisie[] = []
  const infos: SignalSaisie[] = []
  const modifiees = lignes.filter((l) => l.issue === 'modifiee')
  if (type === 'initiative' && modifiees.length > 0) {
    const signaux = await signauxInitiatives(deps, modifiees)
    alertes.push(...signaux.alertes)
    infos.push(...signaux.infos)
  }
  if (fondee) alertes.push({ code: 'fondee_sur_donnees', parametres: {} })
  if (lignes.some((l) => l.issue === 'refusee')) infos.push({ code: 'lignes_refusees_non_tentees', parametres: {} })
  infos.push({ code: 'segment_fige', parametres: { nombre: lignes.length } })
  if (alertes.length > 0) infos.push({ code: 'alerte_non_bloquante', parametres: {} })
  return { alertes: alertes.slice(0, MAX_SIGNAUX), infos: infos.slice(0, MAX_SIGNAUX) }
}

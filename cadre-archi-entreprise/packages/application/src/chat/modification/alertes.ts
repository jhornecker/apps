import { etatPlafond, lotsAvantDemarrage, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, statutBudgetCoherent, type ChangementNormalise, type Initiative, type InitiativeClassable, type LotInitiative, type SignalSaisie, type StatutBudget } from '@cadre/domaine'
import { appliquerDemarrage } from '../../commandes/budget-initiative.ts'
import type { DepsEcriture } from '../../commandes/commun.ts'
import { budgetActif } from '../../extensions.ts'
import type { LecteurParametragePortefeuilles } from '../../ports/parametrage-portefeuilles.ts'
import { tousVisibles } from '../../requetes/commun.ts'
import type { CibleChargee } from './planifier.ts'

/**
 * Alertes et informations de la carte (RG-MOD-08) : **calculées par le domaine**, jamais par le modèle, **jamais bloquantes**. Le plafond de P1 n'existe
 * qu'avec l'extension Budget (sans elle : aucune trace). Les textes sont dans `locales/fr` ; ici, des codes et des paramètres.
 */

const MAX_SIGNAUX = 10

const valeur = (changements: readonly ChangementNormalise[], champ: string): ChangementNormalise['valeur'] | undefined => changements.find((c) => c.champ === champ)?.valeur

/** Initiative et lot tels qu'ils seraient après les changements de démarrage et de durée (lecture seule). */
const apresCalendrier = (i: Initiative, cible: CibleChargee, changements: readonly ChangementNormalise[]): Initiative => {
  const demarrage = valeur(changements, 'demarrage')
  const duree = valeur(changements, 'dureeTrimestres')
  if (cible.lot === null) return typeof demarrage === 'string' || demarrage === null ? appliquerDemarrage(i, demarrage ?? null) : i
  const lotId = cible.lot.id
  const modifie = (l: LotInitiative): LotInitiative => ({
    ...l,
    ...(demarrage !== undefined && (typeof demarrage === 'string' || demarrage === null) ? { demarrage } : {}),
    ...(duree !== undefined && (typeof duree === 'number' || duree === null) ? { dureeTrimestres: duree } : {}),
  })
  return { ...i, lots: i.lots.map((l) => (l.id === lotId ? modifie(l) : l)) }
}

/**
 * Plafond de P1 (RG-PRI-02), partagé par la modification et la création : `apres` est l'initiative telle qu'elle serait (priorité p1, portefeuille
 * connu), comptée à la place de l'existante de même ID ; les autres sont les initiatives **visibles**. Alerte permanente, jamais un refus ;
 * sans l'extension Budget, aucune trace.
 */
export const alertePlafondP1 = async (
  deps: DepsEcriture & { portefeuilles?: LecteurParametragePortefeuilles | undefined }, apres: InitiativeClassable & { readonly portefeuille: string },
  contexte: 'modification' | 'creation' = 'modification',
): Promise<{ alerte: SignalSaisie | null; info: SignalSaisie | null }> => {
  if (!budgetActif(deps)) return { alerte: null, info: null }
  const parametrage = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage
  const toutes = await tousVisibles(deps, 'initiative')
  const etat = etatPlafond([...toutes.filter((x) => x.id !== apres.id), apres], apres.portefeuille, parametrage)
  const signal = { parametres: { portefeuille: etat.portefeuille, plafond: etat.plafond, nombre: etat.nombre } }
  // Création : le texte dit « après cette création » (code propre), jamais « après cette modification ».
  const depasse = contexte === 'creation' ? 'plafond_p1_depasse_creation' : 'plafond_p1_depasse'
  return etat.depasse ? { alerte: { code: depasse, ...signal }, info: null } : { alerte: null, info: { code: 'plafond_p1_respecte', ...signal } }
}

/** « Plafond de P1 : non concerné » : une initiative en P2 ou P3 ne compte pas dans le plafond de P1. Sans l'extension Budget : aucune trace. */
export const infoPlafondNonConcerne = (deps: DepsEcriture, priorite: string | null | undefined): SignalSaisie | null =>
  budgetActif(deps) && (priorite === 'p2' || priorite === 'p3') ? { code: 'plafond_p1_non_concerne', parametres: { priorite: priorite.toUpperCase() } } : null

type Signaux = { readonly alertes: SignalSaisie[]; readonly infos: SignalSaisie[] }

/** Plafond de P1 (RG-PRI-02) : alerte permanente, jamais un refus ; sans l'extension Budget, aucune trace. */
const signauxPlafond = async (deps: DepsEcriture & { portefeuilles?: LecteurParametragePortefeuilles | undefined }, i: Initiative, changements: readonly ChangementNormalise[]): Promise<Signaux> => {
  const alertes: SignalSaisie[] = []
  const infos: SignalSaisie[] = []
  if (valeur(changements, 'priorite') === 'p1' && i.portefeuille !== null) {
    const plafond = await alertePlafondP1(deps, { id: i.id, statut: i.statut, priorite: 'p1', portefeuille: i.portefeuille })
    if (plafond.alerte !== null) alertes.push(plafond.alerte)
    if (plafond.info !== null) infos.push(plafond.info)
  }
  // Le rattachement ou la priorité change et l'initiative n'est pas en P1 : le plafond de P1 n'est pas concerné.
  const prioriteApres = valeur(changements, 'priorite') ?? i.priorite
  const nonConcerne = valeur(changements, 'portefeuille') !== undefined || valeur(changements, 'priorite') !== undefined ? infoPlafondNonConcerne(deps, typeof prioriteApres === 'string' ? prioriteApres : null) : null
  if (nonConcerne !== null) infos.push(nonConcerne)
  return { alertes, infos }
}

/** Alertes propres à une initiative : plafond de P1, statut budget incohérent, lots avant le démarrage. */
const signauxInitiative = async (
  deps: DepsEcriture & { portefeuilles?: LecteurParametragePortefeuilles | undefined }, i: Initiative, cible: CibleChargee, changements: readonly ChangementNormalise[],
): Promise<Signaux> => {
  const { alertes, infos } = await signauxPlafond(deps, i, changements)
  const statutBudget = valeur(changements, 'statutBudget')
  if (typeof statutBudget === 'string' && !statutBudgetCoherent({ ...i, statutBudget: statutBudget as StatutBudget })) {
    alertes.push({ code: 'statut_budget_incoherent', parametres: { statut: statutBudget } })
  }
  if (valeur(changements, 'demarrage') !== undefined || valeur(changements, 'dureeTrimestres') !== undefined) {
    const avant = lotsAvantDemarrage(i)
    for (const lot of lotsAvantDemarrage(apresCalendrier(i, cible, changements))) {
      if (!avant.has(lot)) alertes.push({ code: 'lot_avant_demarrage', parametres: { lot } })
    }
  }
  return { alertes, infos }
}

export const alertesSaisie = async (
  deps: DepsEcriture & { portefeuilles?: LecteurParametragePortefeuilles | undefined },
  cible: CibleChargee, changements: readonly ChangementNormalise[], fondeeSurDonnees: boolean,
): Promise<{ alertes: SignalSaisie[]; infos: SignalSaisie[] }> => {
  const { alertes, infos } = cible.objet.type === 'initiative' ? await signauxInitiative(deps, cible.objet, cible, changements) : { alertes: [], infos: [] }
  if (fondeeSurDonnees) alertes.push({ code: 'fondee_sur_donnees', parametres: {} })
  if (alertes.length > 0) infos.push({ code: 'alerte_non_bloquante', parametres: {} })
  return { alertes: alertes.slice(0, MAX_SIGNAUX), infos: infos.slice(0, MAX_SIGNAUX) }
}

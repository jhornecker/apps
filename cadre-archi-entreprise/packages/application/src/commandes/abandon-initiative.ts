import { err, IniId, ok, verifierTransition, type Decision, type Initiative, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, creerAvecId, enEcriture, enregistrer, prochainId, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']
const MOTIF_MAX = 1000

export type EntreeAbandonnerInitiative = {
  /** Initiative abandonnée (celle de la ligne de la matrice). */
  initiative: string
  /** L'autre initiative de la paire : la décision du registre les rattache toutes les deux. */
  autre: string
  motif: string
}

export type ResultatAbandon = { initiative: Initiative; decision: Decision }

const corpsDecision = (abandonnee: Initiative, autre: Initiative, motif: string): string =>
  `## Contexte\nLes initiatives ${abandonnee.id} · ${abandonnee.titre} et ${autre.id} · ${autre.titre} se recoupent (adhérence détectée).\n\n## Décision\n${abandonnee.id} est abandonnée.\n\n## Motif\n${motif}\n`

/**
 * Cœur de l'abandon, sans contrôle de rôle ni verrou : l'appelant a fait `autoriser` (ou, pour la fusion, ses propres droits) et tient le verrou d'écriture
 * (`enEcriture` n'est pas réentrant). Écrit la décision d'arbitrage acceptée, puis l'initiative abandonnée avec son statut d'avant ; la transition est vérifiée avant
 * toute écriture.
 */
export const abandonnerSansVerrou = async (deps: DepsEcriture, auteur: string, entree: EntreeAbandonnerInitiative): Promise<Result<ResultatAbandon, ErreurCommande>> => {
  const id = IniId.safeParse(entree.initiative)
  const autreId = IniId.safeParse(entree.autre)
  if (!id.success) return err(validation('initiative', 'id_invalide'))
  if (!autreId.success) return err(validation('autre', 'id_invalide'))
  if (id.data === autreId.data) return err(validation('autre', 'initiatives_identiques'))
  const motif = entree.motif.trim()
  if (motif === '') return err(validation('motif', 'requis'))
  if (motif.length > MOTIF_MAX) return err(validation('motif', 'trop_long'))

  const lue = await charger(deps.depot, id.data, 'initiative')
  if (!lue.ok) return lue
  const autre = await charger(deps.depot, autreId.data, 'initiative')
  if (!autre.ok) return autre
  const final = refuserSiFinal(lue.valeur, FINALS)
  if (!final.ok) return final
  const transition = verifierTransition('initiative', lue.valeur.statut, 'abandonnee')
  if (!transition.ok) return transition

  const portefeuille = lue.valeur.portefeuille !== null && lue.valeur.portefeuille === autre.valeur.portefeuille ? lue.valeur.portefeuille : null
  const date = deps.horloge.aujourdhui()
  const decisionId = await prochainId(deps.depot, 'decision')
  const cree = await creerAvecId(
    deps,
    decisionId,
    {
      id: decisionId, type: 'decision', typeDecision: 'arbitrage', statut: 'acceptee', titre: `Abandon de ${lue.valeur.id} (doublon avec ${autre.valeur.id})`,
      decideur: auteur, portefeuille, corps: corpsDecision(lue.valeur, autre.valeur, motif), dateDecision: date,
      liens: [lue.valeur.id, autre.valeur.id].map((cible) => ({ type: 'decide_pour', cible, bloquant: false, requisAvant: null })),
      creeLe: date, creePar: auteur,
    },
    auteur,
  )
  if (!cree.ok) return cree

  const ecrit = await enregistrer(deps, {
    ...lue.valeur, statut: 'abandonnee', motifAbandon: motif, dateAbandon: date,
    statutAvantAbandon: lue.valeur.statut as Exclude<Initiative['statut'], 'abandonnee' | 'cloturee'>,
  }, auteur)
  if (!ecrit.ok) return ecrit
  return ok({ initiative: ecrit.valeur as Initiative, decision: cree.valeur as Decision })
}

/**
 * Abandonne une initiative en doublon (UX-E01-F06) : l'initiative passe à `abandonnee` avec son motif, sa date et son statut d'avant
 * (pour pouvoir la réactiver), et une décision `arbitrage` **acceptée** est inscrite au registre, rattachée aux deux initiatives. Pas de
 * séance, pas de note : le registre fait foi. Architecte seulement. La décision est écrite avant l'initiative ; la transition est
 * vérifiée avant toute écriture.
 */
export const abandonnerInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeAbandonnerInitiative): Promise<Result<ResultatAbandon, ErreurCommande>> => {
    const acces = autoriser(deps, 'abandonnerInitiative', entree.initiative)
    if (!acces.ok) return acces
    return enEcriture(() => abandonnerSansVerrou(deps, acces.valeur.id, entree))
  }

/**
 * Cœur de la réactivation, sans contrôle de rôle ni verrou (voir `abandonnerSansVerrou`) : retour au statut d'avant l'abandon, motif et date effacés. `complement` :
 * champs écrits dans la même écriture (la fusion y vide `fusion`). La décision du registre reste.
 */
export const reactiverSansVerrou = async (deps: DepsEcriture, auteur: string, initiative: string, complement: Partial<Pick<Initiative, 'fusion'>> = {}): Promise<Result<Initiative, ErreurCommande>> => {
  const id = IniId.safeParse(initiative)
  if (!id.success) return err(validation('initiative', 'id_invalide'))
  const lue = await charger(deps.depot, id.data, 'initiative')
  if (!lue.ok) return lue
  const i = lue.valeur
  if (i.statut !== 'abandonnee' || i.statutAvantAbandon === null) return err({ code: 'etat_incompatible', id: i.id, statut: i.statut })
  const ecrit = await enregistrer(deps, { ...i, statut: i.statutAvantAbandon, motifAbandon: null, dateAbandon: null, statutAvantAbandon: null, ...complement }, auteur)
  return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
}

/**
 * Réactive une initiative abandonnée : retour au statut d'avant l'abandon, motif et date effacés. La décision du registre reste.
 * Architecte seulement ; une initiative qui n'est pas abandonnée, ou sans statut d'avant, n'est pas réactivable.
 */
export const reactiverInitiative =
  (deps: DepsEcriture) =>
  async (entree: { initiative: string }): Promise<Result<{ initiative: Initiative }, ErreurCommande>> => {
    const acces = autoriser(deps, 'reactiverInitiative', entree.initiative)
    if (!acces.ok) return acces
    const ecrit = await enEcriture(() => reactiverSansVerrou(deps, acces.valeur.id, entree.initiative))
    return ecrit.ok ? ok({ initiative: ecrit.valeur }) : ecrit
  }

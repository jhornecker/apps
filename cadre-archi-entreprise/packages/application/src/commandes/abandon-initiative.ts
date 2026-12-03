import { err, IniId, ok, verifierTransition, type Decision, type Initiative, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, creer, modifier, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']
const MOTIF_MAX = 1000

export type EntreeAbandonnerInitiative = {
  /** Initiative abandonnée (celle de la ligne de la matrice). */
  initiative: string
  /** L'autre initiative de la paire (doublon) : la décision du registre les rattache toutes les deux. Absente : abandon sans partenaire (annulée en codir). */
  autre?: string | undefined
  motif: string
  /** Contexte de la décision, quand il n'y a pas de partenaire (par défaut : « Abandon décidé hors adhérence »). */
  contexte?: string | undefined
}

export type ResultatAbandon = { initiative: Initiative; decision: Decision }

const corpsDecision = (abandonnee: Initiative, autre: Initiative | null, motif: string, contexte: string): string =>
  `## Contexte\n${autre === null ? contexte : `Les initiatives ${abandonnee.id} · ${abandonnee.titre} et ${autre.id} · ${autre.titre} se recoupent (adhérence détectée).`}\n\n## Décision\n${abandonnee.id} est abandonnée.\n\n## Motif\n${motif}\n`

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
    const id = IniId.safeParse(entree.initiative)
    const autreId = entree.autre === undefined ? null : IniId.safeParse(entree.autre)
    if (!id.success) return err(validation('initiative', 'id_invalide'))
    if (autreId !== null && !autreId.success) return err(validation('autre', 'id_invalide'))
    if (autreId?.data === id.data) return err(validation('autre', 'initiatives_identiques'))
    const motif = entree.motif.trim()
    if (motif === '') return err(validation('motif', 'requis'))
    if (motif.length > MOTIF_MAX) return err(validation('motif', 'trop_long'))

    const lue = await charger(deps.depot, id.data, 'initiative')
    if (!lue.ok) return lue
    let autre: Initiative | null = null
    if (autreId !== null && autreId.success) {
      const chargee = await charger(deps.depot, autreId.data, 'initiative')
      if (!chargee.ok) return chargee
      autre = chargee.valeur
    }
    const final = refuserSiFinal(lue.valeur, FINALS)
    if (!final.ok) return final
    const transition = verifierTransition('initiative', lue.valeur.statut, 'abandonnee')
    if (!transition.ok) return transition

    const portefeuille = lue.valeur.portefeuille !== null && lue.valeur.portefeuille === autre?.portefeuille ? lue.valeur.portefeuille : null
    const date = deps.horloge.aujourdhui()
    const cree = await creer(
      deps,
      'decision',
      (decisionId) => ({
        id: decisionId, type: 'decision', typeDecision: 'arbitrage', statut: 'acceptee', titre: autre === null ? `Abandon de ${lue.valeur.id}` : `Abandon de ${lue.valeur.id} (doublon avec ${autre.id})`,
        decideur: acces.valeur.id, portefeuille, corps: corpsDecision(lue.valeur, autre, motif, entree.contexte?.trim() || 'Abandon décidé hors détection d\'adhérence.'), dateDecision: date,
        liens: [lue.valeur.id, ...(autre === null ? [] : [autre.id])].map((cible) => ({ type: 'decide_pour', cible, bloquant: false, requisAvant: null })),
        creeLe: date, creePar: acces.valeur.id,
      }),
      acces.valeur.id,
    )
    if (!cree.ok) return cree

    const ecrit = await modifier(deps, 'initiative', id.data, acces.valeur.id, (i) => {
      const encore = refuserSiFinal(i, FINALS)
      if (!encore.ok) return encore
      return ok({ ...i, statut: 'abandonnee', motifAbandon: motif, dateAbandon: date, statutAvantAbandon: i.statut as Exclude<Initiative['statut'], 'abandonnee' | 'cloturee'> })
    })
    if (!ecrit.ok) return ecrit
    return ok({ initiative: ecrit.valeur as Initiative, decision: cree.valeur as Decision })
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
    const id = IniId.safeParse(entree.initiative)
    if (!id.success) return err(validation('initiative', 'id_invalide'))
    const ecrit = await modifier(deps, 'initiative', id.data, acces.valeur.id, (i) => {
      if (i.statut !== 'abandonnee' || i.statutAvantAbandon === null) return err({ code: 'etat_incompatible', id: i.id, statut: i.statut })
      return ok({ ...i, statut: i.statutAvantAbandon, motifAbandon: null, dateAbandon: null, statutAvantAbandon: null })
    })
    return ecrit.ok ? ok({ initiative: ecrit.valeur as Initiative }) : ecrit
  }

import { DecisionId, err, ok, revueTranchee, type Decision, type Lien, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { charger, creerAvecId, enEcriture, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { decisionOuverteDe, decisionsDeRevue, revueDeLaDecision } from './revues-commun.ts'
import { evenementDecision, MOTIF_MAX } from './trace-decision.ts'

// Rouvrir une porte tranchée (UX-E35-P5, LLD parcours-portes-serveur § 2.4 et 4.7, Q2) : crée la décision qui remplacera celle qui a tranché la revue. Rien d'autre ne bouge :
// l'ancienne décision reste en vigueur, le budget et le cycle de validation sont intacts jusqu'au rendu de la nouvelle (`rendreDecisionRevue`).

export const EntreeRouvrirPorte = z.strictObject({
  decision: DecisionId,
  motif: z.string().trim().min(1).max(MOTIF_MAX).transform((t) => t.replaceAll(/\p{Cc}/gu, ' ').trim()),
})
export type EntreeRouvrirPorte = z.input<typeof EntreeRouvrirPorte>

const invalide = (e: z.ZodError): ErreurCommande => validation(e.issues[0]?.path.join('.') ?? '', e.issues[0]?.message ?? 'invalide')

/**
 * Crée la décision `porte` en brouillon qui remplace `decision` : titre, décideur, instance, portefeuille, options et lien `franchit` repris de l'ancienne (issue vide),
 * `optionRetenue` vide, lien `remplace`, motif, auteur et date en premier événement de la trace. Refus : rôle (architecte ou décideur), décision qui n'est pas une porte
 * rendue (`acceptee`), revue qui n'a pas été tranchée par cette décision (`revue_non_tranchee`), décision déjà ouverte pour la revue (`decision_deja_proposee`), motif manquant.
 */
export const rouvrirPorte =
  (deps: DepsEcriture) =>
  async (entree: EntreeRouvrirPorte): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeRouvrirPorte.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    const acces = autoriser(deps, 'rouvrirPorte', e.decision)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lue = await charger(deps.depot, e.decision, 'decision')
      if (!lue.ok) return lue
      const ancienne = lue.valeur
      const cible = await revueDeLaDecision(deps, ancienne)
      if (!cible.ok) return cible
      if (cible.valeur === null) return err(validation('decision', 'decision_sans_revue'))
      if (ancienne.statut !== 'acceptee') return err({ code: 'etat_incompatible', id: ancienne.id, statut: ancienne.statut })
      const { revue } = cible.valeur
      if (!revueTranchee(revue) || revue.decision !== ancienne.id) return err(validation('decision', 'revue_non_tranchee'))
      if (decisionOuverteDe(await decisionsDeRevue(deps, revue.id)) !== undefined) return err(validation('revue', 'decision_deja_proposee'))
      const franchit = ancienne.liens.find((l): l is Extract<Lien, { type: 'franchit' }> => l.type === 'franchit' && l.revue === revue.id)
      if (franchit === undefined) return err(validation('decision', 'decision_sans_revue'))
      const aujourdhui = deps.horloge.aujourdhui()
      const id = await prochainId(deps.depot, 'decision')
      const nouveau: Lien = { type: 'franchit', cible: franchit.cible, revue: revue.id, issue: null }
      const remplace: Lien = { type: 'remplace', cible: ancienne.id }
      const brouillon: Pick<Decision, 'statut'> = { statut: 'brouillon' }
      const ecrit = await creerAvecId(
        deps, id,
        {
          id, type: 'decision', typeDecision: 'porte', statut: 'brouillon', titre: ancienne.titre, decideur: ancienne.decideur, typeInstance: ancienne.typeInstance,
          portefeuille: ancienne.portefeuille,
          corps: [`## Réouverture de ${revue.id}`, '', `- Remplace : ${ancienne.id}`, `- Motif : ${e.motif}`, '', "Tant que cette décision n'est pas rendue, la décision remplacée reste en vigueur.", ''].join('\n'),
          options: ancienne.options, compteurOptions: ancienne.compteurOptions, liens: [nouveau, remplace],
          trace: [evenementDecision(brouillon, { date: aujourdhui, auteur }, { nature: 'transition', vers: 'brouillon', motif: e.motif })],
          creeLe: aujourdhui, creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

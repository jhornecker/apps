import { DecisionId, err, ok, TYPES_A_CRITERES, type Decision, type Lien, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { charger, creerAvecId, enEcriture, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { evenementDecision, MOTIF_MAX } from './trace-decision.ts'

// Rouvrir un ADR ou un arbitrage rendu (UX-E36 § 4.11) : crée la décision en brouillon qui le remplacera. L'ancienne reste en vigueur jusqu'au rendu de la nouvelle
// (même règle que `rouvrirPorte`) ; les écritures de l'ancienne ne sont pas défaites : la nouvelle écrit les siennes à son rendu. Les portes gardent `rouvrirPorte`.

export const EntreeRouvrirDecision = z.strictObject({
  decision: DecisionId,
  motif: z.string().trim().min(1).max(MOTIF_MAX).transform((t) => t.replaceAll(/\p{Cc}/gu, ' ').trim()),
})
export type EntreeRouvrirDecision = z.input<typeof EntreeRouvrirDecision>

/** Copie de l'ancienne décision en brouillon : titre, décideur, instance, portefeuille, options, critères et liens d'initiative repris ; option retenue vide ; lien `remplace`. */
export const rouvrirDecision =
  (deps: DepsEcriture) =>
  async (entree: EntreeRouvrirDecision): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeRouvrirDecision.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', lu.error.issues[0]?.message ?? 'invalide'))
    const e = lu.data
    const acces = autoriser(deps, 'rouvrirDecision', e.decision)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lue = await charger(deps.depot, e.decision, 'decision')
      if (!lue.ok) return lue
      const ancienne = lue.valeur
      if (!TYPES_A_CRITERES.includes(ancienne.typeDecision) || ancienne.liens.some((l) => l.type === 'franchit' && l.revue !== undefined)) return err(validation('decision', 'utiliser_rouvrir_porte'))
      if (ancienne.demandeBudgetaire !== null) return err(validation('decision', 'demande_non_reouvrable'))
      if (ancienne.statut !== 'acceptee') return err({ code: 'etat_incompatible', id: ancienne.id, statut: ancienne.statut })
      for (const d of await deps.depot.lister('decision')) {
        if (d.type === 'decision' && d.statut !== 'acceptee' && d.statut !== 'rejetee' && d.statut !== 'remplacee' && d.statut !== 'depreciee' && d.liens.some((l) => l.type === 'remplace' && l.cible === ancienne.id)) return err(validation('decision', 'reouverture_deja_ouverte'))
      }
      const aujourdhui = deps.horloge.aujourdhui()
      const id = await prochainId(deps.depot, 'decision')
      const reprises: Lien[] = ancienne.liens.filter((l) => l.type === 'decide_pour' || l.type === 'agit_sur')
      const remplace: Lien = { type: 'remplace', cible: ancienne.id }
      const brouillon: Pick<Decision, 'statut'> = { statut: 'brouillon' }
      const ecrit = await creerAvecId(
        deps, id,
        {
          id, type: 'decision', typeDecision: ancienne.typeDecision, statut: 'brouillon', titre: ancienne.titre, decideur: ancienne.decideur, typeInstance: ancienne.typeInstance,
          portefeuille: ancienne.portefeuille,
          corps: [`## Réouverture de ${ancienne.id}`, '', `- Remplace : ${ancienne.id}`, `- Motif : ${e.motif}`, '', "Tant que cette décision n'est pas rendue, la décision remplacée reste en vigueur.", ''].join('\n'),
          options: ancienne.options.map((o) => ({ ...o, recommandee: false })), compteurOptions: ancienne.compteurOptions, criteres: ancienne.criteres, compteurCriteres: ancienne.compteurCriteres,
          liens: [...reprises, remplace],
          trace: [evenementDecision(brouillon, { date: aujourdhui, auteur }, { nature: 'transition', vers: 'brouillon', motif: e.motif })],
          creeLe: aujourdhui, creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

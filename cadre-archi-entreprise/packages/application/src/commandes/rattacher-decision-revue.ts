import { DecisionId, err, ok, RevueIniId, revueTranchee, type Decision, type Lien, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type ErreurCommande } from './commun.ts'
import { decisionOuverteDe, decisionsDeRevue, peutAgirSurRevues, trouverRevue, revueDeLInitiative, type DepsRevues } from './revues-commun.ts'

// Rattacher une décision de porte à une revue (UX-E36 § 4.12, Q4) : une porte déjà créée sans revue (ancien modèle) se relie à la revue d'une initiative. Seulement une porte NON rendue ;
// la revue ne doit pas être tranchée ni avoir déjà une autre décision ouverte. Le code pose le lien `franchit { revue }` et l'option `O1` (la demande du projet) si elle manque.

export const EntreeRattacherDecisionRevue = z.strictObject({ decision: DecisionId, revue: RevueIniId })
export type EntreeRattacherDecisionRevue = z.input<typeof EntreeRattacherDecisionRevue>

export const rattacherDecisionRevue =
  (deps: DepsRevues) =>
  async (entree: EntreeRattacherDecisionRevue): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeRattacherDecisionRevue.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', lu.error.issues[0]?.message ?? 'invalide'))
    const e = lu.data
    const acces = autoriser(deps, 'rattacherDecisionRevue', e.decision)
    if (!acces.ok) return acces
    const u = acces.valeur
    const cible = revueDeLInitiative(e.revue, undefined)
    if (!cible.ok) return cible
    return enEcriture(async () => {
      const lue = await charger(deps.depot, e.decision, 'decision')
      if (!lue.ok) return lue
      const d = lue.valeur
      if (d.typeDecision !== 'porte') return err(validation('decision', 'rattachement_porte_seulement'))
      if (d.statut !== 'brouillon' && d.statut !== 'soumise') return err({ code: 'etat_incompatible', id: d.id, statut: d.statut })
      if (d.liens.some((l) => l.type === 'franchit' && l.revue !== undefined)) return err(validation('decision', 'deja_rattachee'))
      const ini = await charger(deps.depot, cible.valeur.initiative, 'initiative')
      if (!ini.ok) return ini
      if (!u.roles.includes('architecte') && !peutAgirSurRevues(ini.valeur, u)) {
        deps.journal.refus({ utilisateur: u.id, usecase: 'rattacherDecisionRevue', raison: 'role_insuffisant', objet: e.decision })
        return err({ code: 'non_autorise', usecase: 'rattacherDecisionRevue' })
      }
      // Hors architecte, la porte doit déjà viser cette initiative : un porteur ne rattache pas la porte d'une autre.
      if (!u.roles.includes('architecte') && !d.liens.some((l) => (l.type === 'franchit' || l.type === 'decide_pour') && l.cible === ini.valeur.id)) {
        deps.journal.refus({ utilisateur: u.id, usecase: 'rattacherDecisionRevue', raison: 'role_insuffisant', objet: e.decision })
        return err({ code: 'non_autorise', usecase: 'rattacherDecisionRevue' })
      }
      const trouvee = trouverRevue(ini.valeur, e.revue)
      if (!trouvee.ok) return trouvee
      if (revueTranchee(trouvee.valeur)) return err(validation('revue', 'revue_tranchee'))
      // Une porte de l'ancien modèle vise la même initiative : on ne la rattache pas à une autre.
      const ancien = d.liens.find((l): l is Extract<Lien, { type: 'franchit' }> => l.type === 'franchit')
      if (ancien !== undefined && ancien.cible !== ini.valeur.id) return err(validation('revue', 'revue_hors_initiative'))
      if (decisionOuverteDe(await decisionsDeRevue(deps, e.revue)) !== undefined) return err(validation('revue', 'decision_deja_proposee'))
      const franchit: Lien = { type: 'franchit', cible: ini.valeur.id, revue: e.revue, issue: null }
      const liens = [...d.liens.filter((l) => l.type !== 'franchit'), franchit]
      const options = d.options.some((o) => o.id === 'O1') ? d.options : [{ id: 'O1' as const, titre: 'Demande du projet', resume: '', recommandee: true, demande: null }, ...d.options]
      const compteurOptions = Math.max(d.compteurOptions, options.length)
      const ecrit = await enregistrer(deps, { ...d, liens, options, compteurOptions }, u.id, noteAction('rattacherDecisionRevue'))
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

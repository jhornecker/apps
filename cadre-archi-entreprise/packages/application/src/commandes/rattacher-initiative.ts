import { CodeParametre, DateSouhaitee, err, ok, type IniId, type Initiative, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, ecrireObjet, enEcriture, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'
import { contenuStable } from './empreinte.ts'
import { synchroniserInitiative, synchroniserPortefeuille } from './scenarios-sync.ts'

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']

/** Un champ absent reste inchangé ; `null` le vide. Un code inconnu du paramétrage est enregistré (c'est une alerte, jamais un refus). */
export type EntreeRattacherInitiative = {
  id: IniId
  portefeuille?: string | null | undefined
  origine?: string | null | undefined
  dateSouhaitee?: string | null | undefined
}

/**
 * Rattache une initiative à un portefeuille et une origine (RG-PF-01) et fixe sa date souhaitée. Changer de portefeuille est permis :
 * la version précédente part dans l'historique, et l'initiative sort des scénarios non archivés de l'ancien portefeuille (L4-E08). L'architecte rattache toute initiative ; un porteur,
 * les siennes tant qu'elles sont modifiables.
 */
export const rattacherInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeRattacherInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'rattacherInitiative', entree.id)
    if (!acces.ok) return acces
    const utilisateur = acces.valeur
    const champs: Record<string, string | null> = {}
    for (const [cle, valeur, schema] of [
      ['portefeuille', entree.portefeuille, CodeParametre],
      ['origine', entree.origine, CodeParametre],
      ['dateSouhaitee', entree.dateSouhaitee, DateSouhaitee],
    ] as const) {
      if (valeur === undefined) continue
      if (valeur !== null && !schema.safeParse(valeur).success) return err(validation(cle, 'valeur_invalide'))
      champs[cle] = valeur
    }
    if (Object.keys(champs).length === 0) return err(validation('', 'aucun_champ'))

    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'initiative')
      if (!lue.ok) return lue
      const initiative = lue.valeur
      if (!roleSurObjet(initiative, utilisateur)) {
        deps.journal.refus({ utilisateur: utilisateur.id, usecase: 'rattacherInitiative', raison: 'role_insuffisant', objet: entree.id })
        return err({ code: 'non_autorise', usecase: 'rattacherInitiative' })
      }
      const final = refuserSiFinal(initiative, FINALS)
      if (!final.ok) return final
      const prepare = await preparer(deps, { ...initiative, ...champs }, utilisateur.id)
      if (!prepare.ok) return prepare
      // Sans changement réel (après normalisation par le schéma) : rien n'est écrit, pas même une version d'historique.
      if (contenuStable(prepare.valeur) === contenuStable(initiative)) return ok(initiative)
      const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateur.id)
      if (!ecrit.ok) return ecrit
      // L4-E08 : elle sort des scénarios de l'ancien portefeuille et revient au bac du nouveau.
      const nouveau = ecrit.valeur as Initiative
      if (initiative.portefeuille !== null && initiative.portefeuille !== nouveau.portefeuille) await synchroniserPortefeuille(deps, utilisateur.id, initiative.id, initiative.portefeuille)
      // Date de démarrage : les placements des scénarios modifiables se décalent du même écart.
      await synchroniserInitiative(deps, utilisateur.id, initiative, nouveau)
      return ok(nouveau)
    })
  }

import {
  type TypeInstance,
  CHAMPS_CAPACITE, dureeDesLots, err, champsModifiables, champsModifiablesDansEtat, estModifiable, ok, TYPES_A_COMMANDE_DEDIEE, typeDepuisId, type Objet, type ObjetId, type Result, type TypeObjet,
} from '@cadre/domaine'
import { exigerBudget, exigerCapacite, typeInstancePermis } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { contenuStable, empreinteObjet } from './empreinte.ts'
import { synchroniserInitiative, synchroniserPortefeuille } from './scenarios-sync.ts'
import { charger, enEcriture, enregistrer, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/** Plafond du corps markdown d'un objet, en caractères. */
export const CORPS_MAX = 100_000

/**
* Qui peut modifier cet objet : l'architecte, toujours ; un porteur, seulement ses initiatives (il en est le `porteur` ou le
 * créateur) tant qu'elles sont en brouillon, qualification ou instruction. Les autres rôles ne modifient rien par cette commande.
 */
/** États d'une initiative où son porteur peut encore la modifier : après l'arbitrage, seul l'architecte intervient. */
const ETATS_PORTEUR: ReadonlySet<string> = new Set(['brouillon', 'en_qualification', 'en_instruction'])

export const roleSurObjet = (objet: Objet, utilisateur: Utilisateur): boolean => {
  if (utilisateur.roles.includes('architecte')) return true
  // Un scénario n'a pas de propriétaire individuel (le propriétaire d'un portefeuille est un libellé) : le porteur modifie le texte des brouillons et des soumis.
  if (utilisateur.roles.includes('porteur') && objet.type === 'scenario') return objet.statut === 'brouillon' || objet.statut === 'soumis'
  return (
    utilisateur.roles.includes('porteur') &&
    objet.type === 'initiative' &&
    ETATS_PORTEUR.has(objet.statut) &&
    (objet.porteur === utilisateur.id || objet.creePar === utilisateur.id)
  )
}

/**
 * Champs modifiables **pour cet utilisateur et dans l'état actuel** de l'objet : vide si rien n'est permis (rôle,
 * propriété, statut final). Pure ; partagée avec `LireFiche`, qui la rend au front. Pour `regle` et `application`, la liste est
 * celle du formulaire : l'écriture passe par leurs commandes dédiées, qui contrôlent le rôle (architecte).
 */
export const champsModifiablesPour = (objet: Objet, utilisateur: Utilisateur): readonly string[] =>
  roleSurObjet(objet, utilisateur) ? champsModifiablesDansEtat(objet.type, objet.statut) : []


/**
 * Modifie à la main les champs d'un objet, dans la limite de la liste blanche de son type. Rien n'est écrit si un champ
 * n'est pas modifiable ou si une valeur est invalide ; sans changement réel, l'objet est rendu tel quel (pas de version
 * d'historique). Le type vient de l'ID, jamais de l'entrée.
 */
export const modifierObjet =
  (deps: DepsEcriture) =>
  async (entree: {
    id: ObjetId
    champs: Readonly<Record<string, unknown>>
    /** Empreinte lue avec la fiche : si l'objet a changé depuis, la modification est refusée (`conflit_modification`). */
    empreinte?: string | undefined
  }): Promise<Result<Objet, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierObjet', entree.id)
    if (!acces.ok) return acces
    const utilisateur = acces.valeur
    const type: TypeObjet | null = typeDepuisId(entree.id)
    if (type === null) return err(validation('id', 'id_invalide'))
    if (TYPES_A_COMMANDE_DEDIEE.includes(type)) return err(validation('type', 'modifier_par_commande_dediee'))

    const noms = Object.keys(entree.champs)
    if (noms.length === 0) return err(validation('', 'aucun_champ'))
    const permis = new Set(champsModifiables(type))
    for (const nom of noms) if (!permis.has(nom)) return err(validation(nom, 'champ_non_modifiable'))
    // Les champs de l'extension Capacité n'existent pas tant qu'elle est inactive (RG-CAP-05).
    if (noms.some((n) => (CHAMPS_CAPACITE as readonly string[]).includes(n))) {
      const active = exigerCapacite(deps)
      if (!active.ok) return active
    }
    // L'exercice n'existe pas tant que l'extension Budget est inactive (UX-E04-F01).
    if (type === 'exercice') {
      const budget = exigerBudget(deps)
      if (!budget.ok) return budget
    }
    const corps = entree.champs['corps']
    if (typeof corps === 'string' && corps.length > CORPS_MAX) return err(validation('corps', 'trop_long'))

    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, type)
      if (!lu.ok) return lu
      const objet = lu.valeur as Objet
      if (!roleSurObjet(objet, utilisateur)) {
        deps.journal.refus({ utilisateur: utilisateur.id, usecase: 'modifierObjet', raison: 'role_insuffisant', objet: entree.id })
        return err({ code: 'non_autorise', usecase: 'modifierObjet' })
      }
      if (!estModifiable(type, objet.statut)) return err({ code: 'etat_incompatible', id: objet.id, statut: objet.statut })
      // Un ADR décidé : le texte seulement. Un champ interdit dans cet état est refusé comme un champ hors liste blanche.
      const permisIci = new Set(champsModifiablesDansEtat(type, objet.statut))
      for (const nom of noms) if (!permisIci.has(nom)) return err(validation(nom, 'champ_non_modifiable'))
      // La taille d'une initiative à lots ne descend pas sous la somme de leurs durées (elle peut la dépasser : reste à découper).
      if (objet.type === 'initiative' && noms.includes('dureeTrimestres')) {
        const minimum = dureeDesLots(objet.lots)
        const voulu = entree.champs['dureeTrimestres']
        if (minimum !== null && (typeof voulu !== 'number' || voulu < minimum)) return err(validation('dureeTrimestres', 'inferieure_aux_lots'))
      }
      if (entree.empreinte !== undefined && entree.empreinte !== empreinteObjet(objet)) return err({ code: 'conflit_modification', id: objet.id })

      const fusion = { ...objet, ...entree.champs }
      // RG-DEC-02 : on ne change pas une instance ou une décision vers un type réservé à une extension inactive.
      const typeInstance: unknown = (fusion as Record<string, unknown>)['typeInstance']
      if (objet.type === 'instance' && typeof typeInstance === 'string') {
        const permis = typeInstancePermis(deps, typeInstance as TypeInstance)
        if (!permis.ok) return permis
      }
      // Un ADR proposé ou décidé garde son texte (même règle que `soumettreDecision`) : on ne le vide pas par la modification.
      if (objet.type === 'decision' && objet.statut !== 'brouillon' && typeof entree.champs['corps'] === 'string' && entree.champs['corps'].trim() === '') return err(validation('corps', 'decision_sans_texte'))
      const prepare = await preparer(deps, fusion, utilisateur.id)
      if (!prepare.ok) return prepare
      // Sans changement réel (comparaison après normalisation par le schéma) : rien n'est écrit, pas même une version d'historique.
      if (contenuStable(prepare.valeur) === contenuStable(objet)) return ok(objet)
      const ecrit = await enregistrer(deps, fusion, utilisateur.id)
      // L4-E08 : une initiative qui change de portefeuille sort des scénarios de l'ancien.
      if (ecrit.ok && objet.type === 'initiative' && objet.portefeuille !== null && ecrit.valeur.type === 'initiative' && ecrit.valeur.portefeuille !== objet.portefeuille) {
        await synchroniserPortefeuille(deps, utilisateur.id, objet.id, objet.portefeuille)
      }
      // Date de démarrage ou taille : les placements des scénarios suivent.
      if (ecrit.ok && objet.type === 'initiative' && ecrit.valeur.type === 'initiative') await synchroniserInitiative(deps, utilisateur.id, objet, ecrit.valeur)
      return ecrit
    })
  }

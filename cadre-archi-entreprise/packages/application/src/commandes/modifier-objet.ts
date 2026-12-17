import {
  type TypeInstance,
  CHAMPS_CAPACITE, CHAMPS_INITIATIVE_REMPLACES, completudeInitiative, err, champsModifiables, champsModifiablesDansEtat, estModifiable, ok, TYPES_A_COMMANDE_DEDIEE, typeDepuisId, type Initiative, type Objet, type ObjetId, type Result, type TypeObjet,
  estPersonneDesignee,
} from '@cadre/domaine'
import { exigerBudget, exigerCapacite, typeInstancePermis } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { contenuStable, empreinteObjet } from './empreinte.ts'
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
  // UX-E16 : une NC du comité de mise en production ne change que par ses commandes (`requalifierNc`, `leverNcComite`, responsable de la production) :
  // ni sa source, ni sa gravité, ni son lien `concerne` ne se touchent par les commandes génériques (sinon le blocage se contournerait).
  if (objet.type === 'nc' && objet.source === 'comite_mep') return false
  if (utilisateur.roles.includes('architecte')) return true
  return (
    utilisateur.roles.includes('porteur') &&
    objet.type === 'initiative' &&
    ETATS_PORTEUR.has(objet.statut) &&
    (estPersonneDesignee(objet.porteur, utilisateur.id, utilisateur.idAnnuaire) || objet.creePar === utilisateur.id)
  )
}

/**
 * Champs modifiables **pour cet utilisateur et dans l'état actuel** de l'objet : vide si rien n'est permis (rôle,
 * propriété, statut final). Pure ; partagée avec `LireFiche`, qui la rend au front. Pour `regle` et `application`, la liste est
 * celle du formulaire : l'écriture passe par leurs commandes dédiées, qui contrôlent le rôle (architecte).
 */
export const champsModifiablesPour = (objet: Objet, utilisateur: Utilisateur): readonly string[] => {
  if (suiviNcComite(objet, utilisateur)) return champsModifiablesDansEtat(objet.type, objet.statut).filter((c) => CHAMPS_SUIVI_NC_COMITE.has(c))
  return roleSurObjet(objet, utilisateur) ? champsModifiablesDansEtat(objet.type, objet.statut) : []
}

/**
 * 5e passe Haiku, C11 : une NC ouverte par le comité de mise en production naît sans responsable ni échéance. L'architecte peut en fixer le suivi
 * (responsable, échéance, description, étiquettes) ; source, gravité, titre et lien `concerne` restent aux commandes du comité.
 */
const CHAMPS_SUIVI_NC_COMITE: ReadonlySet<string> = new Set(['responsable', 'echeance', 'corps', 'tags'])
const suiviNcComite = (objet: Objet, utilisateur: Utilisateur): boolean =>
  objet.type === 'nc' && objet.source === 'comite_mep' && utilisateur.roles.includes('architecte')


/** Détail du refus d'un champ hors liste blanche ; pour un champ retiré de l'initiative, l'opération qui le remplace (UX-E20-F06, LLD fiche-initiative-serveur § 2.6). */
const refusChamp = (type: TypeObjet, nom: string): string => {
  const remplacant = type === 'initiative' ? CHAMPS_INITIATIVE_REMPLACES[nom] : undefined
  return remplacant === undefined ? 'champ_non_modifiable' : remplacant === null ? 'champ_non_modifiable:champ_calcule' : `champ_non_modifiable:${remplacant}`
}

type EntreeModification = { id: ObjetId; champs: Readonly<Record<string, unknown>>; empreinte?: string | undefined }

/** Refus sur l'objet lu : rôle, état modifiable, champs permis dans cet état, taille d'une initiative à lots, empreinte, source réservée au comité. */
const controlerObjetLu = (deps: DepsEcriture, objet: Objet, utilisateur: Utilisateur, entree: EntreeModification, noms: readonly string[]): ErreurCommande | null => {
  if (suiviNcComite(objet, utilisateur)) {
    if (!estModifiable(objet.type, objet.statut)) return { code: 'etat_incompatible', id: objet.id, statut: objet.statut }
    for (const nom of noms) if (!CHAMPS_SUIVI_NC_COMITE.has(nom)) return validation(nom, 'champ_non_modifiable')
    if (entree.empreinte !== undefined && entree.empreinte !== empreinteObjet(objet)) return { code: 'conflit_modification', id: objet.id }
    return null
  }
  if (!roleSurObjet(objet, utilisateur)) {
    deps.journal.refus({ utilisateur: utilisateur.id, usecase: 'modifierObjet', raison: 'role_insuffisant', objet: entree.id })
    return { code: 'non_autorise', usecase: 'modifierObjet' }
  }
  if (!estModifiable(objet.type, objet.statut)) return { code: 'etat_incompatible', id: objet.id, statut: objet.statut }
  // Un ADR décidé : le texte seulement. Un champ interdit dans cet état est refusé comme un champ hors liste blanche.
  const permisIci = new Set(champsModifiablesDansEtat(objet.type, objet.statut))
  for (const nom of noms) if (!permisIci.has(nom)) return validation(nom, 'champ_non_modifiable')
  if (entree.empreinte !== undefined && entree.empreinte !== empreinteObjet(objet)) return { code: 'conflit_modification', id: objet.id }
  // UX-E16 : la source `comite_mep` est posée par les commandes du comité seulement.
  if (objet.type === 'nc' && entree.champs['source'] === 'comite_mep') return validation('source', 'source_reservee_au_comite')
  return null
}

/** Refus sur l'objet fusionné : type d'instance réservé à une extension inactive (RG-DEC-02), ADR proposé ou décidé qu'on viderait de son texte. */
const controlerFusion = (deps: DepsEcriture, objet: Objet, champs: Readonly<Record<string, unknown>>, fusion: object): ErreurCommande | null => {
  const typeInstance: unknown = (fusion as Record<string, unknown>)['typeInstance']
  if (objet.type === 'instance' && typeof typeInstance === 'string') {
    const permis = typeInstancePermis(deps, typeInstance as TypeInstance)
    if (!permis.ok) return permis.erreur
  }
  // Un ADR proposé ou décidé garde son texte (même règle que `soumettreDecision`) : on ne le vide pas par la modification.
  if (objet.type === 'decision' && objet.statut !== 'brouillon' && typeof champs['corps'] === 'string' && champs['corps'].trim() === '') return validation('corps', 'decision_sans_texte')
  return null
}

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
    for (const nom of noms) if (!permis.has(nom)) return err(validation(nom, refusChamp(type, nom)))
    // `valeur.cout` : la valeur reste modifiable, pas le coût (il passe par le budget).
    const valeurEntree = entree.champs['valeur']
    if (type === 'initiative' && typeof valeurEntree === 'object' && valeurEntree !== null && 'cout' in valeurEntree) return err(validation('valeur.cout', refusChamp(type, 'valeur.cout')))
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
      const refus = controlerObjetLu(deps, objet, utilisateur, entree, noms)
      if (refus !== null) return err(refus)
      // Q4 (LLD fiche-initiative-serveur § 2.5) : le sponsor et la catégorie répondent à deux questions de qualification ; la complétude rangée les suit.
      const touchees = objet.type === 'initiative' && (noms.includes('sponsor') || noms.includes('categorie'))
      const fusion = touchees ? { ...objet, ...entree.champs, completude: completudeInitiative({ ...objet, ...entree.champs } as Initiative) } : { ...objet, ...entree.champs }
      const refusFusion = controlerFusion(deps, objet, entree.champs, fusion)
      if (refusFusion !== null) return err(refusFusion)
      const prepare = await preparer(deps, fusion, utilisateur.id)
      if (!prepare.ok) return prepare
      // Sans changement réel (comparaison après normalisation par le schéma) : rien n'est écrit, pas même une version d'historique.
      if (contenuStable(prepare.valeur) === contenuStable(objet)) return ok(objet)
      return enregistrer(deps, fusion, utilisateur.id)
    })
  }

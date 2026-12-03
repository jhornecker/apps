import { alertesRattachement, err, InstanceId, objetVisible, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type AlerteRattachement, type IniId, type Result } from '@cadre/domaine'
import type { EtatParametragePortefeuilles, LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, extensionsActives } from '../extensions.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import type { DepsRequete } from './commun.ts'

export type DepsPortefeuilles = DepsRequete & { portefeuilles?: LecteurParametragePortefeuilles | undefined }

const DEFAUT = async (): Promise<EtatParametragePortefeuilles> => ({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null, source: 'defaut' })

/** Instance d'un portefeuille résolue en objet : son ID et son libellé. Texte libre, ID inconnu ou objet masqué : `null` (le texte reste affiché). */
export type LienInstance = { readonly id: InstanceId; readonly titre: string }

const resoudreInstance = async (deps: DepsPortefeuilles, valeur: string | null): Promise<LienInstance | null> => {
  const id = InstanceId.safeParse(valeur)
  if (!id.success) return null
  const objet = await deps.index.lire(id.data)
  if (objet?.type !== 'instance' || !objetVisible(objet, extensionsActives(deps))) return null
  return { id: objet.id, titre: objet.titre }
}

/**
 * Paramétrage des portefeuilles et des origines (le fichier, le dernier valide ou le défaut). Aucun champ de l'extension Capacité.
 * L'instance d'un portefeuille (texte dans le fichier) est résolue en lien vers l'objet instance quand c'est un ID connu (L4-E07).
 */
export const lirePortefeuilles =
  (deps: DepsPortefeuilles) =>
  async () => {
    const acces = autoriser(deps, 'lirePortefeuilles')
    if (!acces.ok) return acces
    const etat = await (deps.portefeuilles?.lire() ?? DEFAUT())
    const p = etat.parametrage
    // Extension Budget : exercice, coût du j·h et enveloppes ne sortent que si elle est active et que le rôle a la permission `lireBudget` (aucune trace sinon).
    const budget = budgetActif(deps) && acces.valeur.roles.some((r) => PERMISSIONS.lireBudget.includes(r))
    return ok({
      origines: p.origines,
      // Les champs de l'extension Capacité (enveloppe, gabarits, accompagnement) n'en sortent jamais : `lireParametresCapacite` les porte.
      portefeuilles: await Promise.all(p.portefeuilles.map(async (x) => ({ code: x.code, libelle: x.libelle, proprietaire: x.proprietaire, instance: x.instance, plafondP1: x.plafondP1, instanceLien: await resoudreInstance(deps, x.instance), ...(budget ? { coutJourSquad: x.coutJourSquad, enveloppes: x.enveloppes } : {}) }))),
      unitePlanification: p.unitePlanification,
      horizonMois: p.horizonMois,
      ...(budget ? { budget: p.budget } : {}),
      erreur: etat.erreur,
      source: etat.source,
    })
  }

/** Alertes de rattachement d'une initiative (RG-PF-01) : « à rattacher » ou code inconnu. Jamais bloquantes. */
export const alertesInitiative =
  (deps: DepsPortefeuilles) =>
  async (entree: { id: IniId }): Promise<Result<{ alertes: readonly AlerteRattachement[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'alertesInitiative', entree.id)
    if (!acces.ok) return acces
    const objet = await deps.index.lire(entree.id)
    if (objet?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const etat = await (deps.portefeuilles?.lire() ?? DEFAUT())
    return ok({ alertes: alertesRattachement(objet, etat.parametrage) })
  }

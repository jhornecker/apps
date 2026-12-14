import { EntreeModifierParametrageIdees, err, ideesAExpirer, ok, REGLAGES_IDEES_BORNES, type IdeId, type Idee, type ReglagesIdees, type Result } from '@cadre/domaine'
import { charger, ecrireObjet, enEcriture, enregistrer, noteAction, validation, type ErreurCommande } from './commun.ts'
import { archivee, estIncorporee, noterPersonne, reactionsOu, reglagesIdees, type DepsIdeation } from '../ideation/commun.ts'
import type { EtatParametrageIdees } from '../ports/parametrage-idees.ts'
import { autoriser } from '../securite/autoriser.ts'

// Ménage et durée de vie des idées (UX-E17-F06, LLD docs/lld/ideation.md § 5 bis). Tout est réservé à l'architecte, contrôlé ici : ni la route ni le front ne décident.

/**
 * Archive une idée (une seule par appel : l'archivage groupé est retiré, décision du porteur du 12 déc., TECH-E02-F08), motif facultatif. Un identifiant inconnu
 * n'archive rien ; une idée déjà archivée est ignorée. La forme `ids` (liste d'un élément) est gardée pour ne pas casser l'appel du front.
 */
export const archiverIdees =
  (deps: DepsIdeation) =>
  async (entree: { ids: readonly IdeId[]; motif?: string | undefined }): Promise<Result<{ archivees: readonly IdeId[]; ignorees: readonly IdeId[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'archiverIdees')
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const ids = [...new Set(entree.ids)]
    if (ids.length !== 1) return err(validation('ids', 'hors_bornes'))
    const motif = entree.motif?.trim() ?? ''
    if (motif.length > 500) return err(validation('motif', 'trop_long'))
    return enEcriture(async () => {
      const lues: Idee[] = []
      for (const id of ids) {
        const lue = await charger(deps.depot, id, 'idee')
        if (!lue.ok) return lue
        lues.push(lue.valeur)
      }
      const jour = deps.horloge.aujourdhui()
      const archivees: IdeId[] = []
      const ignorees: IdeId[] = []
      for (const idee of lues) {
        if (idee.statut === 'archivee') {
          ignorees.push(idee.id)
          continue
        }
        const ecrit = await enregistrer(deps, archivee(idee, 'manuel', acces.valeur.id, jour), acces.valeur.id, noteAction('archiverIdees', motif === '' ? {} : { motif }))
        if (!ecrit.ok) return ecrit
        archivees.push(idee.id)
      }
      return ok({ archivees, ignorees })
    })
  }

/**
 * Restaure une idée archivée : retour au statut d'avant, `archive` vidé. Une idée qui repart à l'étude reçoit une durée de vie neuve : `repriseLe` est posé au jour de
 * la restauration et l'échéance compte depuis lui.
 */
export const restaurerIdee =
  (deps: DepsIdeation) =>
  async (entree: { id: IdeId }): Promise<Result<{ id: IdeId; statut: Idee['statut'] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'restaurerIdee', entree.id)
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'idee')
      if (!lue.ok) return lue
      const idee = lue.valeur
      // Une idée archivée par fusion ne se restaure pas : on annule la fusion (UX-E24).
      if (idee.statut !== 'archivee' || idee.archive === null || idee.archive.motif === 'fusion') return err(validation('statut', 'statut_invalide'))
      const statut = idee.archive.statutAvant
      const ecrit = await enregistrer(deps, { ...idee, statut, archive: null, repriseLe: statut === 'a_l_etude' ? deps.horloge.aujourdhui() : idee.repriseLe }, acces.valeur.id, noteAction('restaurerIdee'))
      return ecrit.ok ? ok({ id: idee.id, statut }) : ecrit
    })
  }

/**
 * Supprime une idée (suppression logique : le fichier passe dans `_corbeille/`, son historique reste), motif obligatoire. Ses réactions sont retirées. Refusée pour une
 * idée incorporée (`idee_incorporee`) : l'initiative la cite, l'archivage convient. Le motif est gardé dans l'historique de la fiche (une dernière écriture porte la note),
 * jamais dans un journal avec le contenu.
 */
export const supprimerIdee =
  (deps: DepsIdeation) =>
  async (entree: { id: IdeId; motif: string }): Promise<Result<{ id: IdeId }, ErreurCommande>> => {
    const acces = autoriser(deps, 'supprimerIdee', entree.id)
    if (!acces.ok) return acces
    const motif = entree.motif.trim()
    if (motif === '') return err(validation('motif', 'motif_requis'))
    if (motif.length > 500) return err(validation('motif', 'trop_long'))
    const reactions = reactionsOu(deps)
    if (!reactions.ok) return reactions
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'idee')
      if (!lue.ok) return lue
      const idee = lue.valeur
      if (estIncorporee(idee)) return err(validation('statut', 'idee_incorporee'))
      const note = await ecrireObjet(deps, idee, acces.valeur.id, noteAction('supprimerIdee', { motif }))
      if (!note.ok) return note
      const supprimee = await deps.depot.supprimer(idee.id, acces.valeur.id)
      if (!supprimee.ok) return supprimee
      await deps.index.retirer(idee.id)
      const retirees = await reactions.valeur.retirerIdee(idee.id)
      if (!retirees.ok) return retirees
      return ok({ id: idee.id })
    })
  }

/** Passage quotidien du planificateur (identité `systeme`) : archive les idées à l'étude dont l'échéance est passée (`archive.motif = expiration`). Idempotent. */
export const expirerIdees =
  (deps: DepsIdeation) =>
  async (): Promise<Result<{ archivees: readonly IdeId[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'expirerIdees')
    if (!acces.ok) return acces
    const reglages = await reglagesIdees(deps)
    if (reglages.dureeVieJours === 0) return ok({ archivees: [] })
    return enEcriture(async () => {
      const jour = deps.horloge.aujourdhui()
      const aArchiver = ideesAExpirer((await deps.depot.lister('idee')).filter((o): o is Idee => o.type === 'idee'), reglages, jour)
      const archivees: IdeId[] = []
      for (const idee of aArchiver) {
        const ecrit = await enregistrer(deps, archivee(idee, 'expiration', acces.valeur.id, jour), acces.valeur.id, noteAction('expirerIdees'))
        if (!ecrit.ok) return ecrit
        archivees.push(idee.id)
      }
      return ok({ archivees })
    })
  }

/** Lit les réglages (architecte) : valeurs, source et erreur éventuelle du fichier. */
export const lireParametrageIdees =
  (deps: DepsIdeation) =>
  async (): Promise<Result<EtatParametrageIdees & { readonly bornes: typeof REGLAGES_IDEES_BORNES }, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireParametrageIdees')
    if (!acces.ok) return acces
    if (deps.parametrageIdees === undefined) return err(validation('parametrageIdees', 'parametrage_indisponible'))
    return ok({ ...(await deps.parametrageIdees.lire()), bornes: REGLAGES_IDEES_BORNES })
  }

/** Règle la durée de vie et le rappel (architecte). Ne fait rien expirer d'un coup : le passage suivant du planificateur applique le nouveau réglage. */
export const modifierParametrageIdees =
  (deps: DepsIdeation) =>
  async (entree: unknown): Promise<Result<ReglagesIdees, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierParametrageIdees')
    if (!acces.ok) return acces
    const lu = EntreeModifierParametrageIdees.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'hors_bornes'))
    if (deps.parametrageIdees === undefined) return err(validation('parametrageIdees', 'parametrage_indisponible'))
    const ecrit = await deps.parametrageIdees.ecrire(lu.data)
    return ecrit.ok ? ok(ecrit.valeur) : err(ecrit.erreur)
  }

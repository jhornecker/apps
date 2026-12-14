import { BORNES_DONNEE_MAITRE, CLE_DONNEE, err, estModifiable, ok, type Circulation, type DonneeMaitre, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { chargerDonnee, exigerArchitecture, refusTitrePris, toutesLesDonnees } from './donnees-maitres-commun.ts'

export type EntreeModifierDonneeMaitre = { id: string; titre?: string | undefined; domaine?: string | undefined; description?: string | undefined; resume?: string | undefined }

/** La boîte centrale porte le nom de la donnée (même écriture). */
const renommee = (c: Circulation, titre: string): Circulation => ({ ...c, elements: c.elements.map((e) => (e.cle === CLE_DONNEE ? { ...e, nom: titre } : e)) })

const borne = (valeur: string | undefined, chemin: string, min: number, max: number): ErreurCommande | null =>
  valeur !== undefined && (valeur.trim().length < min || valeur.trim().length > max) ? validation(chemin, 'valeur_invalide') : null

/**
 * Modifie le titre, le domaine, la description ou le résumé d'une donnée active (UX-E23, § 3.2) : architecte, extension Architecture. Un nouveau titre
 * reste unique parmi les actives et renomme la boîte centrale des deux graphes. Le graphe passe par `enregistrerCirculation`. Sans changement, rien n'est écrit.
 */
export const modifierDonneeMaitre =
  (deps: DepsEcriture) =>
  async (entree: EntreeModifierDonneeMaitre): Promise<Result<{ id: DonneeMaitre['id'] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierDonneeMaitre', entree.id)
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    if (entree.titre === undefined && entree.domaine === undefined && entree.description === undefined && entree.resume === undefined) return err(validation('', 'aucun_champ'))
    const invalide =
      borne(entree.titre, 'titre', 1, BORNES_DONNEE_MAITRE.titreMax) ?? borne(entree.domaine, 'domaine', 1, BORNES_DONNEE_MAITRE.domaineMax) ??
      borne(entree.description, 'description', 0, BORNES_DONNEE_MAITRE.descriptionMax) ?? borne(entree.resume, 'resume', 0, BORNES_DONNEE_MAITRE.resumeMax)
    if (invalide !== null) return err(invalide)
    return enEcriture(async () => {
      const lu = await chargerDonnee(deps.depot, entree.id)
      if (!lu.ok) return lu
      const donnee = lu.valeur
      if (!estModifiable('donnee_maitre', donnee.statut)) return err({ code: 'etat_incompatible', id: donnee.id, statut: donnee.statut })
      const titre = entree.titre?.trim() ?? donnee.titre
      if (titre !== donnee.titre) {
        const pris = refusTitrePris(await toutesLesDonnees(deps.depot), titre, donnee.id)
        if (pris !== null) return err(pris)
      }
      const modifiee: DonneeMaitre = {
        ...donnee, titre, domaine: entree.domaine?.trim() ?? donnee.domaine, description: entree.description?.trim() ?? donnee.description, resume: entree.resume?.trim() ?? donnee.resume,
        circulation: renommee(donnee.circulation, titre), circulationCible: donnee.circulationCible === null ? null : renommee(donnee.circulationCible, titre),
      }
      if (JSON.stringify(modifiee) === JSON.stringify(donnee)) return ok({ id: donnee.id })
      const ecrit = await enregistrer(deps, modifiee, acces.valeur.id, noteAction('modifierDonneeMaitre'))
      return ecrit.ok ? ok({ id: donnee.id }) : ecrit
    })
  }

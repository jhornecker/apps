import { err, statutsDirects, typeDepuisId, verifierPassageInitiative, verifierTransition, type Initiative, type Objet, type ObjetId, type Result } from '@cadre/domaine'
import type { ResumeObjet } from '../ports/index-objets.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { empreinteObjet } from './empreinte.ts'
import { adrsCourants, charger, enEcriture, enregistrer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/** Statuts que **cet utilisateur** peut choisir d'un clic sur cet objet, dans son état actuel (architecte seulement). Pure ; rendue par `LireFiche`. */
export const statutsAtteignablesPour = (objet: Objet, utilisateur: Utilisateur): readonly string[] =>
  utilisateur.roles.includes('architecte') ? statutsDirects(objet.type, objet.statut) : []

/** Un résumé d'objet (liste, cible ou source d'un lien) avec les statuts que cet utilisateur peut choisir d'un clic sur sa pastille. */
export type ResumeModifiable = ResumeObjet & { readonly statutsAtteignables: readonly string[] }
export const avecStatutsAtteignables = (r: ResumeObjet, utilisateur: Utilisateur): ResumeModifiable => ({
  ...r,
  statutsAtteignables: utilisateur.roles.includes('architecte') ? statutsDirects(r.type, r.statut) : [],
})

export type EntreeChangerStatut = { id: ObjetId; vers: string; empreinte?: string | undefined }

/**
 * Change le statut d'un objet vers l'un de ses statuts directs (`statutsDirects`) : transition du cycle de vie, règles de
 * cohérence du domaine (initiative décidée sans ADR bloquant non tranché, NC en remédiation avec un gap…), historique conservé.
 * Les statuts qui relèvent d'une décision, d'une dérogation ou de la séance gardent leurs commandes dédiées.
 */
export const changerStatut =
  (deps: DepsEcriture) =>
  async (entree: EntreeChangerStatut): Promise<Result<Objet, ErreurCommande>> => {
    const acces = autoriser(deps, 'changerStatut', entree.id)
    if (!acces.ok) return acces
    const type = typeDepuisId(entree.id)
    if (type === null) return err(validation('id', 'id_invalide'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, type)
      if (!lu.ok) return lu
      const objet = lu.valeur as Objet
      if (entree.empreinte !== undefined && entree.empreinte !== empreinteObjet(objet)) return err({ code: 'conflit_modification', id: objet.id })
      if (!statutsDirects(type, objet.statut).includes(entree.vers)) return err(validation('vers', 'statut_non_direct'))
      const passage =
        objet.type === 'initiative'
          ? verifierPassageInitiative(objet as Initiative, entree.vers as Initiative['statut'], { adrs: await adrsCourants(deps.depot) })
          : verifierTransition(type, objet.statut as never, entree.vers as never)
      if (!passage.ok) return passage
      // Un ADR n'est proposé qu'avec un texte (même règle que `proposerAdr`).
      if (objet.type === 'adr' && entree.vers === 'propose' && objet.corps.trim() === '') return err(validation('corps', 'adr_sans_texte'))
      return enregistrer(deps, { ...objet, statut: entree.vers }, acces.valeur.id)
    })
  }

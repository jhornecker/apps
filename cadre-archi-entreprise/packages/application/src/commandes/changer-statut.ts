import { err, ok, statutsDirects, typeDepuisId, verifierPassageInitiative, verifierTransition, type Adr, type Initiative, type Objet, type ObjetId, type Result } from '@cadre/domaine'
import type { ResumeObjet } from '../ports/index-objets.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { empreinteObjet } from './empreinte.ts'
import { evenementAdr, motifValide } from './trace-adr.ts'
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

export type EntreeChangerStatut = { id: ObjetId; vers: string; empreinte?: string | undefined; /** Obligatoire pour un ADR qui revient en brouillon ou est déprécié ; tracé dans l'ADR. */ motif?: string | undefined }

/** Transitions d'ADR qui exigent un motif (elles défont ou retirent une décision). */
export const motifRequisPourAdr = (de: string, vers: string): boolean => (de === 'propose' && vers === 'brouillon') || (de === 'accepte' && vers === 'deprecie')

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
      if (objet.type === 'adr' && entree.vers === 'deprecie') {
        // Déprécier un ADR qui accepte une NC la laisserait « acceptée » sans ADR acceptant : on le refuse tant qu'elle en dépend.
        for (const l of objet.liens) {
          if (l.type !== 'accepte') continue
          const nc = await deps.depot.lire(l.cible)
          if (nc.ok && nc.valeur.statut === 'acceptee') return err(validation('statut', 'nc_acceptee_dependante'))
        }
      }
      if (objet.type === 'adr') {
        const motif = motifRequisPourAdr(objet.statut, entree.vers) ? motifValide(entree.motif) : ok((entree.motif ?? '').trim())
        if (!motif.ok) return motif
        const evt = evenementAdr(objet, { date: deps.horloge.aujourdhui(), auteur: acces.valeur.id }, { nature: 'transition', vers: entree.vers as Adr['statut'], motif: motif.valeur })
        return enregistrer(deps, { ...objet, statut: entree.vers, trace: [...objet.trace, evt] }, acces.valeur.id)
      }
      return enregistrer(deps, { ...objet, statut: entree.vers }, acces.valeur.id)
    })
  }

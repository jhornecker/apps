import { err, ok, statutsDirects, typeDepuisId, verifierPassageInitiative, verifierTransition, type Decision, type Initiative, type Objet, type ObjetId, type Result } from '@cadre/domaine'
import type { ResumeObjet } from '../ports/index-objets.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { empreinteObjet } from './empreinte.ts'
import { evenementDecision, motifValide } from './trace-decision.ts'
import { adrsCourants, charger, enEcriture, enregistrer, inscriptionProchaineSeance, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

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
export const motifRequisPourAdr = (de: string, vers: string): boolean => (de === 'soumise' && vers === 'brouillon') || (de === 'acceptee' && vers === 'depreciee')

/** RG-ENJ-06 : un enjeu stratégique ne s'abandonne pas tant que des opérationnels actifs lui répondent. */
const refusAbandonEnjeu = async (deps: DepsEcriture, objet: Extract<Objet, { type: 'enjeu' }>): Promise<ErreurCommande | null> => {
  const encore = (await deps.depot.lister('enjeu')).filter((o) => o.type === 'enjeu' && o.statut !== 'abandonne' && o.liens.some((l) => l.type === 'repond_a' && l.cible === objet.id))
  return encore.length > 0 ? { code: 'strategique_avec_operationnels', id: objet.id, operationnels: encore.map((o) => o.id) } : null
}

/** Déprécier un ADR qui accepte une NC la laisserait « acceptée » sans ADR acceptant : on le refuse tant qu'elle en dépend. */
const refusDepreciation = async (deps: DepsEcriture, objet: Decision): Promise<ErreurCommande | null> => {
  for (const l of objet.liens) {
    if (l.type !== 'accepte') continue
    const nc = await deps.depot.lire(l.cible)
    if (nc.ok && nc.valeur.statut === 'acceptee') return validation('statut', 'nc_acceptee_dependante')
  }
  return null
}

/** Refus propres au type : enjeu stratégique avec opérationnels actifs, décision soumise sans texte, ADR déprécié dont une NC acceptée dépend. */
const refusSpecifique = async (deps: DepsEcriture, objet: Objet, vers: string): Promise<ErreurCommande | null> => {
  if (objet.type === 'enjeu' && objet.niveau === 'strategique' && vers === 'abandonne') {
    const refus = await refusAbandonEnjeu(deps, objet)
    if (refus !== null) return refus
  }
  if (objet.type !== 'decision') return null
  // Une décision n'est soumise qu'avec un texte (même règle que `soumettreDecision`).
  if (vers === 'soumise' && objet.corps.trim() === '') return validation('corps', 'decision_sans_texte')
  return vers === 'depreciee' ? refusDepreciation(deps, objet) : null
}

/** Changement de statut d'une décision : motif, événement de trace et, à la soumission, inscription à la prochaine séance. */
const changerStatutDecision = async (deps: DepsEcriture, objet: Decision, entree: EntreeChangerStatut, auteur: string): Promise<Result<Objet, ErreurCommande>> => {
  const motif = motifRequisPourAdr(objet.statut, entree.vers) ? motifValide(entree.motif) : ok((entree.motif ?? '').trim())
  if (!motif.ok) return motif
  const evt = evenementDecision(objet, { date: deps.horloge.aujourdhui(), auteur }, { nature: 'transition', vers: entree.vers as Decision['statut'], motif: motif.valeur })
  // Soumise : inscrite à la prochaine séance de son instance, comme par `soumettreDecision` (rien ne bloque s'il n'y en a pas).
  const inscription = entree.vers === 'soumise' ? await inscriptionProchaineSeance(deps, objet) : []
  return enregistrer(deps, { ...objet, statut: entree.vers, liens: [...objet.liens, ...inscription], trace: [...objet.trace, evt] }, auteur)
}

/**
 * Change le statut d'un objet vers l'un de ses statuts directs (`statutsDirects`) : transition du cycle de vie, règles de
 * cohérence du domaine (initiative décidée sans ADR bloquant non tranché, NC en remédiation avec un gap…), historique conservé.
 * Les statuts qui relèvent d'une décision, ou de la séance gardent leurs commandes dédiées.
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
          ? verifierPassageInitiative(objet, entree.vers as Initiative['statut'], { adrs: await adrsCourants(deps.depot) })
          : verifierTransition(type, objet.statut, entree.vers)
      if (!passage.ok) return passage
      const interdit = await refusSpecifique(deps, objet, entree.vers)
      if (interdit !== null) return err(interdit)
      if (objet.type === 'decision') return changerStatutDecision(deps, objet, entree, acces.valeur.id)
      return enregistrer(deps, { ...objet, statut: entree.vers }, acces.valeur.id)
    })
  }

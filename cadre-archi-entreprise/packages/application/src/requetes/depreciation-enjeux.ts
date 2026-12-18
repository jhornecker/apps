import { codesEnjeux, err, liensBloquantSuppression, ok, type Enjeu, type Objet, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

// UX-E42 (LLD docs/lld/depreciation.md § 2.4, 2.5) : alertes calculées à la lecture sur les objets qui portent un lien vers un enjeu déprécié,
// et aperçu servi à la fenêtre « Déprécier » / « Supprimer ». Rien n'est stocké.

/** Un lien d'un objet actif vers un enjeu déprécié : « à remplacer ou retirer ». */
export type AlerteLienDeprecie = { lien: string; cible: string; titre: string; code: string | null; depreciele: string; motif: string }

/** Un objet clos (initiative clôturée ou abandonnée, gap abandonné, enjeu déprécié) ne porte pas d'alerte. */
export const objetActif = (o: Objet): boolean =>
  o.type === 'initiative' ? o.statut !== 'cloturee' && o.statut !== 'abandonnee'
    : o.type === 'gap' ? o.statut !== 'abandonne'
      : o.type === 'enjeu' ? o.depreciation === null
        : true

/** Alertes de l'objet : un lien sortant vers un enjeu déprécié, par lien, dans l'ordre des liens (RG-DEP-07). */
export const alertesLiensDeprecies = (objet: Objet, enjeux: ReadonlyMap<string, Enjeu>, codes: ReadonlyMap<string, string>): AlerteLienDeprecie[] => {
  if (!objetActif(objet)) return []
  return objet.liens.flatMap((l) => {
    const cible = enjeux.get(l.cible as string)
    if (cible?.depreciation === null || cible === undefined) return []
    return [{ lien: l.type, cible: cible.id, titre: cible.titre, code: codes.get(cible.id) ?? null, depreciele: cible.depreciation.le, motif: cible.depreciation.motif }]
  })
}

/** Les enjeux du référentiel par ID, et leurs codes d'affichage, pour calculer les alertes d'un ou plusieurs objets. */
export const contexteEnjeux = async (deps: DepsRequete): Promise<{ enjeux: ReadonlyMap<string, Enjeu>; codes: ReadonlyMap<string, string> }> => {
  const liste = await tous(deps.index, 'enjeu')
  return { enjeux: new Map(liste.map((e) => [e.id as string, e])), codes: codesEnjeux(liste) }
}

export type ApercuDepreciationEnjeu = {
  id: string
  niveau: Enjeu['niveau']
  deprecie: boolean
  /** Stratégique : ses opérationnels actifs, pour lesquels il faut choisir (déprécier aussi ou rattacher). */
  operationnels: { id: string; titre: string; code: string | null }[]
  /** Stratégiques actifs vers lesquels les rattacher (lui exclu). */
  strategiquesCibles: { id: string; titre: string; code: string | null }[]
  /** Objets actifs qui garderont un lien vers lui (ils porteront l'alerte). */
  liesActifs: { id: string; type: string; titre: string; lien: string }[]
  /** Suppression permise (rattaché à rien, RG-DEP-11) ; sinon les liens à défaire. */
  supprimable: boolean
  bloquants: { type: string; id: string }[]
}

/** Aperçu de la dépréciation ou de la suppression d'un enjeu : tout rôle qui lit l'arbre ; le geste reste revalidé par la commande. */
export const apercuDepreciationEnjeu =
  (deps: DepsRequete) =>
  async (entree: { id: string }): Promise<Result<ApercuDepreciationEnjeu, ErreurCommande>> => {
    const acces = autoriser(deps, 'apercuDepreciationEnjeu', entree.id)
    if (!acces.ok) return acces
    const enjeux = await tous(deps.index, 'enjeu')
    const enjeu = enjeux.find((e) => e.id === entree.id)
    if (enjeu === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    const codes = codesEnjeux(enjeux)
    const resumeEnjeu = (e: Enjeu) => ({ id: e.id as string, titre: e.titre, code: codes.get(e.id) ?? null })
    const entrants = await deps.index.liensEntrants(enjeu.id)
    const liesActifs: ApercuDepreciationEnjeu['liesActifs'] = []
    for (const e of entrants) {
      const source = await deps.index.lire(e.source)
      if (source === undefined || !objetActif(source)) continue
      if (source.type === 'enjeu' && e.lien.type === 'repond_a') continue
      liesActifs.push({ id: source.id, type: source.type, titre: source.titre, lien: e.lien.type })
    }
    const bloquants = liensBloquantSuppression(enjeu, entrants.map((e) => ({ type: e.lien.type, id: e.source as string })))
    const strategique = enjeu.niveau === 'strategique'
    return ok({
      id: enjeu.id,
      niveau: enjeu.niveau,
      deprecie: enjeu.depreciation !== null,
      operationnels: strategique ? enjeux.filter((o) => o.depreciation === null && o.liens.some((l) => l.type === 'repond_a' && l.cible === enjeu.id)).toSorted((a, b) => a.id.localeCompare(b.id)).map(resumeEnjeu) : [],
      strategiquesCibles: strategique ? enjeux.filter((s) => s.niveau === 'strategique' && s.depreciation === null && s.id !== enjeu.id).toSorted((a, b) => a.id.localeCompare(b.id)).map(resumeEnjeu) : [],
      liesActifs: liesActifs.toSorted((a, b) => a.id.localeCompare(b.id)),
      supprimable: bloquants.length === 0,
      bloquants: [...bloquants],
    })
  }

import { dureeMaxDeSaisie, err, seuilsDepassement, type SeuilsDepassement, indexDe, ok, trimestreDe, type Result, type Trimestre } from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { ParametragePlanning } from '../ports/parametrage-planning.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export type DepsPlanning = DepsRequete & { planning?: ParametragePlanning | undefined }

export type VuePlanning = {
  readonly dureeMaxTrimestres: number
  /** Seuils réglés au fichier (`null` : non réglé) et seuils effectifs servis à « Je dépasse » (10 % si aucun n'est réglé). */
  readonly seuilDepassementKeur: number | null
  readonly seuilDepassementPct: number | null
  readonly seuilsEffectifs: SeuilsDepassement
  readonly erreur: string | null
}

/** Borne de durée courante (lot et initiative), servie aux formulaires : celle du fichier, à défaut 8. Fichier invalide : la dernière valide et `erreur` (code neutre). */
export const lirePlanning =
  (deps: DepsPlanning) =>
  async (): Promise<Result<VuePlanning, ErreurCommande>> => {
    const acces = autoriser(deps, 'lirePlanning')
    if (!acces.ok) return acces
    const etat = await deps.planning?.lire()
    const p = etat?.parametrage
    return ok({ dureeMaxTrimestres: dureeMaxDeSaisie(p), seuilDepassementKeur: p?.seuil_depassement_keur ?? null, seuilDepassementPct: p?.seuil_depassement_pct ?? null, seuilsEffectifs: seuilsDepassement(p), erreur: etat?.erreur ?? null })
  }

/** Borne de durée courante pour les commandes (8 sans paramétrage branché). */
export const dureeMaxCourante = async (deps: { readonly planning?: ParametragePlanning | undefined }): Promise<number> => dureeMaxDeSaisie((await deps.planning?.lire())?.parametrage)

/** RG-LOT-04 : refuse la durée d'un lot au-delà de la borne (`duree_lot_max`, avec la borne). `null` : pas de durée saisie, rien à vérifier. */
export const verifierDureeLot = async (deps: { readonly planning?: ParametragePlanning | undefined }, duree: number | null): Promise<Result<true, ErreurCommande>> => {
  if (duree === null) return ok(true)
  const max = await dureeMaxCourante(deps)
  return duree > max ? err(validation('dureeTrimestres', `duree_lot_max:${String(max)}`)) : ok(true)
}

/**
 * RG-LOT-02, RG-LOT-04 : l'initiative prend l'étendue de ses lots, et cette étendue ne dépasse pas la borne quand l'écriture l'allonge
 * (`duree_initiative_max:<max>:<début>:<fin>:<durée>`). Une initiative déjà au-delà de la borne n'est pas bloquée tant qu'on ne l'allonge pas.
 */
export const etendueSousBorne = async <I extends { readonly dureeTrimestres: number | null; readonly demarrage?: Trimestre | null | undefined }>(
  deps: { readonly planning?: ParametragePlanning | undefined },
  avant: { readonly dureeTrimestres: number | null },
  apres: I,
  etendue: { readonly demarrage: Trimestre | null; readonly dureeTrimestres: number } | null,
): Promise<Result<I, ErreurCommande>> => {
  if (etendue === null) return ok(apres)
  const max = await dureeMaxCourante(deps)
  if (etendue.dureeTrimestres > max && etendue.dureeTrimestres > (avant.dureeTrimestres ?? 0)) {
    const debut = etendue.demarrage ?? apres.demarrage ?? null
    const fin = debut === null ? null : trimestreDe(indexDe(debut) + etendue.dureeTrimestres - 1)
    return err(validation('dureeTrimestres', `duree_initiative_max:${String(max)}:${debut ?? ''}:${fin ?? ''}:${String(etendue.dureeTrimestres)}`))
  }
  return ok({ ...apres, dureeTrimestres: etendue.dureeTrimestres, ...(etendue.demarrage === null ? {} : { demarrage: etendue.demarrage }) })
}

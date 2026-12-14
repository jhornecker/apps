import { clePaireRapprochement, err, IdeId as SchemaIdeId, ok, type ClePaire, type ErreurMetier, type Idee, type IdeId, type Result } from '@cadre/domaine'
import { charger, validation, type ErreurCommande } from '../commandes/commun.ts'
import { gouvernePartout, type DepsIdeation } from '../ideation/commun.ts'
import type { Utilisateur } from '../ports/identite.ts'
import type { DepotPairesRapprochement } from '../ports/paires-rapprochement.ts'

/** Ce que le rapprochement demande en plus de l'idéation (UX-E24) : le dépôt des paires décidées. Absent : lectures sans exclusion, commandes inactives. */
export type DepsRapprochement = DepsIdeation & { pairesRapprochement?: DepotPairesRapprochement | undefined }

export const pairesOu = (deps: DepsRapprochement): Result<DepotPairesRapprochement, ErreurMetier> =>
  deps.pairesRapprochement === undefined ? err(validation('pairesRapprochement', 'fonction_inactive')) : ok(deps.pairesRapprochement)

/** Clés des paires décidées pour une lecture ; sans dépôt, aucune. Un fichier invalide est une erreur (jamais ignoré en silence). */
export const clesDecideesLues = async (deps: DepsRapprochement): Promise<Result<ReadonlySet<string>, ErreurMetier>> => {
  if (deps.pairesRapprochement === undefined) return ok(new Set<string>())
  const lues = await deps.pairesRapprochement.lire()
  return lues.ok ? ok(new Set(Object.keys(lues.valeur))) : lues
}

/** Une idée par ID validé par son motif : jamais de lecture sur une saisie libre. */
export const idDeIdee = (valeur: string, chemin: string): Result<IdeId, ErreurCommande> => {
  const lu = SchemaIdeId.safeParse(valeur)
  return lu.success ? ok(lu.data) : err(validation(chemin, 'id_invalide'))
}

/**
 * Droit sur une paire d'idées (LLD § 4.2) : architecte et gouvernance partout ; un porteur si **l'une** des deux idées est dans son périmètre (`une`, séparer et lier)
 * ou si **les deux** le sont (`les_deux`, fusionner et annuler). Sinon `non_autorise`.
 */
export const droitSurPaire = (u: Utilisateur, a: Pick<Idee, 'portefeuille'>, b: Pick<Idee, 'portefeuille'>, perimetre: readonly string[], exigence: 'une' | 'les_deux'): boolean => {
  if (gouvernePartout(u)) return true
  if (!u.roles.includes('porteur')) return false
  const dans = (i: Pick<Idee, 'portefeuille'>): boolean => i.portefeuille !== null && perimetre.includes(i.portefeuille)
  return exigence === 'une' ? dans(a) || dans(b) : dans(a) && dans(b)
}

export type PaireIdees = { readonly cle: ClePaire; readonly a: Idee; readonly b: Idee }

/** Deux ID d'idée valides et distincts, les deux idées existent ; la clé de leur paire. */
export const chargerPaireIdees = async (deps: DepsRapprochement, x: string, y: string, champs: readonly [string, string]): Promise<Result<PaireIdees, ErreurCommande>> => {
  const ia = idDeIdee(x, champs[0])
  if (!ia.ok) return ia
  const ib = idDeIdee(y, champs[1])
  if (!ib.ok) return ib
  const cle = clePaireRapprochement(ia.valeur, ib.valeur)
  if (!cle.ok) return cle
  const a = await charger(deps.depot, ia.valeur, 'idee')
  if (!a.ok) return a
  const b = await charger(deps.depot, ib.valeur, 'idee')
  if (!b.ok) return b
  return ok({ cle: cle.valeur, a: a.valeur, b: b.valeur })
}

/** Une paire n'est décidée qu'une fois : `paire_deja_decidee` (409) si elle l'est déjà, quelle que soit la décision. */
export const paireLibre = async (paires: DepotPairesRapprochement, cle: ClePaire): Promise<Result<void, ErreurMetier>> => {
  const lues = await paires.lire()
  if (!lues.ok) return lues
  return Object.hasOwn(lues.valeur, cle) ? err({ code: 'paire_deja_decidee', cle }) : ok(undefined)
}

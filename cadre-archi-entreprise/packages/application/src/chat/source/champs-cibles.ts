import { champsRemplissables, err, ok, CATALOGUE_SAISIE, type ChampSaisie, type GenreSource, type Result } from '@cadre/domaine'
import type { Utilisateur } from '../../ports/identite.ts'
import type { DepsChat } from '../deps.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { visibiliteModele } from '../modele/decrire-modele.ts'
import { obstacleSaisie } from '../modification/gardes.ts'
import type { CibleChargee } from '../modification/planifier.ts'

/**
 * RG-SRC-03, RG-ASS-01 (UX-E13-L3) : les champs qu'une source peut remplir **pour cet utilisateur** : `champsRemplissables` ∩ catalogue visible
 * (`VisibiliteModele`) ∩ `obstacleSaisie(…, vers: null) === null`, puis ∩ `demandes` s'il y en a. Aucun : refus avec l'obstacle le plus fréquent
 * (`non_autorise`, `pas_sur_cet_objet`, `statut_final`…), **avant tout appel au modèle** : si l'utilisateur ne peut rien modifier, la source ne part pas.
 * Un champ demandé qui n'existe pas pour lui : `champ_inconnu` ; un champ jamais rempli depuis une source (priorité, statut) : `champ_hors_cible`.
 */
export const champsCibles = async (
  deps: DepsChat, utilisateur: Utilisateur, cible: CibleChargee, genre: GenreSource, demandes?: readonly string[],
): Promise<Result<readonly ChampSaisie[], { code: string }>> => {
  const visibilite = visibiliteModele(deps, utilisateur)
  const visibles = CATALOGUE_SAISIE[cible.type].filter((c) => visibilite.champVisible(cible.type, c))
  const remplissables = champsRemplissables(cible.type, genre).filter((c) => visibles.some((v) => v.champ === c.champ))
  if (remplissables.length === 0) return err({ code: genre === 'qualification' ? 'source_incompatible' : 'champ_hors_cible' })
  const voulus = demandes === undefined || demandes.length === 0 ? undefined : new Set(demandes)
  const pool = voulus === undefined ? remplissables : remplissables.filter((c) => voulus.has(c.champ))
  if (pool.length === 0) return err({ code: visibles.some((c) => voulus?.has(c.champ) === true) ? 'champ_hors_cible' : 'champ_inconnu' })
  const autorises: ChampSaisie[] = []
  const obstacles = new Map<string, number>()
  for (const champ of pool) {
    const obstacle = await obstacleSaisie(deps, utilisateur, cible, champ.commande, champ.champ, null)
    if (obstacle === null) autorises.push(champ)
    else obstacles.set(obstacle, (obstacles.get(obstacle) ?? 0) + 1)
  }
  if (autorises.length > 0) return ok(autorises.slice(0, LIMITES_CHAT.champsSource))
  // Aucun champ modifiable : l'obstacle le plus fréquent, le premier rencontré à égalité.
  const [code] = [...obstacles.entries()].reduce<[string, number]>((m, e) => (e[1] > m[1] ? e : m), ['non_autorise', 0])
  return err({ code })
}

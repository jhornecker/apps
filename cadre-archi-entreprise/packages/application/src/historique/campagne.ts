import {
  dernierSnapshot, lignesHistorique, transitionDe,
  type Cliche, type Exercice, type FiltreHistorique, type LigneHistorique, type Objet, type ObjetId, type TransitionObjet,
} from '@cadre/domaine'
import type { DepotDocumentsFiges } from '../ports/depot-documents-figes.ts'
import type { DepotObjets } from '../ports/depot-objets.ts'
import { calculerLignes } from '../requetes/budget-initiative.ts'
import type { DepsRequete } from '../requetes/commun.ts'

// Historique de la campagne (UX-E04-F03) : l'historique du dépôt est la seule trace ; « champ, avant → après » est calculé par
// différence de versions successives. Ces fonctions sont partagées avec les snapshots (F04 : compteur, alerte « modifié par d'autres »).

/**
 * RG-HIS-01 : les écritures d'un objet, de la plus ancienne à la plus récente. La version `v_k` et le contenu suivant (`v_k+1` ou le
 * courant) forment une transition ; seules celles dont l'instant est postérieur à `depuis` sont rendues. Une version illisible, ou un
 * objet supprimé (plus de contenu suivant), interrompt la chaîne pour cet objet : aucune exception.
 */
export const transitionsDe = async (depot: DepotObjets, id: ObjetId, depuis?: string): Promise<readonly TransitionObjet[]> => {
  const versions = await depot.versions(id)
  const contenus = new Map<number, Objet | null>()
  const contenu = async (k: number): Promise<Objet | null> => {
    const memorise = contenus.get(k)
    if (memorise !== undefined) return memorise
    const v = versions[k]
    let lu: Objet | null = null
    if (v !== undefined) {
      const r = await depot.lireVersion(id, v.ref)
      lu = r.ok ? r.valeur : null
    } else {
      const r = await depot.lire(id)
      lu = r.ok ? r.valeur : null
    }
    contenus.set(k, lu)
    return lu
  }
  const transitions: TransitionObjet[] = []
  for (const [k, version] of versions.entries()) {
    if (depuis !== undefined && !(version.date > depuis)) continue
    const avant = await contenu(k)
    const apres = await contenu(k + 1)
    if (avant === null || apres === null) break
    transitions.push(transitionDe(version, avant, apres))
  }
  return transitions
}

/** Dépendances de l'historique de la campagne : l'index (périmètre), le dépôt (versions) et les clichés (dernier snapshot). */
export type DepsCampagne = DepsRequete & { cliches?: DepotDocumentsFiges<Cliche> | undefined }

/** Les snapshots de l'exercice : les clichés du dépôt qui portent un contenu budget de cet exercice. */
export const clichesDeLExercice = async (deps: Pick<DepsCampagne, 'cliches'>, exercice: Exercice['id']): Promise<readonly Cliche[]> =>
  ((await deps.cliches?.lister()) ?? []).filter((c) => c.budget?.exercice === exercice)

/**
 * L'exercice, les initiatives dans la campagne aujourd'hui (RG-BUD-19) et celles du dernier snapshot de l'exercice, sans doublon,
 * dans l'ordre des ID.
 */
export const objetsDeLaCampagne = async (deps: DepsCampagne, exercice: Exercice): Promise<readonly ObjetId[]> => {
  const ids = new Set<ObjetId>([exercice.id])
  for (const l of await calculerLignes(deps, exercice)) if (l.montants.dansLaCampagne) ids.add(l.initiative.id)
  const dernier = dernierSnapshot(await clichesDeLExercice(deps, exercice.id), exercice.id)
  for (const i of dernier?.budget.initiatives ?? []) ids.add(i.id)
  return [...ids]
}

/** Toutes les transitions des objets de la campagne (sans filtre) : à filtrer ensuite par `lignesHistorique`. */
export const transitionsDeLaCampagne = async (deps: DepsCampagne, exercice: Exercice): Promise<readonly TransitionObjet[]> => {
  const transitions: TransitionObjet[] = []
  for (const id of await objetsDeLaCampagne(deps, exercice)) transitions.push(...(await transitionsDe(deps.depot, id)))
  return transitions
}

/** RG-HIS-04 : les lignes de l'historique de la campagne, du plus récent au plus ancien. */
export const historiqueCampagne = async (deps: DepsCampagne, exercice: Exercice, filtre: FiltreHistorique = {}): Promise<readonly LigneHistorique[]> =>
  lignesHistorique(await transitionsDeLaCampagne(deps, exercice), filtre)

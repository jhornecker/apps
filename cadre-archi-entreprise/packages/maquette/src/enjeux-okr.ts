/**
 * ENJEUX EN OKR (maquette 08, figée le 9 décembre 2026) : À REMONTER CÔTÉ SERVEUR.
 * Le vrai serveur ne connaît ni niveau stratégique, ni enjeu parent, ni résultat clé, ni échéance de gap. La maquette les simule ici :
 * les enjeux opérationnels et les gaps sont de vrais objets créés par les vraies commandes (`scenario-enjeux.ts`), mais le rattachement à un
 * enjeu stratégique, les enjeux stratégiques eux-mêmes et les résultats clés ne vivent que dans cette mémoire. Aucune règle métier n'est écrite
 * ici au-delà de l'affichage : au passage au vrai serveur, ce fichier disparaît et la route `GET /enjeux/arbre` est calculée par un use case.
 */
import type { creerRouteur } from './routeur.ts'

type Routeur = ReturnType<typeof creerRouteur>
export type Identite = { utilisateur: () => { id: string; roles: readonly string[] } }

export type ModeMesure = 'calcule' | 'saisi' | 'jalon'
export type ResultatCle = { libelle: string; actuel: string; cible: string; progression: number; mode: ModeMesure }
export type DefinitionOperationnel = { code: string; enjeu: string; resultatsCles: ResultatCle[] }
export type DefinitionStrategique = { code: string; titre: string; porteur: string; horizon: number; operationnels: DefinitionOperationnel[] }

/** Nombre maximal d'enjeux stratégiques (paramétré par client dans le vrai produit). */
export const MAX_STRATEGIQUES = 4

export type EnjeuOperationnelApi = {
  code: string
  id: string
  titre: string
  porteur: string | null
  horizon: number | null
  statut: string
  nbGaps: number
  resultatsCles: ResultatCle[]
}
export type ArbreEnjeuxApi = {
  maxStrategiques: number
  strategiques: { code: string; titre: string; porteur: string; horizon: number; operationnels: EnjeuOperationnelApi[] }[]
  nonRattaches: { id: string; titre: string; statut: string }[]
}

type LigneEnjeu = { id: string; titre: string; statut: string; extrait: { porteur?: string | null; horizon?: number | null } }
type Matrice = { groupes: { enjeu: { id: string } | null; gaps: unknown[] }[] }

const lire = async <T>(routeur: Routeur, identite: Identite, url: string): Promise<T> => {
  const r = await routeur.appeler('GET', url, undefined, identite)
  if (r === undefined || r.statut >= 400) throw new Error(`enjeux_okr: ${url} -> ${JSON.stringify(r?.corps)}`)
  return r.corps as T
}

/** Arbre de l'écran : la hiérarchie simulée, rattachée aux vrais enjeux (statut, porteur, horizon) et au vrai nombre de gaps (matrice des gaps). */
export const construireArbre = async (routeur: Routeur, identite: Identite, definitions: readonly DefinitionStrategique[]): Promise<ArbreEnjeuxApi> => {
  const enjeux = await lire<LigneEnjeu[]>(routeur, identite, '/objets?type=enjeu')
  const matrice = await lire<Matrice>(routeur, identite, '/matrice-gaps')
  const nbGaps = new Map(matrice.groupes.flatMap((g) => (g.enjeu === null ? [] : [[g.enjeu.id, g.gaps.length] as const])))
  const parId = new Map(enjeux.map((e) => [e.id, e]))
  const rattaches = new Set(definitions.flatMap((s) => s.operationnels.map((o) => o.enjeu)))
  return {
    maxStrategiques: MAX_STRATEGIQUES,
    strategiques: definitions.map((s) => ({
      code: s.code, titre: s.titre, porteur: s.porteur, horizon: s.horizon,
      operationnels: s.operationnels.flatMap((o) => {
        const e = parId.get(o.enjeu)
        return e === undefined ? [] : [{
          code: o.code, id: e.id, titre: e.titre, porteur: e.extrait.porteur ?? null, horizon: e.extrait.horizon ?? null, statut: e.statut,
          nbGaps: nbGaps.get(e.id) ?? 0, resultatsCles: o.resultatsCles,
        }]
      }),
    })),
    nonRattaches: enjeux.filter((e) => !rattaches.has(e.id)).map((e) => ({ id: e.id, titre: e.titre, statut: e.statut })),
  }
}

/** Ajoute un enjeu opérationnel sous un enjeu stratégique : le vrai objet par la vraie commande, le rattachement simulé en mémoire. */
export const ajouterOperationnel = async (
  routeur: Routeur, identite: Identite, definitions: DefinitionStrategique[], entree: { strategique: string; titre: string; porteur?: string },
): Promise<{ id: string; code: string }> => {
  const parent = definitions.find((s) => s.code === entree.strategique)
  if (parent === undefined) throw Object.assign(new Error('enjeu_strategique_inconnu'), { statut: 404 })
  const r = await routeur.appeler('POST', '/commandes/creerEnjeu', { titre: entree.titre, origine: 'sdsi', ...(entree.porteur ? { porteur: entree.porteur } : {}), horizon: parent.horizon }, identite)
  if (r === undefined || r.statut >= 400) throw Object.assign(new Error('enjeu_refuse'), { statut: r?.statut ?? 500, corps: r?.corps })
  const id = (r.corps as { id: string }).id
  const code = `O${parent.code.slice(1)}.${String(parent.operationnels.length + 1)}`
  parent.operationnels.push({ code, enjeu: id, resultatsCles: [] })
  return { id, code }
}

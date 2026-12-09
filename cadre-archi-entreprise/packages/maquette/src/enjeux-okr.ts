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
export type ResultatCle = { id: string; libelle: string; actuel: string; cible: string; progression: number; mode: ModeMesure }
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

const refuser = (statut: number, code: string, champ?: string): never => {
  throw Object.assign(new Error(code), { statut, corps: { erreur: { code, ...(champ === undefined ? {} : { champ }) } } })
}
const texte = (v: unknown, champ: string, max: number, requis = true): string => {
  const t = typeof v === 'string' ? v.trim() : ''
  if ((requis && t === '') || t.length > max) return refuser(400, 'validation', champ)
  return t
}

/** Ajoute un enjeu stratégique (3 à 4 au maximum, paramétré par client) : simulé en mémoire, pas d'objet côté serveur. */
export const ajouterStrategique = (definitions: DefinitionStrategique[], entree: { titre?: unknown; porteur?: unknown; horizon?: unknown }): { code: string } => {
  if (definitions.length >= MAX_STRATEGIQUES) return refuser(409, 'maximum_strategiques_atteint')
  const titre = texte(entree.titre, 'titre', 200)
  const porteur = texte(entree.porteur, 'porteur', 80, false)
  const horizon = typeof entree.horizon === 'number' && Number.isInteger(entree.horizon) && entree.horizon >= 2000 && entree.horizon <= 2100 ? entree.horizon : refuser(400, 'validation', 'horizon')
  const code = `S${String(definitions.length + 1)}`
  definitions.push({ code, titre, porteur, horizon, operationnels: [] })
  return { code }
}

const MODES: readonly ModeMesure[] = ['calcule', 'saisi', 'jalon']
type EntreeResultat = { libelle?: unknown; mode?: unknown; actuel?: unknown; cible?: unknown; progression?: unknown }
const lireResultat = (e: EntreeResultat): Omit<ResultatCle, 'id'> => {
  const mode = MODES.find((m) => m === e.mode)
  if (mode === undefined) return refuser(400, 'validation', 'mode')
  const progression = typeof e.progression === 'number' && Number.isFinite(e.progression) && e.progression >= 0 && e.progression <= 100 ? Math.round(e.progression) : refuser(400, 'validation', 'progression')
  return { libelle: texte(e.libelle, 'libelle', 120), mode, actuel: texte(e.actuel, 'actuel', 40), cible: texte(e.cible, 'cible', 60), progression }
}
const prochainId = (definitions: readonly DefinitionStrategique[]): string => {
  const n = definitions.flatMap((s) => s.operationnels.flatMap((o) => o.resultatsCles.map((r) => Number(r.id.slice(3))))).reduce((m, x) => Math.max(m, Number.isFinite(x) ? x : 0), 0)
  return `RC-${String(n + 1).padStart(2, '0')}`
}

/** Crée un résultat clé à la volée sur un enjeu opérationnel (simulé en mémoire). */
export const ajouterResultatCle = (definitions: DefinitionStrategique[], entree: EntreeResultat & { enjeu?: unknown }): { id: string } => {
  const op = definitions.flatMap((s) => s.operationnels).find((o) => o.enjeu === entree.enjeu)
  if (op === undefined) return refuser(404, 'enjeu_inconnu')
  const id = prochainId(definitions)
  op.resultatsCles.push({ id, ...lireResultat(entree) })
  return { id }
}

/** Modifie un résultat clé existant (simulé en mémoire). */
export const modifierResultatCle = (definitions: DefinitionStrategique[], entree: EntreeResultat & { id?: unknown }): { id: string } => {
  const op = definitions.flatMap((s) => s.operationnels).find((o) => o.resultatsCles.some((r) => r.id === entree.id))
  const index = op?.resultatsCles.findIndex((r) => r.id === entree.id) ?? -1
  if (op === undefined || index < 0) return refuser(404, 'resultat_cle_inconnu')
  op.resultatsCles[index] = { id: op.resultatsCles[index]?.id ?? '', ...lireResultat(entree) }
  return { id: op.resultatsCles[index]?.id ?? '' }
}

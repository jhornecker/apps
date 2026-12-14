import { z } from 'zod'
import type { ErreurMetier } from './erreur.ts'
import type { NiveauEnjeu, ResultatCle } from './objets/enjeu.ts'
import type { Enjeu } from './objets/enjeu.ts'

/** Nombre maximal d'enjeux stratégiques par défaut (paramétrable par client : `parametrage/enjeux.yaml`). */
export const MAX_STRATEGIQUES_DEFAUT = 4
export const MAX_STRATEGIQUES_BORNES = { min: 1, max: 6 } as const

/**
 * RG-ENJ-07 : progression d'un résultat clé, en pourcentage entier borné de 0 à 100, ou `null` (« à mesurer »)
 * quand la valeur actuelle ou la cible manque, ou que départ et cible sont confondus. Gère le sens descendant.
 */
export const progressionResultat = (r: Pick<ResultatCle, 'mode' | 'depart' | 'actuel' | 'cible'>, actuelCalcule: number | null = null): number | null => {
  const actuel = r.mode === 'calcule' ? actuelCalcule : r.actuel
  if (actuel === null || r.cible === null) return null
  const depart = r.mode === 'jalon' ? 0 : (r.depart ?? 0)
  const ecart = r.cible - depart
  if (ecart === 0) return null
  const brut = ((actuel - depart) / ecart) * 100
  return Math.round(Math.min(100, Math.max(0, brut)))
}

/** Niveau de chaque enjeu connu (fourni par l'index) : sert à contrôler les cibles de `repond_a`. */
export type NiveauxEnjeux = ReadonlyMap<string, NiveauEnjeu>

/** RG-ENJ-02 à 04 : cohérence d'un enjeu. `niveaux` absent : la cible de `repond_a` n'est pas contrôlée. */
export const erreursEnjeu = (enjeu: Enjeu, niveaux?: NiveauxEnjeux): ErreurMetier[] => {
  const v = (chemin: string, detail: string): ErreurMetier => ({ code: 'validation', chemin, detail })
  const erreurs: ErreurMetier[] = []
  const strategique = enjeu.niveau === 'strategique'
  const repond = enjeu.liens.filter((l) => l.type === 'repond_a')
  if (strategique && repond.length > 0) erreurs.push(v('liens', 'repond_a_hors_strategique'))
  if (!strategique && repond.length > 1) erreurs.push(v('liens', 'repond_a_multiple'))
  if (!strategique && niveaux !== undefined && repond.some((l) => niveaux.get(l.cible) !== 'strategique')) erreurs.push(v('liens', 'repond_a_hors_strategique'))
  if (strategique && enjeu.liens.some((l) => l.type === 'vise')) erreurs.push(v('liens', 'capacite_sur_strategique'))
  if (strategique && (enjeu.resultatsCles.length > 0 || enjeu.indicateur !== null)) erreurs.push(v('resultatsCles', 'resultat_sur_strategique'))
  if (strategique && enjeu.origine !== 'sdsi') erreurs.push(v('origine', 'strategique_origine_sdsi'))
  // RG-ENJ-05 : un stratégique n'est jamais « proposé » (import, assistant) : il naît validé.
  if (strategique && enjeu.statut === 'propose') erreurs.push(v('statut', 'strategique_valide'))
  return erreurs
}

/** RG-ENJ-03 : un gap ne peut servir qu'un enjeu opérationnel. */
export const erreurGapSurStrategique = (liensGap: readonly { type: string; cible: string }[], niveaux: NiveauxEnjeux): ErreurMetier[] =>
  liensGap.some((l) => l.type === 'sert' && niveaux.get(l.cible) === 'strategique') ? [{ code: 'validation', chemin: 'liens', detail: 'gap_sur_strategique' }] : []

/** `parametrage/enjeux.yaml` : réglages des enjeux propres à un client. Fichier absent : le défaut. */
export const ParametrageEnjeux = z.strictObject({
  maxStrategiques: z.number().int().min(MAX_STRATEGIQUES_BORNES.min).max(MAX_STRATEGIQUES_BORNES.max).default(MAX_STRATEGIQUES_DEFAUT),
})
export type ParametrageEnjeux = z.infer<typeof ParametrageEnjeux>
export const PARAMETRAGE_ENJEUX_PAR_DEFAUT: ParametrageEnjeux = { maxStrategiques: MAX_STRATEGIQUES_DEFAUT }

/**
 * Code d'affichage de chaque enjeu actif (non abandonné) : `S1`… pour les stratégiques, `O1.1`… pour les opérationnels rattachés à l'un d'eux
 * (rang dans l'ordre des identifiants). Un opérationnel non rattaché n'a pas de code. Calculé, jamais stocké (RG-ENJ-08) ; une seule définition,
 * partagée par l'arbre des enjeux, les références et la recherche (UX-E20-F08, RG-INI-063).
 */
export const codesEnjeux = (enjeux: readonly Pick<Enjeu, 'id' | 'niveau' | 'statut' | 'liens'>[]): ReadonlyMap<string, string> => {
  const parId = (a: Pick<Enjeu, 'id'>, b: Pick<Enjeu, 'id'>): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  const actifs = enjeux.filter((e) => e.statut !== 'abandonne')
  const strategiques = actifs.filter((e) => e.niveau === 'strategique').toSorted(parId)
  const idsStrategiques = new Set<string>(strategiques.map((s) => s.id))
  const parent = (e: Pick<Enjeu, 'liens'>): string | null => e.liens.find((l) => l.type === 'repond_a' && idsStrategiques.has(l.cible as string))?.cible ?? null
  const operationnels = actifs.filter((e) => e.niveau === 'operationnel').toSorted(parId)
  const codes = new Map<string, string>()
  strategiques.forEach((s, i) => {
    codes.set(s.id, `S${String(i + 1)}`)
    operationnels.filter((o) => parent(o) === s.id).forEach((o, j) => codes.set(o.id, `O${String(i + 1)}.${String(j + 1)}`))
  })
  return codes
}

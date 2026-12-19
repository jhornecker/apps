import { z } from 'zod'
import type { ErreurMetier } from './erreur.ts'
import type { DepreciationResultat, NiveauEnjeu, ResultatCle } from './objets/enjeu.ts'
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
 * Code d'affichage de chaque enjeu actif (non déprécié, UX-E42) : `S1`… pour les stratégiques, `O1.1`… pour les opérationnels rattachés à l'un d'eux
 * (rang dans l'ordre des identifiants). Un opérationnel non rattaché n'a pas de code. Calculé, jamais stocké (RG-ENJ-08) ; une seule définition,
 * partagée par l'arbre des enjeux, les références et la recherche (UX-E20-F08, RG-INI-063).
 */
export const codesEnjeux = (enjeux: readonly Pick<Enjeu, 'id' | 'niveau' | 'liens' | 'statut'>[]): ReadonlyMap<string, string> => {
  const parId = (a: Pick<Enjeu, 'id'>, b: Pick<Enjeu, 'id'>): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  const actifs = enjeux.filter(estActif)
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

// --- UX-E42 : déprécier un enjeu ou un résultat clé, jamais le supprimer (LLD `docs/lld/depreciation.md`) ---

/**
 * UX-E42-F06 (LLD § 9) : **le seul prédicat** qui dit si un enjeu est actif. L'état est le statut ; `depreciation` n'en est que la donnée.
 * Aucun autre test de dépréciation ne doit exister (garde par test `garde-etat-deprecie`).
 */
export const estActif = (enjeu: { readonly statut: string }): boolean => enjeu.statut !== 'deprecie'
/** UX-E42-F06 : le seul prédicat qui dit si un résultat clé est actif. */
export const estResultatActif = (resultat: { readonly statut: string }): boolean => resultat.statut !== 'deprecie'

/** Données d'une dépréciation posée par le code : jour, auteur, motif nettoyé, enjeu qui l'a emportée (nul : dépréciée seule). */
export const nouvelleDepreciation = (le: string, par: string, motif: string, cascade: Enjeu['id'] | null = null): DepreciationResultat => ({ le, par, motif: motif.trim(), cascade })

/** Déprécie un résultat clé (statut `deprecie` et ses données). */
export const resultatDeprecie = (r: ResultatCle, d: DepreciationResultat): ResultatCle => ({ ...r, statut: 'deprecie', depreciation: d })
/** Rétablit un résultat clé : il redevient `actif`. */
export const resultatRetabli = (r: ResultatCle): ResultatCle => ({ ...r, statut: 'actif', depreciation: null })

/**
 * RG-DEP-03, 16 : déprécie l'enjeu (statut `deprecie`, `avant` = son statut) et, par cascade, ses résultats clés encore actifs (`cascade` = l'enjeu).
 * Les déjà dépréciés gardent leurs données. Un enjeu déjà déprécié est rendu tel quel.
 */
export const avecDepreciation = (enjeu: Enjeu, d: DepreciationResultat): Enjeu => {
  if (!estActif(enjeu)) return enjeu
  return {
    ...enjeu,
    statut: 'deprecie',
    depreciation: { ...d, avant: enjeu.statut === 'propose' ? 'propose' : 'valide' },
    resultatsCles: enjeu.resultatsCles.map((r) => (estResultatActif(r) ? resultatDeprecie(r, { ...d, cascade: enjeu.id }) : r)),
  }
}

/** RG-DEP-02, 03 : rétablit l'enjeu dans son statut d'avant et les seuls résultats clés que sa dépréciation avait emportés. */
export const sansDepreciation = (enjeu: Enjeu): Enjeu => {
  const donnees = enjeu.depreciation
  if (estActif(enjeu) || !donnees) return enjeu
  return {
    ...enjeu,
    statut: donnees.avant,
    depreciation: null,
    resultatsCles: enjeu.resultatsCles.map((r) => (!estResultatActif(r) && r.depreciation?.cascade === enjeu.id ? resultatRetabli(r) : r)),
  }
}

/** RG-DEP-05 : résultats clés actifs (ceux qui comptent dans la progression, le plafond et le Flash). */
export const resultatsActifs = (enjeu: Pick<Enjeu, 'resultatsCles'>): readonly ResultatCle[] => enjeu.resultatsCles.filter(estResultatActif)

/** M1 (test H4) : alertes non bloquantes d'un résultat clé saisi ou jalon : cible égale à la valeur de départ, valeur négative. */
export type AlerteResultat = 'cible_egale_depart' | 'valeur_negative'
/** Unités où une valeur négative n'a pas de sens (un compte, une durée) ; un pourcentage ou des euros peuvent baisser (« -15 % », une économie). */
const UNITES_POSITIVES: ReadonlySet<string> = new Set(['nombre', 'heures', 'jours', 'minutes'])
/** M1 : alertes non bloquantes d'un résultat clé, calculées à la lecture. */
export const alertesResultat = (r: Pick<ResultatCle, 'depart' | 'actuel' | 'cible' | 'unite'>): AlerteResultat[] => [
  ...(r.cible !== null && r.depart !== null && r.cible === r.depart ? (['cible_egale_depart'] as const) : []),
  ...(UNITES_POSITIVES.has(r.unite) && [r.depart, r.actuel, r.cible].some((v) => v !== null && v < 0) ? (['valeur_negative'] as const) : []),
]

/** Lien qui empêche de supprimer un enjeu (RG-DEP-11) : type et objet à l'autre bout. */
export type LienBloquant = { readonly type: string; readonly id: string }

/**
 * RG-DEP-11, 12 : liens qui empêchent de supprimer l'enjeu. Tout lien entrant compte (gap, initiative, opérationnel qui lui répond, décision,
 * quel que soit l'état de la source) ; tout lien sortant compte, sauf le `repond_a` d'un opérationnel vers son stratégique (l'arbre garde la feuille).
 * Vide : l'enjeu est « rattaché à rien », il peut être supprimé.
 */
export const liensBloquantSuppression = (enjeu: Pick<Enjeu, 'niveau' | 'liens'>, entrants: readonly LienBloquant[]): readonly LienBloquant[] => [
  ...entrants,
  ...enjeu.liens.filter((l) => !(enjeu.niveau === 'operationnel' && l.type === 'repond_a')).map((l) => ({ type: l.type, id: l.cible as string })),
].toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : a.type < b.type ? -1 : a.type > b.type ? 1 : 0))

import type { Perimetre } from '@cadre/application'
import { motifIdDuType, typeDepuisId, type TypeObjet } from '@cadre/domaine'

/**
 * Périmètre exposé par le serveur MCP. **Étendre le serveur à un autre type d'objet = ajouter une entrée ici** (un périmètre du
 * registre et le ou les types d'objets correspondants) : aucune ligne de protocole, aucun outil à réécrire.
 */
export type PerimetreMcp = {
  /** Périmètres du registre d'outils (`registre.ts`) dont les outils marqués `mcp` sont exposés. */
  readonly perimetres: readonly Perimetre[]
  /** Types d'objets que les clients MCP peuvent lire (recherche, fiche, listes, versions, jurisprudence). */
  readonly types: readonly TypeObjet[]
  /** Outils retirés du périmètre malgré leur marquage (prudence de la v1). */
  readonly exclus: readonly string[]
}

/** v1 (LLD L3-E01-F04) : initiatives et décisions, en lecture. `lire_schema` n'est pas dans la liste du LLD : exclu. */
export const PERIMETRE_V1: PerimetreMcp = {
  perimetres: ['initiatives', 'decisions'],
  types: ['initiative', 'decision'],
  exclus: ['lire_schema'],
}

/**
 * Comment un outil du registre se restreint aux types du périmètre. **Un outil du registre absent de cette table n'est jamais
 * exposé** (échec sûr : un nouvel outil ne sort pas sans que l'on ait dit comment le borner).
 *
 * - `id` : l'argument `id` doit être l'ID d'un objet d'un type du périmètre ;
 * - `type` : l'argument `type` doit être un type du périmètre ;
 * - `types` : l'argument `types` ne contient que des types du périmètre ;
 * - `initiative` : l'argument `initiative` est toujours une initiative (le type `initiative` doit être au périmètre) ;
 * - `resultats` : le résultat est une liste d'objets dont on ne garde que ceux des types du périmètre ;
 * - `aucune` : l'outil n'a pas de dimension « type » (vue agrégée, connaissance) : le périmètre du registre décide seul.
 */
export type Restriction = 'id' | 'type' | 'types' | 'initiative' | 'resultats' | 'aucune'

export const RESTRICTIONS: Readonly<Record<string, Restriction>> = {
  rechercher: 'resultats',
  chercher_references: 'types',
  lire_fiche: 'id',
  lister_objets: 'type',
  flash: 'aucune',
  matrice_gaps: 'aucune',
  carte_capacites: 'aucune',
  matrice_time: 'aucune',
  adr_en_attente: 'aucune',
  lire_jurisprudence: 'id',
  lire_schema: 'initiative',
  lister_versions: 'id',
  consulter_connaissance: 'aucune',
}

/** Vérifie les arguments (déjà validés par le schéma de l'outil) contre les types du périmètre. `undefined` = permis. */
export const verifierRestriction = (restriction: Restriction, entree: unknown, types: readonly TypeObjet[]): string | undefined => {
  const e = (typeof entree === 'object' && entree !== null ? entree : {}) as Record<string, unknown>
  const permis = (t: unknown): boolean => typeof t === 'string' && (types as readonly string[]).includes(t)
  switch (restriction) {
    case 'id': {
      const t = typeof e['id'] === 'string' ? typeDepuisId(e['id']) : null
      return t !== null && permis(t) ? undefined : 'id'
    }
    case 'type':
      return permis(e['type']) ? undefined : 'type'
    case 'types':
      return Array.isArray(e['types']) && e['types'].every(permis) ? undefined : 'types'
    case 'initiative':
      return permis('initiative') ? undefined : 'initiative'
    case 'resultats':
    case 'aucune':
      return undefined
  }
}

type Json = Record<string, unknown>
const objet = (v: unknown): Json | undefined => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Json) : undefined)

/**
 * Restreint le schéma JSON **dérivé du schéma zod du registre** (une seule source de vérité) aux types du périmètre : un client ne
 * voit pas d'identifiant ni de type qu'il ne pourra pas utiliser. La vérification reste faite à l'appel (`verifierRestriction`).
 */
export const restreindreSchema = (schema: Json, restriction: Restriction, types: readonly TypeObjet[]): Json => {
  const proprietes = objet(schema['properties'])
  const garder = (t: unknown): boolean => typeof t === 'string' && (types as readonly string[]).includes(t)
  if (restriction === 'type') {
    const p = objet(proprietes?.['type'])
    if (p !== undefined && Array.isArray(p['enum'])) p['enum'] = p['enum'].filter(garder)
  } else if (restriction === 'types') {
    const items = objet(objet(proprietes?.['types'])?.['items'])
    if (items !== undefined && Array.isArray(items['enum'])) items['enum'] = items['enum'].filter(garder)
  } else if (restriction === 'id') {
    const p = objet(proprietes?.['id'])
    // Motif exact des ID de chaque type du périmètre (un type peut avoir plusieurs préfixes : `DEC-` et `ADR-` pour les décisions).
    const motifs = new Set(types.map(motifIdDuType))
    if (p !== undefined && Array.isArray(p['anyOf'])) {
      p['anyOf'] = p['anyOf'].filter((s) => {
        const motif = objet(s)?.['pattern']
        return typeof motif === 'string' && motifs.has(motif)
      })
    }
  }
  return schema
}

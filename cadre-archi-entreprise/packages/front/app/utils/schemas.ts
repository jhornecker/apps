/** Contrats de l'API des schémas C1 et C2 (L2-E04) telle que le front la lit : le contrat complet est côté API. */
export const NIVEAUX_SCHEMA = ['c1', 'c2'] as const
export type Niveau = (typeof NIVEAUX_SCHEMA)[number]

export type ElementApi = { cle: string; nom: string; type: string; description: string; application: string | null }
export type RelationApi = { de: string; vers: string; libelle: string; technologie: string }
export type SourceApi = { niveau: Niveau; titre: string; origine: 'assistant' | 'faits' | 'manuel'; genereLe: string; elements: ElementApi[]; relations: RelationApi[] }
export type NoeudApi = { cle: string; nom: string; type: string; description: string; interne: boolean; x: number; y: number; l: number; h: number }
export type LienDisposeApi = RelationApi & { x1: number; y1: number; x2: number; y2: number; via: { x: number; y: number } | null; lx: number; ly: number }
export type DispositionApi = { largeur: number; hauteur: number; noeuds: NoeudApi[]; perimetre: { x: number; y: number; l: number; h: number } | null; liens: LienDisposeApi[] }
export type PieceApi = { nom: string; chemin: string; type?: string; ajoutePar: string; date: string }
export type VueSchemaApi = { source: SourceApi; disposition: DispositionApi; pptx: PieceApi | null; fichierSource: PieceApi }
export type ResultatSchemaApi = { degrade: boolean; source: SourceApi; pieces: PieceApi[] }

/** Texte coupé à `max` caractères avec « … » (les formes du schéma ont une largeur fixe). */
export const couper = (texte: string, max: number): string => (texte.length > max ? `${texte.slice(0, max - 1)}…` : texte)

/** Points d'une relation pour `<polyline>` : départ, point de passage éventuel, arrivée. */
export const points = (l: LienDisposeApi): string =>
  [[l.x1, l.y1], ...(l.via === null ? [] : [[l.via.x, l.via.y]]), [l.x2, l.y2]].map(([x, y]) => `${String(x)},${String(y)}`).join(' ')

/** Ce que l'architecte modifie : éléments et relations (niveau, titre, origine et date sont posés par le serveur). */
export const contenuEditable = (s: SourceApi): string => JSON.stringify({ elements: s.elements, relations: s.relations }, null, 2)

/** Contenu saisi : JSON avec `elements` et `relations`, sinon `null` (le serveur reste l'autorité sur la validité). */
export const lireContenu = (texte: string): { elements: unknown[]; relations: unknown[] } | null => {
  try {
    const v: unknown = JSON.parse(texte)
    if (typeof v !== 'object' || v === null) return null
    const o = v as Record<string, unknown>
    return Array.isArray(o['elements']) && Array.isArray(o['relations']) ? { elements: o['elements'], relations: o['relations'] } : null
  } catch {
    return null
  }
}

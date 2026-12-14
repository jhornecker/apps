/** Contrats de l'API des schémas C1 et C2 (L2-E04) telle que le front la lit : le contrat complet est côté API. */
export const NIVEAUX_SCHEMA = ['c1', 'c2'] as const
export type Niveau = (typeof NIVEAUX_SCHEMA)[number]

/** Les six modes d'échange du domaine (`ModeEchange`) ; `null` sur un flux : non précisé. */
export const MODES_ECHANGE = ['utilisation', 'api_synchrone', 'api_asynchrone', 'commande', 'evenement', 'batch'] as const
export type ModeEchangeApi = (typeof MODES_ECHANGE)[number]

export type ElementApi = {
  cle: string; nom: string; type: string; description: string; application: string | null
  /** Texte affiché dans la boîte ; position du coin haut gauche (nulle : disposition automatique). */
  technologies: string; x: number | null; y: number | null
}
export type RelationApi = { de: string; vers: string; libelle: string; technologie: string; mode: ModeEchangeApi | null }
export type OrigineApi = 'assistant' | 'faits' | 'manuel'
export type SourceApi = {
  niveau: Niveau; titre: string; origine: OrigineApi; genereLe: string; elements: ElementApi[]; relations: RelationApi[]
  face: 'actuel' | 'cible'; genese: { origine: OrigineApi; le: string } | null; revision: number
}
export type NoeudApi = { cle: string; nom: string; type: string; description: string; technologies: string; /** Application du référentiel liée à la boîte (calques de la fiche), nulle pour une boîte libre. */ application: string | null; interne: boolean; x: number; y: number; l: number; h: number }
export type LienDisposeApi = RelationApi & { x1: number; y1: number; x2: number; y2: number; via: { x: number; y: number } | null; lx: number; ly: number }
export type DispositionApi = { largeur: number; hauteur: number; noeuds: NoeudApi[]; perimetre: { x: number; y: number; l: number; h: number } | null; liens: LienDisposeApi[] }
export type PieceApi = { nom: string; chemin: string; type?: string; ajoutePar: string; date: string }
/** Première version, dernière écriture et son auteur (identifiant d'annuaire). */
export type DerniereVersionApi = { genese: { origine: OrigineApi; le: string }; le: string; origine: OrigineApi; par: string }
export type FluxNommeApi = { de: string; vers: string; deNom: string; versNom: string; libelle: string; technologie: string; mode: ModeEchangeApi | null }
export type BoiteNommeeApi = { cle: string; nom: string }
/** Écart actuel → cible calculé par le serveur (les positions n'y comptent jamais). */
export type EcartApi = {
  boitesAjoutees: BoiteNommeeApi[]; boitesRetirees: BoiteNommeeApi[]
  boitesModifiees: (BoiteNommeeApi & { champs: ('nom' | 'type' | 'application' | 'technologies')[] })[]
  fluxAjoutes: FluxNommeApi[]; fluxRetires: FluxNommeApi[]; fluxModifies: { avant: FluxNommeApi; apres: FluxNommeApi }[]
}
export type VueCibleApi = { source: SourceApi; disposition: DispositionApi; fichier: PieceApi; revision: number; derniereVersion: DerniereVersionApi }
export type VueSchemaApi = {
  source: SourceApi; disposition: DispositionApi; pptx: PieceApi | null; fichierSource: PieceApi
  revision: number; derniereVersion: DerniereVersionApi; cible: VueCibleApi | null; ecart: EcartApi | null
}
export type ResultatSchemaApi = { degrade: boolean; source: SourceApi; pieces: PieceApi[] }
export type ResultatEnregistrementApi = { source: SourceApi; pieces: PieceApi[]; revision: number }
export type PositionApi = { cle: string; x: number; y: number }
export type PropositionMiseEnPageApi = { degrade: boolean; positions: PositionApi[]; explication: string }
/** Schéma refait depuis une image ou une diapositive : contenu complet (boîtes positionnées, flux), marques demandées (aucune ici), clés rapprochées du référentiel par le serveur. Rien n'est écrit. */
export type PropositionImportApi = { contenu: { elements: ElementApi[]; relations: RelationApi[] }; marques: Record<string, string[]>; rapprochees: string[]; explication: string }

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

import { extensionDe } from '~/utils/depot'
import type { NatureSignal, ObjetImporteApi } from '~/api/import.types'

export type { NatureSignal, SignalApi, ErreurLigneApi, DoublonApi, ObjetImporteApi, DocumentVerseApi, LotApi, ResumeLotApi } from '~/api/import.types'

export const FILTRES = ['tous', 'contradiction', 'doublon', 'lien_suppose'] as const
export type FiltreImport = (typeof FILTRES)[number]

export const aSignal = (o: Pick<ObjetImporteApi, 'signaux' | 'doublons'>, nature: NatureSignal): boolean =>
  o.signaux.some((s) => s.nature === nature) || (nature === 'doublon' && o.doublons.length > 0)

export const filtrer = (objets: readonly ObjetImporteApi[], filtre: FiltreImport): ObjetImporteApi[] =>
  filtre === 'tous' ? [...objets] : objets.filter((o) => aSignal(o, filtre))

export const compter = (objets: readonly ObjetImporteApi[]): Record<FiltreImport, number> => ({
  tous: objets.length,
  contradiction: filtrer(objets, 'contradiction').length,
  doublon: filtrer(objets, 'doublon').length,
  lien_suppose: filtrer(objets, 'lien_suppose').length,
})

/** Un objet à revoir qui n'a ni erreur, ni doublon, ni signal : il peut être accepté en bloc (« Tout accepter (sans alerte) »). */
export const sansAlerte = (o: ObjetImporteApi): boolean => o.statut === 'a_revoir' && o.erreurs.length === 0 && o.doublons.length === 0 && o.signaux.length === 0

/** Validable un par un : sans erreur de cellule et sans ID déjà présent dans le référentiel (les signaux ne bloquent pas : l'humain décide). */
export const validable = (o: ObjetImporteApi): boolean => o.statut === 'a_revoir' && o.erreurs.length === 0 && !o.doublons.some((d) => d.nature === 'id_referentiel')

/** L'arbitrage par ADR se propose quand l'agent signale une contradiction (ou un doublon : désaccord sur l'existant). */
export const objetArbitrable = (o: ObjetImporteApi): boolean => o.statut === 'a_revoir' && (aSignal(o, 'contradiction') || o.signaux.some((s) => s.nature === 'doublon'))

/** Titre à montrer : la cellule `titre` (jamais vide pour un objet valide) ; à défaut la clé de ligne. */
export const titreDe = (o: Pick<ObjetImporteApi, 'brut' | 'cle'>): string => o.brut['titre'] || o.cle

/** Nombre d'objets par type, dans l'ordre d'apparition des types. */
export const repartition = (objets: readonly ObjetImporteApi[]): Array<{ type: string; n: number }> => {
  const m = new Map<string, number>()
  for (const o of objets) m.set(o.type, (m.get(o.type) ?? 0) + 1)
  return [...m].map(([type, n]) => ({ type, n }))
}

export const EXTENSIONS_DOCUMENTS = ['pptx', 'docx', 'pdf', 'md'] as const
export const EXTENSIONS_DEPOT = [...EXTENSIONS_DOCUMENTS, 'xlsx'] as const
export const MAX_DOCUMENTS = 5

/**
 * Un dépôt prend l'un des deux circuits : documents lus par l'assistant (1 à 5), ou un classeur xlsx de gabarit (un seul, sans IA).
 * Un mélange ou un excès est refusé tout de suite, sans envoi.
 */
export const circuitDuDepot = (noms: readonly string[]): 'documents' | 'gabarit' | 'melange' | 'trop' => {
  const xlsx = noms.filter((n) => extensionDe(n) === 'xlsx').length
  if (xlsx > 0) return xlsx === noms.length && xlsx === 1 ? 'gabarit' : 'melange'
  return noms.length > MAX_DOCUMENTS ? 'trop' : 'documents'
}

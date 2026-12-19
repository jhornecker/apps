import type { RevueApi } from '~/api/revues.types'
import type { TypeDocument } from '~/utils/mep'

/**
 * Préparation d'une porte (UX-E40) : le moteur ne décide de rien. Il lit les attendus servis par la revue (`RevueApi.attendus`), range ceux qui manquent en
 * étapes selon un « genre » connu du front, et laisse chaque étape écrire par la commande existante. Un attendu sans genre connu renvoie à la fiche. Chaque genre est une étape de la maquette (porte A : valeur, chiffrage, complexité, architecture, origine ; porte B : chiffrer, charge, lots, cadrage, documents, avis).
 */
export type GenreEtape = 'valeur' | 'origine' | 'complexite' | 'archi' | 'chiffrage' | 'charge' | 'lots' | 'cadrage' | 'document' | 'documents' | 'avis' | 'fiche'
export type Etape = { cle: string; genre: GenreEtape; codes: readonly string[]; code: string; onglet: string; fourni?: boolean }

const GENRE: Readonly<Record<string, GenreEtape>> = {
  valeur: 'valeur', valeur_declaree: 'valeur', portefeuille_origine: 'origine', complexite: 'complexite',
  macro_chiffrage: 'chiffrage', chiffrage_ferme: 'chiffrage', charge_transverse: 'charge', lots: 'lots',
  hld: 'document', analyse_secu: 'document', conformite: 'document', cadrage: 'cadrage', avis_da: 'avis', archi_simple: 'archi',
}
/** Type de document de gouvernance écrit par `definirDocumentGouvernance` pour chaque attendu documentaire. */
export const DOCUMENT_DE_ATTENDU: Readonly<Record<string, TypeDocument>> = { hld: 'hld', analyse_secu: 'securite', conformite: 'conformite', cadrage: 'cadrage' } as Readonly<Record<string, TypeDocument>>
const ONGLET_FICHE: Readonly<Record<string, string>> = {}
/** Les quatre temps de la porte B (maquette) : chaque genre d'étape appartient à un groupe. */
export const GROUPE_DE: Readonly<Record<string, 'chiffrer' | 'decouper' | 'documenter' | 'architecture'>> = { chiffrage: 'chiffrer', charge: 'chiffrer', lots: 'decouper', cadrage: 'documenter', document: 'documenter', documents: 'documenter', avis: 'architecture', archi: 'architecture' }

/**
 * Porte B : d'abord le planning et le dispositif (démarrage, durée, lots, équipes), puis le chiffrage dont la grille suit cette durée, la charge,
 * la note de cadrage, les documents de gouvernance (HLD, sécurité, conformité, une seule étape) et l'avis d'architecture. Écart voulu par le porteur
 * (18 déc.) avec la maquette porte-b.html, qui commençait par le chiffrage et avait une étape par document. Toutes les étapes sont là, même fournies
 * (cochées, rouvrables) ; la complexité, la valeur et l'origine sont fournies à la porte A et rappelées à l'inscription seulement.
 */
export const DOCUMENTS_GOUVERNANCE = ['hld', 'analyse_secu', 'conformite'] as const
export const ORDRE_PORTE_B = ['lots', 'macro_chiffrage', 'charge_transverse', 'cadrage', 'documents', 'avis_da'] as const
export const etapesPorteB = (revue: RevueApi): readonly Etape[] =>
  ORDRE_PORTE_B.map((code) => {
    const attendus: readonly string[] = code === 'documents' ? DOCUMENTS_GOUVERNANCE : code === 'macro_chiffrage' ? ['macro_chiffrage', 'chiffrage_ferme'] : [code]
    const lies = revue.attendus.filter((a) => attendus.includes(a.code))
    const genre: GenreEtape = code === 'documents' ? 'documents' : GENRE[code] ?? 'fiche'
    return { cle: code, genre, codes: lies.length > 0 ? lies.map((a) => a.code) : code === 'documents' ? [...DOCUMENTS_GOUVERNANCE] : [code], code, onglet: 'gouvernance', fourni: lies.length > 0 && lies.every((a) => a.statut === 'fourni') }
  })
/** Rang d'ouverture de la porte B : l'attendu demandé, sinon la première étape non fournie, sinon la première. */
export const rangPorteB = (etapes: readonly Etape[], code: string | null): number => {
  if (code === 'inscription') return etapes.length
  if (code !== null) return rangDe(etapes, code)
  const i = etapes.findIndex((e) => e.fourni !== true)
  return i < 0 ? etapes.length : i
}

/** Étapes à faire : un attendu par étape, sauf les deux valeurs (`valeur` et `valeur_declaree`, une étape) et les deux chiffrages (`macro_chiffrage` et `chiffrage_ferme`). `fourni` n'apparaît plus. */
export const etapesDe = (revue: RevueApi): readonly Etape[] => {
  const etapes: Etape[] = []
  for (const a of revue.attendus) {
    if (a.statut === 'fourni') continue
    const genre = GENRE[a.code] ?? 'fiche'
    const cle = genre === 'valeur' || genre === 'chiffrage' || genre === 'origine' || genre === 'complexite' ? genre : a.code
    const existante = etapes.find((e) => e.cle === cle)
    if (existante !== undefined) { (existante.codes as string[]).push(a.code); continue }
    etapes.push({ cle, genre, codes: [a.code], code: a.code, onglet: ONGLET_FICHE[a.code] ?? 'gouvernance' })
  }
  return etapes
}

/** Rang de l'étape à ouvrir : celle qui porte l'attendu demandé, sinon la première. */
export const rangDe = (etapes: readonly Etape[], code: string | null): number => {
  if (code === null) return 0
  const i = etapes.findIndex((e) => e.codes.includes(code) || e.cle === code)
  return i < 0 ? 0 : i
}

/** La revue à préparer : la porte demandée si elle est ouverte, sinon la prochaine annoncée par le serveur. */
export const revueAPreparer = (revues: readonly RevueApi[], porte: 'a' | 'b' | null, prochaine: RevueApi | undefined): RevueApi | undefined => {
  if (porte === null) return prochaine
  const ouverte = revues.find((r) => r.type === porte && !['franchie', 'ajournee', 'refusee', 'non_passee'].includes(r.etat))
  return ouverte ?? prochaine
}

/**
 * Porte à préparer ensuite, d'après ce que sert la lecture des revues : celle de la revue ouverte (A ou B), sinon celle qui suit l'étape de
 * validation de l'initiative (idée → porte A, avant-projet → porte B). `null` au-delà (en réalisation, livrée, ajournée…) : plus de porte à préparer.
 */
export const porteSuivante = (situation: string | undefined, ouverte: RevueApi | undefined): 'a' | 'b' | null => {
  if (ouverte?.type === 'a' || ouverte?.type === 'b') return ouverte.type
  if (situation === 'idee') return 'a'
  return situation === 'avant_projet' ? 'b' : null
}

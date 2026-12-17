import type { RevueApi } from '~/api/revues.types'
import type { TypeDocument } from '~/utils/mep'

/**
 * Préparation d'une porte (UX-E40) : le moteur ne décide de rien. Il lit les attendus servis par la revue (`RevueApi.attendus`), range ceux qui manquent en
 * étapes selon un « genre » connu du front, et laisse chaque étape écrire par la commande existante. Un attendu sans genre connu renvoie à la fiche.
 */
export type GenreEtape = 'valeur' | 'origine' | 'complexite' | 'chiffrage' | 'document' | 'avis' | 'fiche'
export type Etape = { cle: string; genre: GenreEtape; codes: readonly string[]; code: string; onglet: string }

const GENRE: Readonly<Record<string, GenreEtape>> = {
  valeur: 'valeur', valeur_declaree: 'valeur', portefeuille_origine: 'origine', complexite: 'complexite',
  macro_chiffrage: 'chiffrage', chiffrage_ferme: 'chiffrage', charge_transverse: 'chiffrage',
  hld: 'document', analyse_secu: 'document', conformite: 'document', cadrage: 'document', avis_da: 'avis', archi_simple: 'avis',
}
/** Type de document de gouvernance écrit par `definirDocumentGouvernance` pour chaque attendu documentaire. */
export const DOCUMENT_DE_ATTENDU: Readonly<Record<string, TypeDocument>> = { hld: 'hld', analyse_secu: 'securite', conformite: 'conformite', cadrage: 'cadrage' } as Readonly<Record<string, TypeDocument>>
const ONGLET_FICHE: Readonly<Record<string, string>> = { lots: 'realisation' }

/** Étapes à faire : un attendu par étape, sauf les valeurs (une étape) et le chiffrage (une étape pour le montant, la charge transverse et la durée). `fourni` n'apparaît plus. */
export const etapesDe = (revue: RevueApi): readonly Etape[] => {
  const etapes: Etape[] = []
  for (const a of revue.attendus) {
    if (a.statut === 'fourni') continue
    const genre = GENRE[a.code] ?? 'fiche'
    const cle = genre === 'document' || genre === 'fiche' || genre === 'avis' ? a.code : genre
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

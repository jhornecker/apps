import { err, ok, TYPES_IMPORTABLES, type ErreurMetier, type ObjetPrepare, type Result, type Signal, type TypeImportable, type TypePrepare } from '@cadre/domaine'
import { z } from 'zod'
import type { DocumentLu } from '../ports/documents.ts'
import type { DonneeAssistant } from '../ports/assistant.ts'
import type { Existants } from './analyse.ts'
import { feuilleDeType } from './gabarits.ts'

/** Plafonds : taille de la réponse de l'assistant et du référentiel qu'on lui montre. */
export const MAX_OBJETS_EXTRAITS = 300
export const MAX_REFERENTIEL_MONTRE = 600
/** Types proposés quand l'appelant n'en précise pas : les capacités se demandent explicitement (`types: ['capacite']`, L2-E01-F02). */
export const TYPES_EXTRACTION_PAR_DEFAUT: readonly TypeImportable[] = TYPES_IMPORTABLES.filter((t) => t !== 'capacite')

/** Colonnes qu'un modèle peut remplir : jamais l'ID ni le statut, posés par le code. */
const RESERVEES: ReadonlySet<string> = new Set(['id', 'statut'])
/** Colonnes proposées au modèle : ni l'ID ni le statut, ni les colonnes de la collecte en masse (UX-E11, RG-COL-17). */
const colonnesProposables = (type: TypeImportable) => feuilleDeType(type).colonnes.filter((c) => !RESERVEES.has(c.cle) && c.horsAssistant !== true)
export const colonnesExtraites = (type: TypeImportable): readonly string[] => colonnesProposables(type).map((c) => c.cle)

/** Statuts posés à l'intégration d'un objet de l'assistant : brouillon ou proposé quand le type en a un. */
export const STATUTS_ASSISTANT = { regle: 'brouillon', enjeu: 'propose', initiative: 'brouillon', gap: 'ouvert', application: 'actuelle', capacite: 'active' } as const satisfies Record<TypeImportable, string>

/** JSON Schema et validation de la sortie du modèle (une réponse qui n'y est pas conforme est rejetée telle quelle). */
export const SortieExtraction = z.strictObject({
  objets: z.array(
    z.strictObject({
      type: z.enum(TYPES_IMPORTABLES),
      brut: z.record(z.string().max(64), z.string().max(20_000)),
      source: z.strictObject({ document: z.number().int().min(1), repere: z.string().max(120), extrait: z.string().max(600) }),
      signaux: z.array(z.strictObject({ nature: z.enum(['doublon', 'contradiction']), avec: z.array(z.string().max(64)).min(1).max(10), detail: z.string().max(500) })).max(10),
    }),
  ).max(MAX_OBJETS_EXTRAITS),
})
export type SortieExtraction = z.infer<typeof SortieExtraction>

export type DocumentNomme = DocumentLu & { readonly nom: string }

const refus = (detail: string): Result<never, ErreurMetier> => err({ code: 'validation', chemin: 'sortie', detail })

/**
 * Blocs délimités transmis au modèle : consigne (types et colonnes autorisés), référentiel (pour repérer doublons et
 * contradictions) et un bloc par document. Tout ce qui vient d'un document ou du référentiel est une donnée.
 */
export const donneesExtraction = (documents: readonly DocumentNomme[], existants: Existants, types: readonly TypeImportable[]): DonneeAssistant[] => {
  const consigne = {
    types: types.map((type) => ({
      type,
      colonnes: colonnesProposables(type).map((c) => ({ cle: c.cle, genre: c.genre, obligatoire: c.obligatoire, ...(c.valeurs === undefined ? {} : { valeurs: c.valeurs }) })),
    })),
  }
  const referentiel = [...existants.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .slice(0, MAX_REFERENTIEL_MONTRE)
    .map(([id, o]) => `${id} · ${o.type} · ${o.titre.slice(0, 160)}`)
    .join('\n')
  return [
    { nom: 'consigne', contenu: JSON.stringify(consigne) },
    { nom: 'referentiel', contenu: referentiel === '' ? '(vide)' : referentiel },
    ...documents.map((d, i) => {
      const passages = d.passages.map((p) => `[${p.repere}] ${p.texte}`).join('\n')
      return { nom: `document_${String(i + 1)}`, contenu: `Nom : ${d.nom}\n${passages}` }
    }),
  ]
}

/**
 * Vérifie la sortie du modèle contre ce que le code sait (types demandés, colonnes du gabarit, documents, référentiel)
 * et la convertit en objets préparés sans ID. Tout écart rejette la sortie entière : rien n'est réparé.
 */
export const verifierSortie = (
  sortie: SortieExtraction,
  contexte: { readonly types: readonly TypeImportable[]; readonly existants: Existants; readonly documents: readonly DocumentNomme[] },
): Result<ObjetPrepare[], ErreurMetier> => {
  const objets: ObjetPrepare[] = []
  for (const [i, o] of sortie.objets.entries()) {
    if (!contexte.types.includes(o.type)) return refus('type_non_demande')
    const autorisees = new Set(colonnesExtraites(o.type))
    if (Object.keys(o.brut).some((c) => !autorisees.has(c))) return refus('colonne_inconnue')
    const document = contexte.documents[o.source.document - 1]
    if (document === undefined) return refus('document_inconnu')
    if (o.signaux.some((s) => s.avec.some((id) => !contexte.existants.has(id)))) return refus('reference_inconnue')
    const brut = Object.fromEntries(Object.entries(o.brut).map(([c, v]) => [c, v.trim()]).filter(([, v]) => v !== ''))
    objets.push({
      cle: `ia:${String(i + 1)}`, type: o.type, feuille: 'ia', ligne: i + 1, id: '', statut: 'a_revoir', brut, erreurs: [], doublons: [], avertissements: [], integreAvec: null,
      origine: 'assistant', source: { document: document.nom.slice(0, 120), repere: o.source.repere, extrait: o.source.extrait }, adr: null,
      signaux: o.signaux.map((s) => ({ nature: s.nature, avec: [...new Set(s.avec)], detail: s.detail })),
    })
  }
  return ok(objets)
}

/** Signaux `lien_suppose` : un par colonne de lien renseignée, **dérivés par le code** (le modèle ne les déclare pas). */
export const signauxDeLiens = (type: TypePrepare, brut: Readonly<Record<string, string>>): Signal[] => {
  const signaux: Signal[] = []
  for (const c of feuilleDeType(type).colonnes) {
    if (c.lien === undefined) continue
    const valeurs = (brut[c.cle] ?? '').split(';').map((v) => v.trim()).filter((v) => v !== '')
    if (valeurs.length > 0) signaux.push({ nature: 'lien_suppose', avec: valeurs.filter((v) => !v.startsWith('#')).slice(0, 20), detail: c.lien.type })
  }
  return signaux
}

/** Signaux de l'objet après une correction : ceux du modèle sont conservés, les liens supposés sont recalculés. */
export const signauxMisAJour = (o: Pick<ObjetPrepare, 'type' | 'brut' | 'signaux'>): Signal[] => [
  ...o.signaux.filter((s) => s.nature !== 'lien_suppose'),
  ...signauxDeLiens(o.type, o.brut),
]

/**
 * Schéma de sortie avec les vérifications du code : un écart (type, colonne, document, référence) est une sortie invalide,
 * rejetée et tracée comme telle par l'appelant.
 */
export const schemaExtraction = (contexte: Parameters<typeof verifierSortie>[1]) =>
  SortieExtraction.superRefine((sortie, ctx) => {
    const v = verifierSortie(sortie, contexte)
    if (!v.ok) ctx.addIssue({ code: 'custom', message: v.erreur.code === 'validation' ? v.erreur.detail : 'invalide' })
  })

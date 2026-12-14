import { err, ok, QUESTIONS_QUALIFICATION, type Conversation, type FichierId, type GenreSource, type Initiative, type RepereSource, type Result } from '@cadre/domaine'
import { empreinteTexte } from '../../commandes/empreinte.ts'
import { LIMITES_CHAT } from '../limites.ts'
import type { DesignationSource } from './schemas.ts'

/**
 * RG-SRC-01 (UX-E13-L3) : la source est lue **par le code**, jamais recopiée par le modèle. `texte` est la source entière (messages, passages
 * ou réponses), `passages` la même en morceaux repérés ; elle ne sort jamais de l'application sauf vers le modèle d'analyse, en bloc délimité.
 */
export type SourceLue = {
  readonly genre: GenreSource
  readonly fichier: FichierId | null
  /** Rang absolu du message de l'utilisateur lu (texte collé) ; nul sinon. */
  readonly message: number | null
  /** Nom assaini du fichier ; nul pour le texte collé et la Qualification. */
  readonly nom: string | null
  readonly texte: string
  readonly passages: readonly { readonly repere: RepereSource; readonly texte: string }[]
  /** Empreinte du texte (`empreinteTexte`) : une source changée n'est pas réutilisée. */
  readonly empreinte: string
}

export type RefusSource = { readonly code: 'source_vide' | 'source_trop_longue' | 'format_source' | 'fichier_introuvable' | 'qualification_vide' | 'source_incompatible' | 'fichier_retire' }

const refus = (code: RefusSource['code']): Result<SourceLue, RefusSource> => err({ code })

/** Refuse une source vide ou trop longue (jamais tronquée) ; sinon la range avec son empreinte. */
const fermer = (
  source: Omit<SourceLue, 'empreinte'>, vide: RefusSource['code'] = 'source_vide',
): Result<SourceLue, RefusSource> => {
  if (source.passages.every((p) => p.texte.trim() === '')) return refus(vide)
  if (source.texte.length > LIMITES_CHAT.sourceCaracteres) return refus('source_trop_longue')
  return ok({ ...source, empreinte: empreinteTexte(source.texte) })
}

/**
 * Texte collé : le `message`-ième message de l'utilisateur en partant de la fin (0 : le message en cours). Le texte entier est un seul passage.
 * Rang absolu : sa position dans la conversation, pour retrouver le même message au rappel.
 */
const lireTexteColle = (conversation: Conversation, rang: number): Result<SourceLue, RefusSource> => {
  const positions = conversation.messages.flatMap((m, i) => (m.role === 'utilisateur' ? [i] : []))
  const position = positions.at(-1 - rang)
  const message = position === undefined ? undefined : conversation.messages[position]
  if (position === undefined || message?.role !== 'utilisateur') return refus('source_vide')
  return fermer({ genre: 'texte_colle', fichier: null, message: position, nom: null, texte: message.texte, passages: [{ repere: { genre: 'message' }, texte: message.texte }] })
}

/** Document déposé dans **cette** conversation : ses passages, repérés par le lecteur. Un classeur n'est pas une source de remplissage (F09). */
const lireDocument = (conversation: Conversation, fichier: FichierId): Result<SourceLue, RefusSource> => {
  const f = conversation.fichiers.find((x) => x.id === fichier)
  if (f === undefined) return refus('fichier_introuvable')
  if (f.retireLe !== null) return refus('fichier_retire')
  if (f.format === 'xlsx') return refus('format_source')
  const passages = f.passages.map((p) => ({ repere: { genre: 'passage' as const, repere: p.repere }, texte: p.texte }))
  return fermer({ genre: 'document', fichier: f.id, message: null, nom: f.nom, texte: passages.map((p) => p.texte).join('\n\n'), passages })
}

/**
 * Réponses de la Qualification : une ligne par réponse **non vide**, `[question] (validée | non validée) réponse`. Chaque réponse est un passage
 * (`repere: question`, `validee`) : un extrait n'est retrouvé que dans la réponse de la question citée.
 */
const lireQualification = (initiative: Initiative): Result<SourceLue, RefusSource> => {
  const lues = QUESTIONS_QUALIFICATION.flatMap((question) => {
    const r = initiative.qualification[question]
    const texte = r.reponse?.trim() ?? ''
    return texte === '' ? [] : [{ question, validee: r.valide, texte }]
  })
  const passages = lues.map((l) => ({ repere: { genre: 'question' as const, question: l.question, validee: l.validee }, texte: l.texte }))
  const lignes = lues.map((l) => `[${l.question}] (${l.validee ? 'validée' : 'non validée'}) ${l.texte}`)
  return fermer({ genre: 'qualification', fichier: null, message: null, nom: null, texte: lignes.join('\n'), passages }, 'qualification_vide')
}

/**
 * Lit la source désignée. Texte collé : le `n`-ième message de l'utilisateur en partant de la fin. Document : les passages du fichier de la
 * conversation (`xlsx` : `format_source`). Qualification : une ligne par réponse non vide, `[question] (validée | non validée) réponse`
 * (`initiative` nulle : `source_incompatible`). Au-delà de `LIMITES_CHAT.sourceCaracteres` : `source_trop_longue`, jamais tronquée.
 * Le nom de cette fonction est aussi celui de `commandes/schemas.ts` (schémas C1) : elle s'importe par son chemin, jamais par l'index du package.
 */
export const lireSource = (conversation: Conversation, initiative: Initiative | null, designation: DesignationSource): Result<SourceLue, RefusSource> => {
  switch (designation.genre) {
    case 'texte_colle': return lireTexteColle(conversation, designation.message)
    case 'document': return lireDocument(conversation, designation.fichier)
    case 'qualification': return initiative === null ? refus('source_incompatible') : lireQualification(initiative)
  }
}

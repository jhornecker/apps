import { err, IniId, ok, type EnjId, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { LecteurDocuments } from '../ports/documents.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { tousVisibles } from '../requetes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, validation, type ErreurCommande } from './commun.ts'
import { peutAgirSurRevues } from './revues-commun.ts'

// Proposer la note de cadrage (UX-E40, porte B) : le code lit le document déjà déposé sur la fiche, l'assistant PROPOSE un périmètre, un hors-périmètre et des enjeux visés, le code
// CONTRÔLE (enjeux existants et opérationnels, trois au plus), la personne relit, puis `redigerNoteCadrage` écrit (origine `assistant`). Cette lecture n'écrit RIEN.

export type DepsProposerNoteCadrage = DepsAssistant & { documents: StockageDocuments; lecteurDocuments: LecteurDocuments }

const PASSAGES_MAX = 40
const PASSAGE_CARACTERES_MAX = 1500
const SOURCE_CARACTERES_MAX = 24_000
const ENJEUX_MAX = 3

export const EntreeProposerNoteCadrage = z.strictObject({
  id: IniId,
  /** Nom d'une pièce jointe de l'initiative ; absent : la plus récente. */
  piece: z.string().trim().min(1).max(255).optional(),
})
export type EntreeProposerNoteCadrage = z.input<typeof EntreeProposerNoteCadrage>

/** Sortie attendue de l'assistant : validée par schéma, jamais réparée. */
export const SortieNoteCadrage = z.strictObject({
  perimetre: z.string().trim().max(2000),
  horsPerimetre: z.string().trim().max(1000),
  enjeux: z.array(z.string().max(30)).max(10),
})

export type ResultatNoteCadrage = {
  /** `true` : pas d'assistant utilisable, rien n'est proposé (le document reste déposé). */
  readonly degrade: boolean
  readonly piece: string
  readonly perimetre: string
  readonly horsPerimetre: string
  readonly enjeux: readonly EnjId[]
}

export const proposerNoteCadrage =
  (deps: DepsProposerNoteCadrage) =>
  async (entree: EntreeProposerNoteCadrage): Promise<Result<ResultatNoteCadrage, ErreurCommande>> => {
    const lu = EntreeProposerNoteCadrage.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', lu.error.issues[0]?.message ?? 'invalide'))
    const acces = autoriser(deps, 'proposerNoteCadrage', lu.data.id)
    if (!acces.ok) return acces
    const initiative = await charger(deps.depot, lu.data.id, 'initiative')
    if (!initiative.ok) return initiative
    if (!acces.valeur.roles.includes('architecte') && !peutAgirSurRevues(initiative.valeur, acces.valeur)) {
      deps.journal.refus({ utilisateur: acces.valeur.id, usecase: 'proposerNoteCadrage', raison: 'role_insuffisant', objet: lu.data.id })
      return err({ code: 'non_autorise', usecase: 'proposerNoteCadrage' })
    }
    const piece = lu.data.piece === undefined ? initiative.valeur.piecesJointes.at(-1) : initiative.valeur.piecesJointes.find((p) => p.nom === lu.data.piece)
    if (piece === undefined) return err(validation('piece', 'piece_introuvable'))
    const vide: ResultatNoteCadrage = { degrade: true, piece: piece.nom, perimetre: '', horsPerimetre: '', enjeux: [] }
    if (!actif(deps)) return ok(vide)
    // Le chemin vient de la pièce jointe de l'initiative, jamais de l'appelant.
    const octets = await deps.documents.lire(piece.chemin)
    if (octets === undefined) return err(validation('piece', 'piece_introuvable'))
    const document = deps.lecteurDocuments.lire({ nom: piece.nom, octets })
    if (!document.ok) return document
    const passages: { repere: string; texte: string }[] = []
    let total = 0
    for (const p of document.valeur.passages.slice(0, PASSAGES_MAX)) {
      const texte = p.texte.slice(0, PASSAGE_CARACTERES_MAX)
      if (total + texte.length > SOURCE_CARACTERES_MAX) break
      total += texte.length
      passages.push({ repere: p.repere, texte })
    }
    const enjeux = (await tousVisibles(deps, 'enjeu')).filter((e) => e.niveau === 'operationnel')
    const r = await appeler(deps, acces.valeur.id, {
      usage: 'note_cadrage', objet: initiative.valeur.id,
      donnees: [
        { nom: 'faits', contenu: JSON.stringify({ titre: initiative.valeur.titre, enjeux: enjeux.map((e) => ({ id: e.id, titre: e.titre })) }) },
        { nom: 'source', contenu: JSON.stringify(passages) },
      ],
    }, SortieNoteCadrage)
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok(vide) : err(validation('assistant', 'sortie_assistant_invalide'))
    const connus = new Set<string>(enjeux.map((e) => e.id))
    const gardes = [...new Set(r.valeur.sortie.enjeux)].filter((id) => connus.has(id)).slice(0, ENJEUX_MAX) as EnjId[]
    return ok({ degrade: false, piece: piece.nom, perimetre: r.valeur.sortie.perimetre, horsPerimetre: r.valeur.sortie.horsPerimetre, enjeux: gardes })
  }

import { err, ok, type Result } from '@cadre/domaine'
import type { Assistant, DemandeAssistant, ErreurAssistant, JournalIa, ReponseAssistant, TraceAppelIa } from '../ports/assistant.ts'
import type { AppelOutilModele, AssistantConversationnel, DemandeTour, TourModele } from '../ports/conversation.ts'
import { CALIBRAGE_NOTATION } from './calibrage-notation.ts'
import { CALIBRAGE_COLONNES } from './calibrage-colonnes.ts'
import { CALIBRAGE_SOURCE } from './calibrage-source.ts'

/** Tour scripté d'une conversation : un texte, des appels d'outil (arrêt `outils`), ou une erreur du fournisseur. */
export type TourScripte = { readonly texte?: string; readonly appels?: readonly { readonly nom: string; readonly entree?: unknown; readonly illisible?: boolean }[]; readonly arret?: TourModele['arret'] }

/**
 * Assistant de test : rend des réponses programmées, garde les demandes reçues. Sans réponse programmée : indisponible.
 * Implémente aussi le port conversationnel (L3-E01) avec des tours scriptés.
 */
export class AssistantFactice implements Assistant, AssistantConversationnel {
  readonly demandes: DemandeAssistant[] = []
  /** Demandes de tour reçues (historique, outils, blocs de données), pour les assertions. */
  readonly demandesTours: DemandeTour[] = []
  private readonly reponses: Result<string, ErreurAssistant>[]
  private readonly tours: Result<TourScripte, ErreurAssistant>[]

  constructor(
    reponses: readonly (string | ErreurAssistant)[] = [],
    readonly actif = true,
    tours: readonly (TourScripte | ErreurAssistant)[] = [],
  ) {
    this.reponses = reponses.map((r) => (typeof r === 'string' ? ok(r) : err(r)))
    this.tours = tours.map((t) => ('code' in t ? err(t) : ok(t)))
  }

  /** Rejoue les sorties de référence du jeu de calibrage `noter_application` (UX-E10-F12), dans l'ordre des cas. */
  static calibrage(): AssistantFactice {
    return new AssistantFactice(CALIBRAGE_NOTATION.map((c) => JSON.stringify(c.sortie)))
  }

  /** Rejoue les sorties de référence du jeu de calibrage `remplir_source` et `valeur_qualification` (UX-E13-L3), dans l'ordre des cas. */
  static calibrageSource(): AssistantFactice {
    return new AssistantFactice(CALIBRAGE_SOURCE.map((c) => JSON.stringify(c.sortie)))
  }

  /** Rejoue les sorties de référence du jeu de calibrage `colonnes_source` (UX-E13-L5), dans l'ordre des cas. */
  static calibrageColonnes(): AssistantFactice {
    return new AssistantFactice(CALIBRAGE_COLONNES.map((c) => JSON.stringify(c.sortie)))
  }

  async completer(demande: DemandeAssistant): Promise<Result<ReponseAssistant, ErreurAssistant>> {
    this.demandes.push(demande)
    const r = this.reponses.shift() ?? err<ErreurAssistant>({ code: 'assistant_indisponible' })
    return r.ok ? ok({ contenu: r.valeur, modele: 'modele-test', versionPrompt: '1', jetonsEntree: 100, jetonsSortie: 50 }) : r
  }

  async tourner(demande: DemandeTour): Promise<Result<TourModele, ErreurAssistant>> {
    this.demandesTours.push(demande)
    const r = this.tours.shift() ?? err<ErreurAssistant>({ code: 'assistant_indisponible' })
    if (!r.ok) return r
    const appels: AppelOutilModele[] = (r.valeur.appels ?? []).map((a, i) => ({
      id: `appel_${String(this.demandesTours.length)}_${String(i + 1)}`, nom: a.nom, entree: a.entree ?? {}, ...(a.illisible === true ? { illisible: true } : {}),
    }))
    return ok({
      texte: r.valeur.texte ?? '', appels, arret: r.valeur.arret ?? (appels.length > 0 ? 'outils' : 'fin'),
      modele: 'modele-test', versionPrompt: '1', jetonsEntree: 100, jetonsSortie: 50,
    })
  }
}

export class JournalIaMemoire implements JournalIa {
  readonly traces: TraceAppelIa[] = []
  async tracer(trace: TraceAppelIa): Promise<void> {
    this.traces.push(trace)
  }
}

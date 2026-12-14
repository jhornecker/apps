import type {
  DonneesDossier, DonneesDeckPorteB, DonneesDossierPorte, DonneesNoteArbitrage, DonneesPackRevue, DonneesSlideObjet, DonneesRoadmap, DonneesSchema, DonneesAdr, ErreurRendu, FormatDossier, Index, JournalIa, RenduDocuments, Telemetrie, TraceAppelIa,
} from '@cadre/application'
import type { DocumentRendu, Objet, Result } from '@cadre/domaine'

/** Chronomètre monotone, en millisecondes (injectable en test). */
export type Chrono = () => number
export const chronoSysteme: Chrono = () => performance.now()

/** Une panne de la mesure ne doit jamais altérer l'opération mesurée. */
const sansEchec = (f: () => void): void => {
  try {
    f()
  } catch {
    // ignorée
  }
}

/** Enveloppe un `JournalIa` : chaque trace d'appel (chat compris) devient une mesure et une ligne de journal, sans contenu. */
export class JournalIaObservable implements JournalIa {
  constructor(private readonly interne: JournalIa, private readonly t: Telemetrie) {}
  async tracer(trace: TraceAppelIa): Promise<void> {
    try {
      await this.interne.tracer(trace)
    } finally {
      sansEchec(() => {
        const instant = this.t.horloge.maintenant()
        this.t.mesures.enregistrer({ type: 'ia', instant, usage: trace.usage, modele: trace.modele, statut: trace.statut, dureeMs: trace.dureeMs, jetonsEntree: trace.jetonsEntree, jetonsSortie: trace.jetonsSortie })
        if (trace.statut === 'erreur' || trace.statut === 'quota' || trace.statut === 'sortie_invalide') this.t.mesures.enregistrer({ type: 'erreur', instant, source: 'ia', code: trace.statut })
        this.t.journal.ecrire(trace.statut === 'ok' || trace.statut === 'indisponible' ? 'info' : 'avertissement', 'appel_ia', {
          usage: trace.usage, modele: trace.modele, statut: trace.statut, dureeMs: Math.round(trace.dureeMs), jetonsEntree: trace.jetonsEntree, jetonsSortie: trace.jetonsSortie,
        })
      })
    }
  }
}

/** Enveloppe `RenduDocuments` : durée et issue de chaque génération. */
export class RenduObservable implements RenduDocuments {
  constructor(private readonly interne: RenduDocuments, private readonly t: Telemetrie, private readonly chrono: Chrono = chronoSysteme) {}

  private async mesurer<T>(document: DocumentRendu, appel: () => Promise<Result<T, ErreurRendu>>): Promise<Result<T, ErreurRendu>> {
    const debut = this.chrono()
    let issue: 'ok' | 'indisponible' | 'refuse' = 'indisponible'
    try {
      const r = await appel()
      if (r.ok) issue = 'ok'
      else if (r.erreur.code === 'rendu_refuse') issue = 'refuse'
      else issue = 'indisponible'
      return r
    } finally {
      const dureeMs = Math.max(0, this.chrono() - debut)
      sansEchec(() => {
        const instant = this.t.horloge.maintenant()
        this.t.mesures.enregistrer({ type: 'rendu', instant, document, issue, dureeMs })
        if (issue !== 'ok') this.t.mesures.enregistrer({ type: 'erreur', instant, source: 'rendu', code: issue })
        this.t.journal.ecrire(issue === 'ok' ? 'info' : 'avertissement', 'rendu_document', { document, issue, dureeMs: Math.round(dureeMs) })
      })
    }
  }

  schema(d: DonneesSchema) { return this.mesurer('schema', () => this.interne.schema(d)) }
  dossier(d: { readonly format: FormatDossier; readonly dossier: DonneesDossier }) { return this.mesurer(d.format === 'pptx' ? 'dossier_pptx' : 'dossier_docx', () => this.interne.dossier(d)) }
  dossierPorte(d: DonneesDossierPorte) { return this.mesurer('dossier_porte', () => this.interne.dossierPorte(d)) }
  deckPorteB(d: DonneesDeckPorteB) { return this.mesurer('deck_porte_b', () => this.interne.deckPorteB(d)) }
  noteArbitrage(d: DonneesNoteArbitrage) { return this.mesurer('note_arbitrage', () => this.interne.noteArbitrage(d)) }
  roadmap(d: DonneesRoadmap) { return this.mesurer('roadmap', () => this.interne.roadmap(d)) }
  slideDecision(d: { readonly adr: DonneesAdr }) { return this.mesurer('slide_decision', () => this.interne.slideDecision(d)) }
  packRevue(d: DonneesPackRevue) { return this.mesurer('pack_revue', () => this.interne.packRevue(d)) }
  slideObjet(d: DonneesSlideObjet) { return this.mesurer('slide_objet', () => this.interne.slideObjet(d)) }
  /** Lecture, pas un document rendu : hors des mesures de rendu (`DOCUMENTS_RENDUS`), délégation telle quelle. */
  lireDiapositive(d: { readonly pptx: Uint8Array; readonly diapositive: number }) { return this.interne.lireDiapositive(d) }
}

/**
 * Enveloppe `Index` : seule `reconstruire` est mesurée (objets, durée, issue) ; l'exception d'une reconstruction en échec est relancée.
 * Les autres méthodes délèguent telles quelles.
 */
export const indexObservable = (interne: Index, t: Telemetrie, chrono: Chrono = chronoSysteme): Index =>
  new Proxy(interne, {
    get(cible, propriete) {
      if (propriete !== 'reconstruire') {
        const valeur: unknown = Reflect.get(cible, propriete, cible)
        return typeof valeur === 'function' ? (valeur as (...a: unknown[]) => unknown).bind(cible) : valeur
      }
      return async (objets: Iterable<Objet>): Promise<void> => {
        const liste = [...objets]
        const debut = chrono()
        let issue: 'ok' | 'echec' = 'echec'
        try {
          await cible.reconstruire(liste)
          issue = 'ok'
        } finally {
          const dureeMs = Math.max(0, chrono() - debut)
          sansEchec(() => {
            const instant = t.horloge.maintenant()
            t.mesures.enregistrer({ type: 'index', instant, objets: liste.length, dureeMs, issue })
            if (issue === 'echec') t.mesures.enregistrer({ type: 'erreur', instant, source: 'index', code: 'reconstruction_echec' })
            t.journal.ecrire(issue === 'ok' ? 'info' : 'erreur', 'index_reconstruit', { objets: liste.length, dureeMs: Math.round(dureeMs), issue })
          })
        }
      }
    },
  })

import { useI18n } from 'vue-i18n'
import { useFormat } from '~/composables/useFormat'
import type { CitationNotationApi, SourcePropositionApi } from '~/utils/notation'

/**
 * Libellés des sources lues par l'assistant (UX-E10-L6, audit M5a) : composés des descripteurs rendus par le serveur (nature, titre, date),
 * jamais du nom technique du bloc. `long` pour une citation (« Transcription · 03/12/2026 »), `court` pour la liste du bandeau.
 */
export const useSourcesAssistant = () => {
  const { t, locale } = useI18n()
  const { date } = useFormat()
  const parametres = (s: SourcePropositionApi) => ({ titre: s.titre ?? s.objet ?? '', objet: s.objet ?? '', date: date(s.date) })
  const variante = (s: SourcePropositionApi) => (s.date === null ? `${s.nature}_sans_date` : s.nature)
  const long = (s: SourcePropositionApi | null): string => (s === null ? t('assistant.source.inconnue') : t(`assistant.source.${variante(s)}`, parametres(s)))
  const court = (s: SourcePropositionApi): string => t(`assistant.source_court.${variante(s)}`, parametres(s))
  const liste = (sources: readonly SourcePropositionApi[]): string => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(sources.map(court))
  const citation = (c: CitationNotationApi): string => {
    let source = long(c.source)
    if (c.repere !== null) source = t('assistant.preuve.avec_repere', { source, repere: c.repere })
    if (c.locuteur !== null) source = t('assistant.preuve.avec_locuteur', { source, locuteur: c.locuteur })
    return t('assistant.preuve.citation', { source, extrait: c.extrait })
  }
  return { long, court, liste, citation }
}

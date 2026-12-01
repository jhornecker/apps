import { err, type Result } from '@cadre/domaine'
import type { DepsChat } from '../chat/deps.ts'
import type { ErreurAssistant, StatutAppelIa } from '../ports/assistant.ts'
import type { DemandeTour, TourModele } from '../ports/conversation.ts'

/**
 * Un tour de modèle, tracé : mesure la durée, appelle le port conversationnel, écrit la trace du journal IA (`usage:
 * conversation`) et la ligne de diagnostic `assistant_appel`. Jamais le contenu des messages, des outils ni des réponses.
 */
export const appelerTour = async (deps: DepsChat, utilisateur: string, demande: DemandeTour): Promise<Result<TourModele, ErreurAssistant>> => {
  const debut = Date.now()
  let r: Result<TourModele, ErreurAssistant>
  try {
    r = await (deps.conversationnel?.tourner(demande) ?? Promise.resolve(err<ErreurAssistant>({ code: 'assistant_indisponible' })))
  } catch {
    // Un adaptateur qui lève (hors Result) est une indisponibilité : mode dégradé, appel tracé.
    r = err({ code: 'assistant_indisponible' })
  }
  const duree = Date.now() - debut
  let statut: StatutAppelIa
  if (r.ok) statut = 'ok'
  else if (r.erreur.code === 'assistant_indisponible') statut = 'indisponible'
  else if (r.erreur.code === 'quota_atteint') statut = 'quota'
  else statut = 'erreur'
  try {
    await deps.traces?.tracer({
      date: deps.horloge.aujourdhui(), utilisateur, usage: 'conversation', objet: demande.objet,
      modele: r.ok ? r.valeur.modele : null, versionPrompt: r.ok ? r.valeur.versionPrompt : null, dureeMs: duree,
      jetonsEntree: r.ok ? r.valeur.jetonsEntree : 0, jetonsSortie: r.ok ? r.valeur.jetonsSortie : 0, statut,
    })
  } catch {
    // La trace est un journal : son échec ne coupe pas la conversation.
  }
  try {
    deps.diagnostic?.({
      evenement: 'assistant_appel', usage: 'conversation', objet: demande.objet, statut: r.ok ? 'ok' : r.erreur.code, dureeMs: duree,
      caracteresEntree: demande.donnees.reduce((n, d) => n + d.contenu.length, 0) + demande.messages.length,
      ...(r.ok ? { modele: r.valeur.modele, jetonsEntree: r.valeur.jetonsEntree, jetonsSortie: r.valeur.jetonsSortie, caracteresReponse: r.valeur.texte.length, arret: r.valeur.arret } : {}),
    })
  } catch {
    // Le diagnostic ne coupe jamais un appel.
  }
  return r
}

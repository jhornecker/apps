import type { Instant, Proposition } from '@cadre/domaine'

/** Délai de la reprise après une interruption ou un arrêt : la proposition expire 30 minutes après (`expireLe` repart à l'interruption). */
export const REPRISE_MIN = 30

/** Une masse `en_cours` sans progrès depuis ce délai (minutes) est orpheline (le serveur s'est arrêté) : `reprendreMasse` l'accepte. Le progrès est daté au début, puis à chaque paquet. */
export const MASSE_SANS_PROGRES_MIN = 5

/**
 * Une masse peut-elle être reprise maintenant ? **Seule source de vérité** : `reprendreMasse` l'applique et la vue la sert au client (`gestes.reprendre`).
 * Reprenable : une application interrompue ou arrêtée dont la reprise n'a pas expiré (30 minutes), ou une application orpheline (`en_cours` sans progrès
 * depuis `MASSE_SANS_PROGRES_MIN` minutes, sans autre borne). Jamais pour une proposition sans masse.
 */
export const masseReprenable = (p: Pick<Proposition, 'statut' | 'erreur' | 'expireLe' | 'creeLe' | 'masse'>, maintenant: Instant): boolean => {
  if (p.masse === null) return false
  const ms = Date.parse(maintenant)
  const apresArret = p.statut === 'echec' && (p.erreur?.code === 'masse_interrompue' || p.erreur?.code === 'masse_arretee') && Date.parse(p.expireLe) > ms
  const orpheline = p.statut === 'en_cours' && ms - Date.parse(p.masse.progresLe ?? p.creeLe) >= MASSE_SANS_PROGRES_MIN * 60_000
  return apresArret || orpheline
}

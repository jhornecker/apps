import { composerUseCases, type BilanEnvoi, type DepsApplication, type Identite } from '@cadre/application'

/** Identité du planificateur : l'envoi des alertes est réservé à l'architecte, et le journal d'accès le nomme. */
export const IDENTITE_SYSTEME: Identite = { utilisateur: () => ({ id: 'systeme', roles: ['architecte'] }) }

export type OptionsPlanificateur = {
  readonly intervalleMin: number
  readonly deps: Omit<DepsApplication, 'identite'>
  /** Une ligne par passage : comptes seulement, jamais d'adresse ni de titre. */
  readonly journaliser?: (ligne: string) => void
}

/**
 * Passage périodique des alertes. Le journal d'envoi rend chaque passage idempotent : on peut donc passer souvent,
 * redémarrer ou lancer deux instances sans doublon (sauf passages strictement simultanés). Retourne l'arrêt.
 */
export const demarrerPlanificateur = (options: OptionsPlanificateur): (() => void) => {
  if (options.intervalleMin <= 0) return () => undefined
  const ecrire = options.journaliser ?? ((l: string) => console.info(l))
  let enCours = false
  const passer = async (): Promise<BilanEnvoi | undefined> => {
    if (enCours) return undefined
    enCours = true
    try {
      const r = await composerUseCases({ ...options.deps, identite: IDENTITE_SYSTEME }).envoyerAlertes()
      ecrire(JSON.stringify({ evenement: 'notifications', ...(r.ok ? { ...r.valeur, sansAdresse: r.valeur.sansAdresse.length } : { erreur: r.erreur.code }) }))
      return r.ok ? r.valeur : undefined
    } catch {
      // Panne technique (disque, index) : le passage suivant réessaie ; aucun détail dans le journal.
      ecrire(JSON.stringify({ evenement: 'notifications', erreur: 'erreur_interne' }))
      return undefined
    } finally {
      enCours = false
    }
  }
  const minuteur = setInterval(() => void passer(), options.intervalleMin * 60_000)
  minuteur.unref()
  return () => clearInterval(minuteur)
}

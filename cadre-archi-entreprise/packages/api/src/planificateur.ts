import { composerUseCases, type BilanEnvoi, type DepsApplication, type Identite } from '@cadre/application'
import { synchronisationDue } from '@cadre/domaine'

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

/** Vérification de l'échéance hebdomadaire de la synchronisation endoflife.date (LLD N5-4) : toutes les 6 heures. */
export const VERIFICATION_SYNCHRONISATION_MS = 6 * 3_600_000

export type OptionsSynchronisation = {
  readonly deps: Omit<DepsApplication, 'identite'>
  readonly intervalleMs?: number
  /** Une ligne par passage : comptes seulement, jamais de contenu. */
  readonly journaliser?: (ligne: string) => void
}

/**
 * Passage hebdomadaire de la synchronisation des technologies (UX-E10-F05, LLD N5-4) : vérifie l'échéance au démarrage puis toutes les
 * 6 heures, et ne synchronise que si le dernier passage date de 7 jours ou plus (`synchronisationDue`), ce qui survit aux redémarrages.
 * Ne démarre pas si la source est inactive. Rend l'arrêt, et `verifier` pour les tests.
 */
export const demarrerSynchronisationTechnologies = (options: OptionsSynchronisation): { arreter: () => void; verifier: () => Promise<boolean> } => {
  const source = options.deps.sourceCycleDeVie
  if (source?.actif !== true) return { arreter: () => undefined, verifier: () => Promise.resolve(false) }
  const ecrire = options.journaliser ?? ((l: string) => console.info(l))
  let enCours = false
  const verifier = async (): Promise<boolean> => {
    if (enCours) return false
    enCours = true
    try {
      const derniere = (await options.deps.journalSynchronisation?.dernier())?.le ?? null
      if (!synchronisationDue(derniere, options.deps.horloge.maintenant())) return false
      const r = await composerUseCases({ ...options.deps, identite: IDENTITE_SYSTEME }).synchroniserTechnologies()
      ecrire(JSON.stringify({
        evenement: 'synchronisation_technologies',
        ...(r.ok ? { produits: r.valeur.produits.length, erreurs: r.valeur.produits.filter((p) => p.statut === 'erreur').length, changements: r.valeur.changements.length, nouvellesVersions: r.valeur.nouvellesVersions.length } : { erreur: r.erreur.code }),
      }))
      return r.ok
    } catch {
      ecrire(JSON.stringify({ evenement: 'synchronisation_technologies', erreur: 'erreur_interne' }))
      return false
    } finally {
      enCours = false
    }
  }
  void verifier()
  const minuteur = setInterval(() => void verifier(), options.intervalleMs ?? VERIFICATION_SYNCHRONISATION_MS)
  minuteur.unref()
  return { arreter: () => clearInterval(minuteur), verifier }
}

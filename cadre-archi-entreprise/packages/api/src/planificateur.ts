import { composerUseCases, reglageSynchronisation, type BilanEnvoi, type DepsApplication, type Identite } from '@cadre/application'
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
      const cas = composerUseCases({ ...options.deps, identite: IDENTITE_SYSTEME })
      const r = await cas.envoyerAlertes()
      ecrire(JSON.stringify({ evenement: 'notifications', ...(r.ok ? { ...r.valeur, sansAdresse: r.valeur.sansAdresse.length } : { erreur: r.erreur.code }) }))
      // Idées à l'étude dont l'échéance est passée (I5, LLD § 5 bis.2) : archivées par `systeme` ; idempotent, comptes seulement dans le journal.
      const e = await cas.expirerIdees()
      if (!e.ok || e.valeur.archivees.length > 0) ecrire(JSON.stringify({ evenement: 'idees_expirees', ...(e.ok ? { archivees: e.valeur.archivees.length } : { erreur: e.erreur.code }) }))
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

/** Issue d'une vérification : passage fait, rien à faire, réglage désactivé, journal illisible, ou échec. */
export type IssueVerification = 'passage' | 'pas_du' | 'reglage_desactive' | 'journal_invalide' | 'echec'

/**
 * Passage hebdomadaire de la synchronisation des technologies (UX-E10-F05, LLD N5-1, N5-4). Démarre dès que le déploiement le permet
 * (source active), puis à chaque vérification (au démarrage, puis toutes les 6 heures) relit le réglage de l'outil (`synchronisationAuto`) :
 * désactivé, rien ne part. Ne synchronise que si `synchronisationDue` (aucun passage abouti depuis 7 jours) ; un passage sans produit
 * lu ne compte pas, la vérification suivante réessaie. Journal illisible : ligne `journal_invalide` à chaque vérification, aucun passage
 * (sans journal, le passage ne pourrait pas être daté et repartirait en boucle). Rend l'arrêt, et `verifier` pour les tests.
 */
export const demarrerSynchronisationTechnologies = (options: OptionsSynchronisation): { arreter: () => void; verifier: () => Promise<IssueVerification> } => {
  const deps = options.deps
  if (deps.sourceCycleDeVie?.actif !== true) return { arreter: () => undefined, verifier: () => Promise.resolve('reglage_desactive') }
  const ecrire = options.journaliser ?? ((l: string) => console.info(l))
  const ligne = (champs: Record<string, string | number>): void => ecrire(JSON.stringify({ evenement: 'synchronisation_technologies', ...champs }))
  let enCours = false
  const verifier = async (): Promise<IssueVerification> => {
    if (enCours) return 'pas_du'
    enCours = true
    try {
      if (!(await reglageSynchronisation(deps))) return 'reglage_desactive'
      const journal = (await deps.journalSynchronisation?.lire()) ?? { dernier: null, erreur: null }
      if (journal.erreur !== null) {
        ligne({ erreur: journal.erreur })
        return 'journal_invalide'
      }
      if (!synchronisationDue(journal.dernier, deps.horloge.maintenant())) return 'pas_du'
      const r = await composerUseCases({ ...deps, identite: IDENTITE_SYSTEME }).synchroniserTechnologies()
      if (!r.ok) {
        ligne({ erreur: r.erreur.code })
        return 'echec'
      }
      ligne({ produits: r.valeur.produits.length, erreurs: r.valeur.produits.filter((p) => p.statut === 'erreur').length, changements: r.valeur.changements.length, nouvellesVersions: r.valeur.nouvellesVersions.length })
      return 'passage'
    } catch {
      ligne({ erreur: 'erreur_interne' })
      return 'echec'
    } finally {
      enCours = false
    }
  }
  void verifier()
  const minuteur = setInterval(() => void verifier(), options.intervalleMs ?? VERIFICATION_SYNCHRONISATION_MS)
  minuteur.unref()
  return { arreter: () => clearInterval(minuteur), verifier }
}

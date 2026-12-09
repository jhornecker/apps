import type { Horloge } from '@cadre/application'

/** Fuseau de l'organisation par défaut : le « jour » d'un utilisateur français ne change pas à minuit UTC. */
export const FUSEAU_PAR_DEFAUT = 'Europe/Paris'

/** Vrai quand le fuseau est un nom IANA connu de l'environnement d'exécution. */
export const fuseauValide = (fuseau: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: fuseau })
    return true
  } catch {
    return false
  }
}

/** Jour calendaire (`AAAA-MM-JJ`) de l'instant donné dans le fuseau donné. */
export const jourDansFuseau = (instant: Date, fuseau: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant)

/**
 * Horloge du système : `maintenant` reste un instant UTC, `aujourdhui` est le jour dans le fuseau de l'organisation
 * (à 00 h 30 à Paris, c'est déjà le lendemain). `maintenantReel` est injectable pour les tests.
 */
export const creerHorlogeSysteme = (fuseau: string = FUSEAU_PAR_DEFAUT, maintenantReel: () => Date = () => new Date()): Horloge => ({
  maintenant: () => maintenantReel().toISOString(),
  aujourdhui: () => jourDansFuseau(maintenantReel(), fuseau),
})

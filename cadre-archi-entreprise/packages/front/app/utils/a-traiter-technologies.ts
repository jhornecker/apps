import type { EcranTechnologiesApi, LigneCatalogue } from '~/api/technologies.types'

/**
 * SIMULÉ (maquette « À traiter », 18 déc.) : le calcul du bloc « À traiter » est fait ici à partir de l'écran servi ; il passera côté serveur
 * (LLD courte, après validation du porteur). Ne contient aucune règle métier propre : il regroupe ce que le serveur rend déjà.
 * Reste à écrire côté serveur : rattachement automatique, version de la source ajoutée d'office, position héritée « à confirmer »,
 * date corrigée changée par la source.
 */
export type ATraiter = {
  /** Technologies à rattacher à endoflife.date (proposition ambiguë ou absente). */
  rattachements: number
  /** Versions utilisées par au moins une application et sans position. */
  sansPosition: LigneCatalogue[]
  /** Versions hors support encore utilisées. */
  horsSupport: LigneCatalogue[]
  /** Erreur de la dernière synchronisation, ou `null`. */
  erreur: 'journal_invalide' | null
  total: number
}

export const aTraiter = (e: EcranTechnologiesApi): ATraiter => {
  const lignes = e.groupes.flatMap((g) => g.lignes).filter((l) => l.cycle !== null && l.applications > 0)
  const sansPosition = lignes.filter((l) => l.position === null)
  const horsSupport = lignes.filter((l) => l.niveau === 'hors_support' || l.finAtteinte)
  const rattachements = e.rattachement.compteurs.nonRattachees
  const erreur = e.synchronisation.erreur
  return { rattachements, sansPosition, horsSupport, erreur, total: rattachements + sansPosition.length + horsSupport.length + (erreur ? 1 : 0) }
}

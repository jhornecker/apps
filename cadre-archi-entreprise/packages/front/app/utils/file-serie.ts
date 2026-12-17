/**
 * File d'écritures : chaque saisie attend la fin de la précédente au lieu d'être ignorée. Un champ quitté avec Tab envoie sa valeur pendant
 * que l'écriture du champ précédent est encore en cours ; sans file, cette valeur serait perdue sans un mot.
 */
export const creerFileSerie = (): (<T>(tache: () => Promise<T>) => Promise<T>) => {
  let suite: Promise<unknown> = Promise.resolve()
  return <T>(tache: () => Promise<T>): Promise<T> => {
    const prochaine = suite.then(tache, tache)
    suite = prochaine.catch(() => undefined)
    return prochaine
  }
}

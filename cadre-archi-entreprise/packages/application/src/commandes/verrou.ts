const FILES = new Map<string, Promise<unknown>>()

/**
 * Exécute `tache` en exclusivité pour une clé (un ID d'objet, ou `creation:<type>`) : les commandes concurrentes
 * du même objet s'enchaînent, sans perdre la modification de la précédente. Portée : un processus (l'API en est un seul).
 */
export const avecVerrou = async <T>(cle: string, tache: () => Promise<T>): Promise<T> => {
  const precedente = FILES.get(cle) ?? Promise.resolve()
  const suite = precedente.then(tache, tache)
  const queue = suite.catch(() => undefined)
  FILES.set(cle, queue)
  try {
    return await suite
  } finally {
    if (FILES.get(cle) === queue) FILES.delete(cle)
  }
}

/**
 * Exclusivité de toute écriture du référentiel. Certaines commandes modifient plusieurs objets (décision d'un ADR et
 * règles qu'il touche, validation d'un ordre du jour) : un verrou unique évite tout entrelacement, sans risque
 * d'interblocage. Pas de réentrance : une commande ne l'appelle qu'une fois, au plus haut niveau.
 */
export const enEcriture = <T>(tache: () => Promise<T>): Promise<T> => avecVerrou('ecritures', tache)

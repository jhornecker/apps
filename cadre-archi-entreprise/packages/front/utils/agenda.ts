/** Une séance de l'agenda d'une instance, telle que la rend `GET /agenda` (calculée par le serveur). */
export type SeanceApi = { id: string; titre: string; date: string; statut: string; dureeMin: number; decisions: number }
export type AgendaApi = { typeInstance: string; portefeuille: string | null; seances: readonly SeanceApi[]; prochaine: string | null }

/** Titre d'un agenda : le type d'instance, suivi du portefeuille quand l'instance en a un. */
export const libelleAgenda = (a: AgendaApi, libelleType: (code: string) => string, libellePortefeuille: (code: string) => string): string =>
  a.portefeuille === null ? libelleType(a.typeInstance) : `${libelleType(a.typeInstance)} · ${libellePortefeuille(a.portefeuille)}`

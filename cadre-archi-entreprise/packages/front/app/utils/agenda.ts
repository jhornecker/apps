/** Une séance de l'agenda d'une instance, telle que la rend `GET /agenda` (calculée par le serveur). */
export type SeanceApi = { id: string; titre: string; date: string; statut: string; dureeMin: number; decisions: number }
export type AgendaApi = { typeInstance: string; portefeuille: string | null; seances: readonly SeanceApi[]; prochaine: string | null }

/** Titre d'un agenda : le type d'instance, suivi du portefeuille quand l'instance en a un. */
export const libelleAgenda = (a: AgendaApi, libelleType: (code: string) => string, libellePortefeuille: (code: string) => string): string =>
  a.portefeuille === null ? libelleType(a.typeInstance) : `${libelleType(a.typeInstance)} · ${libellePortefeuille(a.portefeuille)}`

/** Une séance posée dans le calendrier : celle de l'agenda, avec l'instance (type, portefeuille) dont elle relève. */
export type SeanceCalendrier = SeanceApi & { typeInstance: string; portefeuille: string | null }
/** Mise à plat des agendas par instance en une liste de séances (le calendrier les range par jour). */
export const aplatirAgendas = (agendas: readonly AgendaApi[]): readonly SeanceCalendrier[] =>
  agendas.flatMap((a) => a.seances.map((s) => ({ ...s, typeInstance: a.typeInstance, portefeuille: a.portefeuille })))

/** Les échéances des 30 prochains jours, telles que les rend `GET /agenda/echeances` (fenêtre bornée par le serveur). */
export type EcheanceApi = {
  id: string; titre: string; date: string; statut: string; dureeMin: number; typeInstance: string; portefeuille: string | null
  decisions: readonly { id: string; titre: string; statut: string }[]
}
export type EcheancesApi = { aujourdhui: string; jusquau: string; horizonJours: number; seances: readonly EcheanceApi[] }

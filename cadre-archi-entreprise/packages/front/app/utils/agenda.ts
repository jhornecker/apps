import type { SeanceApi, AgendaApi } from '~/api/instances.types'
export type { SeanceApi, AgendaApi, EcheanceApi, EcheancesApi } from '~/api/instances.types'

/** Titre d'un agenda : le type d'instance, suivi du portefeuille quand l'instance en a un. */
export const libelleAgenda = (a: AgendaApi, libelleType: (code: string) => string, libellePortefeuille: (code: string) => string): string =>
  a.portefeuille === null ? libelleType(a.typeInstance) : `${libelleType(a.typeInstance)} · ${libellePortefeuille(a.portefeuille)}`

/** Une séance posée dans le calendrier : celle de l'agenda, avec l'instance (type, portefeuille) dont elle relève. */
export type SeanceCalendrier = SeanceApi & { typeInstance: string; portefeuille: string | null }
/** Mise à plat des agendas par instance en une liste de séances (le calendrier les range par jour). */
export const aplatirAgendas = (agendas: readonly AgendaApi[]): readonly SeanceCalendrier[] =>
  agendas.flatMap((a) => a.seances.map((s) => ({ ...s, typeInstance: a.typeInstance, portefeuille: a.portefeuille })))


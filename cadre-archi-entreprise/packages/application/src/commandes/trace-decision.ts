import { numeroFinal, err, ok, type PersonneDesignee, type Decision, type DateIso, type EvenementDecision, type IssueDecision, type Result, type InstanceId, type TacheDecision } from '@cadre/domaine'
import { validation } from './commun.ts'
import type { ErreurCommande } from './commun.ts'

/** Motif : texte non vide, plafonné (la même règle pour toute issue et toute transition tracée). */
export const MOTIF_MAX = 4000

export const motifValide = (motif: string | undefined): Result<string, ErreurCommande> => {
  const m = (motif ?? '').trim()
  if (m === '') return err(validation('motif', 'motif_requis'))
  if (m.length > MOTIF_MAX) return err(validation('motif', 'trop_long'))
  return ok(m)
}

/** Événement de trace : l'auteur et la date viennent du serveur, jamais de l'appelant. */
export const evenementDecision = (
  adr: Pick<Decision, 'statut'>,
  contexte: { date: DateIso; auteur: string },
  detail: { nature: EvenementDecision['nature']; vers: Decision['statut']; motif: string; issue?: IssueDecision | null; revue?: InstanceId | null; pour?: PersonneDesignee | null },
): EvenementDecision => ({
  date: contexte.date,
  auteur: contexte.auteur,
  nature: detail.nature,
  issue: detail.issue ?? null,
  de: adr.statut,
  vers: detail.vers,
  revue: detail.revue ?? null,
  motif: detail.motif,
  pour: detail.pour ?? null,
})

export type NouvelleTache = { libelle: string; responsable: PersonneDesignee; echeance: DateIso }

/** Prochain numéro de tâche de l'ADR : `T-01`, `T-02`… (jamais réutilisé, les tâches ne sont pas supprimées). */
export const prochaineTache = (taches: readonly TacheDecision[]): string => {
  const max = taches.reduce((m, t) => Math.max(m, numeroFinal(t.id)), 0)
  return `T-${String(max + 1).padStart(2, '0')}`
}

/** Tâches nées d'une décision : rattachées à la revue (ou `null`, hors séance) et à l'issue qui les demande. */
export const tachesDeDecision = (
  existantes: readonly TacheDecision[],
  nouvelles: readonly NouvelleTache[],
  contexte: { date: DateIso; auteur: string; revue: InstanceId | null; issue: IssueDecision },
): TacheDecision[] => {
  const sortie: TacheDecision[] = [...existantes]
  for (const n of nouvelles) {
    sortie.push({
      id: prochaineTache(sortie), libelle: n.libelle, responsable: n.responsable, echeance: n.echeance, statut: 'todo',
      revue: contexte.revue, issue: contexte.issue, creeLe: contexte.date, creePar: contexte.auteur, clotureLe: null, cloturePar: null, motif: '',
    })
  }
  return sortie
}

export const tachesOuvertes = (adr: Pick<Decision, 'taches'>): number => adr.taches.filter((t) => t.statut === 'todo').length

import { err, ok, type Adr, type DateIso, type EvenementAdr, type IssueDecision, type Result, type RevId, type TacheAdr } from '@cadre/domaine'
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
export const evenementAdr = (
  adr: Pick<Adr, 'statut'>,
  contexte: { date: DateIso; auteur: string },
  detail: { nature: EvenementAdr['nature']; vers: Adr['statut']; motif: string; issue?: IssueDecision | null; revue?: RevId | null },
): EvenementAdr => ({
  date: contexte.date,
  auteur: contexte.auteur,
  nature: detail.nature,
  issue: detail.issue ?? null,
  de: adr.statut,
  vers: detail.vers,
  revue: detail.revue ?? null,
  motif: detail.motif,
})

export type NouvelleTache = { libelle: string; responsable: string; echeance: DateIso }

/** Prochain numéro de tâche de l'ADR : `T-01`, `T-02`… (jamais réutilisé, les tâches ne sont pas supprimées). */
export const prochaineTache = (taches: readonly TacheAdr[]): string => {
  const max = taches.reduce((m, t) => Math.max(m, Number(/(\d+)$/.exec(t.id)?.[1] ?? 0)), 0)
  return `T-${String(max + 1).padStart(2, '0')}`
}

/** Tâches nées d'une décision : rattachées à la revue (ou `null`, hors séance) et à l'issue qui les demande. */
export const tachesDeDecision = (
  existantes: readonly TacheAdr[],
  nouvelles: readonly NouvelleTache[],
  contexte: { date: DateIso; auteur: string; revue: RevId | null; issue: IssueDecision },
): TacheAdr[] => {
  const sortie: TacheAdr[] = [...existantes]
  for (const n of nouvelles) {
    sortie.push({
      id: prochaineTache(sortie), libelle: n.libelle, responsable: n.responsable, echeance: n.echeance, statut: 'todo',
      revue: contexte.revue, issue: contexte.issue, creeLe: contexte.date, creePar: contexte.auteur, clotureLe: null, cloturePar: null, motif: '',
    })
  }
  return sortie
}

export const tachesOuvertes = (adr: Pick<Adr, 'taches'>): number => adr.taches.filter((t) => t.statut === 'todo').length

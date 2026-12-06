import { AppId, err, noteProposee, ok, retenirNote, type Application, type AxeNotation, type ModeNote, type NoteRetenue, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { entreesProposition, evaluationRetenueDe, technologiesDe } from '../requetes/notation.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type SaisieNoteRetenue = { mode: ModeNote; note?: number | undefined; motif?: string | null | undefined }

export type EntreeRetenirNotes = {
  id: string
  /** Non fourni : inchangé ; `null` : la note retenue est effacée (RG-NRE-05). */
  sante?: SaisieNoteRetenue | null | undefined
  adequation?: SaisieNoteRetenue | null | undefined
}

const MOTIF_MAX = 500

/**
 * Retient la note d'un ou deux axes (UX-E10-F02, RG-NRE-01 à 05, 11) : proposée (recopiée au moment du geste), forcée ou manuelle ;
 * motif facultatif (EPIC Q6). Pose la date de revue de la notation (F03, RG-REV-01, 07) seulement si au moins un axe est retenu (effacer seul ne vaut pas revue). Rien n'est écrit si un axe est refusé.
 */
export const retenirNotes =
  (deps: DepsEcriture) =>
  async (entree: EntreeRetenirNotes): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'retenirNotes', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
    if (entree.sante === undefined && entree.adequation === undefined) return err(validation('', 'aucun_champ'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      const app = lu.valeur
      const le = deps.horloge.aujourdhui()
      const technologies = await technologiesDe(app, async (i) => { const r = await deps.depot.lire(i); return r.ok ? r.valeur : undefined })
      const entrees = entreesProposition(app, technologies, le, evaluationRetenueDe(app, await deps.depot.lister('evaluation')))
      const champs: Record<string, unknown> = {}
      const motifs: string[] = []
      let retenue = false
      for (const axe of ['sante', 'adequation'] as const satisfies readonly AxeNotation[]) {
        const saisie = entree[axe]
        if (saisie === undefined) continue
        const [cleNote, cleRetenue] = axe === 'sante' ? ['santeTechnique', 'retenueSante'] : ['adequationFonctionnelle', 'retenueAdequation']
        if (saisie === null) {
          champs[cleNote] = null
          champs[cleRetenue] = null
          continue
        }
        const motif = typeof saisie.motif === 'string' && saisie.motif.trim() !== '' ? saisie.motif.trim() : null
        if (motif !== null && motif.length > MOTIF_MAX) return err(validation(`${axe}.motif`, 'trop_long'))
        const proposee = noteProposee(axe, entrees).note
        const note = retenirNote(axe, { mode: saisie.mode, note: saisie.note }, proposee)
        if (!note.ok) return note
        champs[cleNote] = note.valeur
        champs[cleRetenue] = { mode: saisie.mode, proposee, motif, provenance: 'saisi', par, le } satisfies NoteRetenue
        retenue = true
        if (motif !== null) motifs.push(motif)
      }
      const motifEcriture = motifs.length === 0 ? null : motifs.join(' · ').slice(0, MOTIF_MAX)
      const ecrit = await enregistrer(deps, { ...app, ...champs, ...(retenue ? { revueNotationLe: le } : {}) }, par, noteAction('retenirNotes', { motif: motifEcriture }))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }

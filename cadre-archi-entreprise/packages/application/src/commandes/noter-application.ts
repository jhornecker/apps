import {
  AppId, Criticite, err, noteProposee, NoteSurCinq, ok, resoudreChoix,
  type Application, type AxeNotation, type CritereSaisi, type Result,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { choixLus, entreesProposition, evaluationRetenueDe, technologiesDe } from '../requetes/notation.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { appliquerAvis, controlerAvis, controlerPrincipes, type EntreeEvaluerFamilles } from './evaluer-familles.ts'
import { appliquerNoteArchitecte } from './noter-architecture.ts'
import { appliquerCriteres } from './renseigner-criteres.ts'
import { motifEcriture, retenirAxe } from './retenir-notes.ts'

/** Choix de retenue d'un axe, tel que le sélecteur de l'onglet le porte : `proposee`, `1` à `5`, `null` (rien de retenu). */
export type ChoixAxe = { choix: string | null; motif?: string | null | undefined }

export type EntreeNoterApplication = {
  id: string
  /** Champ non fourni : inchangé. */
  criticite?: string | undefined
  nombreUtilisateurs?: number | null | undefined
  criteres?: Partial<Record<CritereSaisi, string | null | undefined>> | undefined
  /** Note de l'architecte (niveau 1), `null` l'efface ; le commentaire en place est gardé. */
  architecte?: number | null | undefined
  familles?: EntreeEvaluerFamilles['avis'] | undefined
  sante?: ChoixAxe | undefined
  adequation?: ChoixAxe | undefined
}

/**
 * L'axe change-t-il ? Choix différent de l'état lu ; ou même choix, mais la note ou le mode qu'il donne avec la proposée du moment
 * diffèrent de ceux en place, ou le motif d'une note forcée a changé.
 */
const axeTouche = (app: Application, axe: AxeNotation, choix: string | null, motif: string | null, proposee: number | null): boolean => {
  if (choix !== choixLus(app)[axe]) return true
  if (choix === null) return false
  const retenue = axe === 'sante' ? app.retenueSante : app.retenueAdequation
  const note = axe === 'sante' ? app.santeTechnique : app.adequationFonctionnelle
  const resolu = resoudreChoix(choix, proposee)
  return resolu === null || resolu.note !== note || resolu.mode !== (retenue?.mode ?? 'manuelle') || (resolu.mode === 'forcee' && motif !== (retenue?.motif ?? null))
}

/**
 * Enregistre en une fois la notation saisie dans l'onglet (UX-E10-F08, audit L4 M2) : criticité et utilisateurs, critères, note de
 * l'architecte, avis par famille, choix de retenue. Tout est revalidé, puis l'application est écrite **une seule fois** (note d'écriture
 * `noterApplication`) : un refus n'écrit rien. La proposée se calcule sur les critères envoyés, pas sur ceux déjà stockés. Les commandes
 * unitaires restent pour la saisie directe du parc. Architecte.
 */
export const noterApplication =
  (deps: DepsEcriture) =>
  async (entree: EntreeNoterApplication): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'noterApplication', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
    const criticite = entree.criticite === undefined ? undefined : Criticite.safeParse(entree.criticite)
    if (criticite?.success === false) return err(validation('criticite', 'valeur_invalide'))
    if (entree.architecte !== undefined && entree.architecte !== null && !NoteSurCinq.safeParse(entree.architecte).success) return err(validation('architecte', 'valeur_invalide'))
    if (entree.familles !== undefined && entree.familles.length > 0) {
      const controle = controlerAvis(entree.familles)
      if (!controle.ok) return controle
    }
    return enEcriture(async () => {
      if (entree.familles !== undefined) {
        const principes = await controlerPrincipes(deps, entree.familles)
        if (!principes.ok) return principes
      }
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      const avant = lu.valeur
      const le = deps.horloge.aujourdhui()
      let app: Application = criticite === undefined || criticite.data === avant.criticite ? avant : { ...avant, criticite: criticite.data }
      const criteres = appliquerCriteres(app, { criteres: entree.criteres, nombreUtilisateurs: entree.nombreUtilisateurs }, par, le)
      if (!criteres.ok) return criteres
      app = criteres.valeur
      if (entree.architecte !== undefined) app = appliquerNoteArchitecte(app, entree.architecte, avant.architecture.noteArchitecte?.commentaire ?? null, par, le)
      if (entree.familles !== undefined && entree.familles.length > 0) {
        const avis = appliquerAvis(app, entree.familles, par, le)
        if (!avis.ok) return avis
        app = avis.valeur
      }
      // La proposée suit les critères envoyés (application modifiée en mémoire), comme l'aperçu.
      const technologies = await technologiesDe(app, async (i) => { const r = await deps.depot.lire(i); return r.ok ? r.valeur : undefined })
      const entrees = entreesProposition(app, technologies, le, evaluationRetenueDe(app, await deps.depot.lister('evaluation')))
      const motifs: string[] = []
      let retenue = false
      for (const axe of ['sante', 'adequation'] as const) {
        const saisie = entree[axe]
        if (saisie === undefined) continue
        const valeur = saisie.choix === '' ? null : saisie.choix
        const motif = typeof saisie.motif === 'string' && saisie.motif.trim() !== '' ? saisie.motif.trim() : null
        const proposee = noteProposee(axe, entrees).note
        if (!axeTouche(avant, axe, valeur, motif, proposee)) continue
        const choix = resoudreChoix(valeur, proposee)
        if (valeur !== null && choix === null) return err(validation(axe, 'note_invalide'))
        if (choix === null && (axe === 'sante' ? avant.santeTechnique : avant.adequationFonctionnelle) === null) continue
        const r = retenirAxe(axe, choix === null ? null : { mode: choix.mode, note: choix.note, motif: choix.mode === 'forcee' ? motif : null }, proposee, par, le)
        if (!r.ok) return r
        app = { ...app, ...r.valeur.champs }
        if (r.valeur.retenue) retenue = true
        if (r.valeur.motif !== null) motifs.push(r.valeur.motif)
      }
      if (retenue) app = { ...app, revueNotationLe: le }
      if (JSON.stringify(app) === JSON.stringify(avant)) return ok(avant)
      const ecrit = await enregistrer(deps, app, par, noteAction('noterApplication', { motif: motifEcriture(motifs) }))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }

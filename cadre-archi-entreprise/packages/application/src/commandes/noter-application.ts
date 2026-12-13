import {
  AppId, Criticite, err, noteProposee, ok, resoudreChoix,
  type Application, type AxeNotation, type CritereSaisi, type Regle, type Result,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { choixLus, entreesProposition, technologiesDe } from '../requetes/notation.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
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

/** Contrôles synchrones de l'entrée (identifiant, criticité) ; renvoie la criticité demandée, s'il y en a une. */
const validerEntree = (entree: EntreeNoterApplication): Result<Application['criticite'] | undefined, ErreurCommande> => {
  if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
  const criticite = entree.criticite === undefined ? undefined : Criticite.safeParse(entree.criticite)
  if (criticite?.success === false) return err(validation('criticite', 'valeur_invalide'))
  return ok(criticite?.data)
}

export type RetenueAxe = Extract<ReturnType<typeof retenirAxe>, { ok: true }>['valeur']

/** Retient le choix d'un axe ; `null` si l'axe ne change pas (ou n'a rien à retenir). */
export const retenirUnAxe = (
  axe: AxeNotation, saisie: ChoixAxe, avant: Application, entrees: Parameters<typeof noteProposee>[1], par: string, le: string,
): Result<RetenueAxe | null, ErreurCommande> => {
  const valeur = saisie.choix === '' ? null : saisie.choix
  const motif = typeof saisie.motif === 'string' && saisie.motif.trim() !== '' ? saisie.motif.trim() : null
  const proposee = noteProposee(axe, entrees).note
  if (!axeTouche(avant, axe, valeur, motif, proposee)) return ok(null)
  const choix = resoudreChoix(valeur, proposee)
  if (valeur !== null && choix === null) return err(validation(axe, 'note_invalide'))
  if (choix === null && (axe === 'sante' ? avant.santeTechnique : avant.adequationFonctionnelle) === null) return ok(null)
  return retenirAxe(axe, choix === null ? null : { mode: choix.mode, note: choix.note, motif: choix.mode === 'forcee' ? motif : null }, proposee, par, le)
}

/** Retient le choix de chaque axe saisi (santé, adéquation) ; renvoie l'application mise à jour, les motifs d'écriture et si une retenue a changé. */
const retenirAxes = (
  entree: EntreeNoterApplication, avant: Application, depart: Application, entrees: Parameters<typeof noteProposee>[1], par: string, le: string,
): Result<{ app: Application; motifs: string[]; retenue: boolean }, ErreurCommande> => {
  let app = depart
  const motifs: string[] = []
  let retenue = false
  for (const axe of ['sante', 'adequation'] as const) {
    const saisie = entree[axe]
    if (saisie === undefined) continue
    const r = retenirUnAxe(axe, saisie, avant, entrees, par, le)
    if (!r.ok) return r
    if (r.valeur === null) continue
    app = { ...app, ...r.valeur.champs }
    if (r.valeur.retenue) retenue = true
    if (r.valeur.motif !== null) motifs.push(r.valeur.motif)
  }
  return ok({ app, motifs, retenue })
}

/** Applique en mémoire critères et utilisateurs. */
const appliquerSaisies = (entree: EntreeNoterApplication, depart: Application, par: string, le: string): Result<Application, ErreurCommande> =>
  appliquerCriteres(depart, { criteres: entree.criteres, nombreUtilisateurs: entree.nombreUtilisateurs }, par, le)

/**
 * Enregistre en une fois la notation saisie dans l'onglet (UX-E10-F08, audit L4 M2) : criticité et utilisateurs, critères, choix de retenue. Tout est revalidé, puis l'application est écrite **une seule fois** (note d'écriture
 * `noterApplication`) : un refus n'écrit rien. La proposée se calcule sur les critères envoyés, pas sur ceux déjà stockés. Les commandes
 * unitaires restent pour la saisie directe du parc.
 */
export const noterApplication =
  (deps: DepsEcriture) =>
  async (entree: EntreeNoterApplication): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'noterApplication', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    const criticite = validerEntree(entree)
    if (!criticite.ok) return criticite
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      const avant = lu.valeur
      const le = deps.horloge.aujourdhui()
      let app: Application = criticite.valeur === undefined || criticite.valeur === avant.criticite ? avant : { ...avant, criticite: criticite.valeur }
      const saisie = appliquerSaisies(entree, app, par, le)
      if (!saisie.ok) return saisie
      app = saisie.valeur
      // La proposée suit les critères envoyés (application modifiée en mémoire), comme l'aperçu.
      const technologies = await technologiesDe(app, async (i) => { const r = await deps.depot.lire(i); return r.ok ? r.valeur : undefined })
      const entrees = entreesProposition(app, technologies, le, (await deps.depot.lister('regle')).filter((o): o is Regle => o.type === 'regle'))
      const axes = retenirAxes(entree, avant, app, entrees, par, le)
      if (!axes.ok) return axes
      const { motifs, retenue } = axes.valeur
      app = axes.valeur.app
      if (retenue) app = { ...app, revueNotationLe: le }
      if (JSON.stringify(app) === JSON.stringify(avant)) return ok(avant)
      const ecrit = await enregistrer(deps, app, par, noteAction('noterApplication', { motif: motifEcriture(motifs) }))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }

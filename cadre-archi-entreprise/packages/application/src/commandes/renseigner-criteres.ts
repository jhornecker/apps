import {
  AppId, CRITERES_SAISIS, CriteresNotation, err, NombreUtilisateurs, ok,
  type Application, type CritereSaisi, type Result,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeRenseignerCriteres = {
  id: string
  /** Non fourni : inchangé ; `null` : effacé ; valeur : code neutre du critère. */
  criteres?: Partial<Record<CritereSaisi, string | null | undefined>> | undefined
  nombreUtilisateurs?: number | null | undefined
}

/** Nombre d'utilisateurs saisi : `null` l'efface, une valeur inchangée garde sa trace, absent laisse l'existant. */
const appliquerNombreUtilisateurs = (
  app: Application, saisie: number | null | undefined, par: string, le: string,
): Result<Application['nombreUtilisateurs'], ErreurCommande> => {
  if (saisie === undefined) return ok(app.nombreUtilisateurs)
  if (saisie === null) return ok(null)
  if (app.nombreUtilisateurs?.valeur === saisie) return ok(app.nombreUtilisateurs)
  const n = NombreUtilisateurs.safeParse({ valeur: saisie, provenance: 'saisi', par, le })
  return n.success ? ok(n.data) : err(validation('nombreUtilisateurs', 'valeur_invalide'))
}

/**
 * Critères et nombre d'utilisateurs appliqués en mémoire (partagé avec `noterApplication`) : une valeur posée porte la provenance `saisi`,
 * l'auteur et la date ; une valeur inchangée garde sa trace. Sans changement, rend l'application elle-même.
 */
export const appliquerCriteres = (app: Application, entree: Omit<EntreeRenseignerCriteres, 'id'>, par: string, le: string): Result<Application, ErreurCommande> => {
  for (const c of Object.keys(entree.criteres ?? {})) if (!(CRITERES_SAISIS as readonly string[]).includes(c)) return err(validation(`criteres.${c}`, 'champ_non_modifiable'))
  const criteres: Record<string, unknown> = { ...app.criteres }
  for (const c of CRITERES_SAISIS) {
    const valeur = entree.criteres?.[c]
    if (valeur === undefined) continue
    const actuel = app.criteres[c]
    criteres[c] = valeur === null ? null : actuel?.valeur === valeur ? actuel : { valeur, provenance: 'saisi', par, le }
  }
  const lus = CriteresNotation.safeParse(criteres)
  if (!lus.success) return err(validation(`criteres.${lus.error.issues[0]?.path[0]?.toString() ?? ''}`, 'valeur_invalide'))
  const utilisateurs = appliquerNombreUtilisateurs(app, entree.nombreUtilisateurs, par, le)
  if (!utilisateurs.ok) return utilisateurs
  const nombreUtilisateurs = utilisateurs.valeur
  if (JSON.stringify(lus.data) === JSON.stringify(app.criteres) && JSON.stringify(nombreUtilisateurs) === JSON.stringify(app.nombreUtilisateurs)) return ok(app)
  return ok({ ...app, criteres: lus.data, nombreUtilisateurs })
}

/**
 * Renseigne les critères de notation et le nombre d'utilisateurs (UX-E10-F01, RG-CRI-08, 09, 11) : chaque valeur posée porte la
 * provenance `saisi`, l'auteur et la date ; une valeur inchangée garde sa trace. Ne touche jamais aux notes retenues (F02).
 */
export const renseignerCriteres =
  (deps: DepsEcriture) =>
  async (entree: EntreeRenseignerCriteres): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'renseignerCriteres', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
    for (const c of Object.keys(entree.criteres ?? {})) if (!(CRITERES_SAISIS as readonly string[]).includes(c)) return err(validation(`criteres.${c}`, 'champ_non_modifiable'))
    const fournis = CRITERES_SAISIS.filter((c) => entree.criteres?.[c] !== undefined)
    if (fournis.length === 0 && entree.nombreUtilisateurs === undefined) return err(validation('', 'aucun_champ'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      const app = lu.valeur
      const applique = appliquerCriteres(app, entree, par, deps.horloge.aujourdhui())
      if (!applique.ok) return applique
      if (applique.valeur === app) return ok(app)
      const ecrit = await enregistrer(deps, applique.valeur, par, noteAction('renseignerCriteres'))
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }

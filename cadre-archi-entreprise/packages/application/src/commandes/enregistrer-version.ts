import { datesDeCycleSource, DateIso, enregistrerVersionDans, err, ok, type DatesVersion, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { contenuStable } from './empreinte.ts'
import type { DepsSeuilsNotation } from '../requetes/notation.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { reglageSynchronisation, type DepsCycleDeVie } from './synchroniser-technologies.ts'

export type EntreeEnregistrerVersion = {
  id: string
  cycle: string
  /** Vrai : la version suit endoflife.date (ajout sans date, ou retour à la source d'une version corrigée). */
  suivreSource?: boolean | undefined
  /** Vrai pour un ajout : une version déjà au catalogue est refusée (`cycle_en_double`). */
  ajout?: boolean | undefined
  /** Dates saisies à la main ; non fournies = nulles. */
  dates?: unknown
  motif?: string | null | undefined
}

/**
 * Dates d'une version ajoutée avec `suivreSource` (UX-E43 R2) : le produit est lu **avant** le verrou (comme la synchronisation, N5-7). Cycle absent de la
 * source : refus `cycle_absent_source`. Source indisponible, désactivée ou technologie non rattachée : `null`, la version est ajoutée sans date.
 */
const datesALaSource = async (deps: DepsEcriture & DepsCycleDeVie & DepsSeuilsNotation, entree: EntreeEnregistrerVersion): Promise<Result<{ produit: string; dates: DatesVersion } | null, ErreurCommande>> => {
  if (entree.suivreSource !== true) return ok(null)
  const lu = await charger(deps.depot, entree.id, 'technologie')
  if (!lu.ok) return lu
  const tech = lu.valeur
  const source = deps.sourceCycleDeVie
  if (tech.statut !== 'active' || tech.produitEndoflife === null || tech.versions.some((v) => v.cycle === entree.cycle) || source?.actif !== true) return ok(null)
  if (!(await reglageSynchronisation(deps))) return ok(null)
  const cycles = await source.lireProduit(tech.produitEndoflife)
  if (!cycles.ok) return ok(null)
  const trouve = cycles.valeur.find((c) => c.cycle === entree.cycle)
  return trouve === undefined ? err(validation('cycle', 'cycle_absent_source')) : ok({ produit: tech.produitEndoflife, dates: datesDeCycleSource(trouve) })
}

/**
 * Ajoute ou corrige une version (UX-E10-F04, RG-TEC-02, 04, 11 ; LLD N4-5) : architecte. Corriger une version synchronisée exige un motif
 * et garde la valeur de la source à côté. Un changement de fin est daté par `preparer` (signal `referentiel_techno`, N4-6).
 */
export const enregistrerVersion =
  (deps: DepsEcriture & DepsCycleDeVie & DepsSeuilsNotation) =>
  async (entree: EntreeEnregistrerVersion): Promise<Result<Technologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'enregistrerVersion', entree.id)
    if (!acces.ok) return acces
    const datesSource = await datesALaSource(deps, entree)
    if (!datesSource.ok) return datesSource
    const jour = deps.horloge.aujourdhui()
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'technologie')
      if (!lu.ok) return lu
      if (lu.valeur.statut !== 'active') return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
      // Dates lues avant le verrou : retenues seulement si la technologie suit toujours le même produit (sinon ajoutée sans date, le passage suivant complète).
      const lues = datesSource.valeur !== null && datesSource.valeur.produit === lu.valeur.produitEndoflife ? datesSource.valeur.dates : null
      const apres = enregistrerVersionDans(lu.valeur, { ...entree, datesSource: lues, jour })
      if (!apres.ok) return apres
      if (contenuStable(apres.valeur) === contenuStable(lu.valeur)) return ok(lu.valeur)
      const motif = apres.valeur.versions.find((v) => v.cycle === entree.cycle)?.motif ?? null
      // Une saisie sur une technologie suivie à la main vaut relecture (UX-E43 R6).
      const retenue = apres.valeur.suiviEndoflife === 'manuel' ? { ...apres.valeur, relueLe: DateIso.parse(jour) } : apres.valeur
      const ecrit = await enregistrer(deps, retenue, acces.valeur.id, noteAction('enregistrerVersion', { motif }))
      return ecrit.ok ? ok(ecrit.valeur as Technologie) : ecrit
    })
  }

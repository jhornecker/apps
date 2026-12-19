import { comparerCodes,
  AppId, applicationsDeVersion, err, MAX_CHANGEMENTS_JOURNAL, ok, convertirTechnologie, rattachementsAutomatiques, synchroniserTechnologie,
  type Application, type ChangementVersion, type TecId, type CycleSource, type ErreurSourceCycleDeVie, type JournalSynchronisation, type ProduitLu, type Result, type Technologie,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { listeProduits } from './produits-endoflife.ts'
import { type DepsSeuilsNotation } from '../requetes/notation.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/** Dépendances facultatives de F05 : sans source (ou source inactive), la synchronisation est refusée (`desactive`). */
export { reglageSynchronisation, type DepsCycleDeVie } from './reglage-synchronisation.ts'
import { reglageSynchronisation, type DepsCycleDeVie } from './reglage-synchronisation.ts'

/** `id` : une seule technologie (ligne par ligne) ; sans `id`, toutes d'un coup. */
export type EntreeSynchroniser = { id?: string | undefined }

/** Lectures simultanées de la source au plus (la commande à la demande reste courte sans charger la source). */
export const LECTURES_SIMULTANEES = 4

/** Applique `f` à chaque élément, `limite` à la fois au plus ; l'ordre des résultats suit celui des éléments. */
const enParallele = async <T, R>(elements: readonly T[], limite: number, f: (e: T) => Promise<R>): Promise<R[]> => {
  const resultats: R[] = new Array<R>(elements.length)
  let suivant = 0
  const ouvrier = async (): Promise<void> => {
    while (suivant < elements.length) {
      const i = suivant
      suivant += 1
      resultats[i] = await f(elements[i] as T)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limite, elements.length) }, ouvrier))
  return resultats
}

/**
 * Rattachement d'office (UX-E43 R1) avant la lecture des produits : les technologies non rattachées dont le nom est exactement dans la liste officielle
 * (en cache 24 h) reçoivent leur produit (note `rattachementAutomatique`, identité de l'appelant). Liste indisponible ou désactivée : rien, le prochain passage réessaie.
 */
const rattacherDOffice = async (deps: DepsEcriture & DepsCycleDeVie & DepsSeuilsNotation, par: string, seule?: string): Promise<Result<{ technologie: TecId; produit: string }[], ErreurCommande>> => {
  const toutes = (await deps.depot.lister('technologie')).filter((o): o is Technologie => o.type === 'technologie')
  if (!toutes.some((t) => t.statut === 'active' && t.produitEndoflife === null && t.suiviEndoflife === null)) return ok([])
  const liste = await listeProduits(deps)()
  if (liste.etat !== 'verifiee') return ok([])
  const poses: { technologie: TecId; produit: string }[] = []
  for (const r of rattachementsAutomatiques(toutes, liste.produits)) {
    if (seule !== undefined && r.technologie !== seule) continue
    const ecrit = await enEcriture(async (): Promise<Result<null, ErreurCommande>> => {
      const relue = await charger(deps.depot, r.technologie, 'technologie')
      if (!relue.ok) return relue
      // Relue sous le verrou : une technologie rattachée ou retirée entre-temps n'est pas touchée.
      if (relue.valeur.statut !== 'active' || relue.valeur.produitEndoflife !== null || relue.valeur.suiviEndoflife !== null) return ok(null)
      // Un produit posé entre-temps sur une autre technologie active (création, « Choisir… ») : le cas devient ambigu, rien d'office.
      const autres = (await deps.depot.lister('technologie')).filter((o): o is Technologie => o.type === 'technologie')
      if (autres.some((t) => t.id !== relue.valeur.id && t.statut === 'active' && t.produitEndoflife === r.produit)) return ok(null)
      const e = await enregistrer(deps, { ...relue.valeur, produitEndoflife: r.produit }, par, noteAction('rattachementAutomatique'))
      if (!e.ok) return e
      poses.push({ technologie: relue.valeur.id, produit: r.produit })
      return ok(null)
    })
    if (!ecrit.ok) return ecrit
  }
  return ok(poses)
}

/**
 * Synchronise les technologies avec endoflife.date (UX-E10-F05, RG-EOL-04 à 07 ; LLD N5-3, N5-6, N5-7) : architecte (le planificateur
 * passe l'identité système). Refus : déploiement sans source (`desactive`, verrou), réglage de l'outil désactivé
 * (`synchronisation_desactivee` : aucun appel sortant, pas même à la demande ; LLD N5-1). Les produits sont lus d'abord, hors du verrou,
 * 4 à la fois ; chaque technologie est ensuite relue et écrite sous le verrou, seulement si elle change (idempotence). Un produit en erreur
 * n'empêche pas les autres. Le journal est écrit à chaque passage ; un passage sans produit lu ne date pas la synchronisation (`synchronisationDue`).
 */
export const synchroniserTechnologies =
  (deps: DepsEcriture & DepsCycleDeVie & DepsSeuilsNotation) =>
  async (entree: EntreeSynchroniser = {}): Promise<Result<JournalSynchronisation, ErreurCommande>> => {
    const acces = autoriser(deps, 'synchroniserTechnologies')
    if (!acces.ok) return acces
    const source = deps.sourceCycleDeVie
    if (source?.actif !== true) return err(validation('', 'desactive'))
    if (!(await reglageSynchronisation(deps))) return err(validation('', 'synchronisation_desactivee'))
    const par = acces.valeur.id
    const seule = entree.id
    if (seule !== undefined) {
      const cible = await charger(deps.depot, seule, 'technologie')
      if (!cible.ok) return cible
      if (cible.valeur.statut !== 'active') return err({ code: 'etat_incompatible', id: cible.valeur.id, statut: cible.valeur.statut })
    }
    const rattachements = await rattacherDOffice(deps, par, seule)
    if (!rattachements.ok) return rattachements
    const technologies = (await deps.depot.lister('technologie')).filter((o): o is Technologie => o.type === 'technologie' && o.statut === 'active' && o.produitEndoflife !== null && (seule === undefined || o.id === seule))
    if (seule !== undefined && technologies.length === 0) return err(validation('id', 'technologie_non_rattachee'))
    const produits = [...new Set(technologies.map((t) => t.produitEndoflife).filter((p): p is string => p !== null))].sort(comparerCodes)
    const reponses = await enParallele(produits, LECTURES_SIMULTANEES, (p) => source.lireProduit(p))
    const lus = new Map<string, Result<readonly CycleSource[], ErreurSourceCycleDeVie>>(produits.map((p, i) => [p, reponses[i] ?? err('indisponible')]))
    const journalProduits: ProduitLu[] = produits.map((produit) => {
      const r = lus.get(produit)
      return r?.ok === true ? { produit, statut: 'lu', code: null } : { produit, statut: 'erreur', code: r?.ok === false ? r.erreur : 'indisponible' }
    })

    const changements: ChangementVersion[] = []
    for (const lue of technologies) {
      const cycles = lus.get(lue.produitEndoflife ?? '')
      if (cycles?.ok !== true) continue
      const ecrit = await enEcriture(async (): Promise<Result<null, ErreurCommande>> => {
        const relue = await charger(deps.depot, lue.id, 'technologie')
        if (!relue.ok) return relue
        // Relue sous le verrou : une technologie retirée ou sans produit entre-temps n'est plus synchronisée.
        if (relue.valeur.statut !== 'active' || relue.valeur.produitEndoflife !== lue.produitEndoflife) return ok(null)
        // Conversion en ligne (UX-E43 §6) : les versions saisies à la main avant le suivi automatique suivent la source (mêmes dates) ou deviennent « corrigées » (dates gardées, à traiter).
        const convertie = convertirTechnologie(relue.valeur, null, cycles.valeur, deps.horloge.aujourdhui()).technologie
        const r = synchroniserTechnologie(convertie, cycles.valeur, deps.horloge.aujourdhui())
        if (convertie !== relue.valeur && r.changements.length === 0) {
          const e = await enregistrer(deps, convertie, par, noteAction('synchroniserTechnologies'))
          return e.ok ? ok(null) : e
        }
        if (r.changements.length === 0) return ok(null)
        const applications = (await deps.depot.lister('application')).filter((o): o is Application => o.type === 'application')
        for (const c of r.changements) changements.push({ ...c, applications: c.signal ? applicationsDeVersion(applications, c.technologie, c.cycle).map((a) => AppId.parse(a)) : [] })
        const e = await enregistrer(deps, r.technologie, par, noteAction('synchroniserTechnologies'))
        return e.ok ? ok(null) : e
      })
      if (!ecrit.ok) return ecrit
    }
    const journal: JournalSynchronisation = {
      le: deps.horloge.maintenant(),
      par,
      produits: journalProduits,
      changements: changements.slice(0, MAX_CHANGEMENTS_JOURNAL),
      rattachements: rattachements.valeur.slice(0, MAX_CHANGEMENTS_JOURNAL),
    }
    // Une mise à jour ligne par ligne ne date pas le passage général (`synchronisationDue`) : la trace est la note de la technologie.
    if (seule === undefined) await deps.journalSynchronisation?.ajouter(journal)
    return ok(journal)
  }

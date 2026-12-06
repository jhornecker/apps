import {
  AppId, applicationsDeVersion, err, MAX_CHANGEMENTS_JOURNAL, ok, synchroniserTechnologie,
  type Application, type ChangementVersion, type CycleSource, type ErreurSourceCycleDeVie, type JournalSynchronisation, type ProduitLu, type Result, type Technologie,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { JournalSynchronisationPort } from '../ports/journal-synchronisation.ts'
import type { SourceCycleDeVie } from '../ports/source-cycle-de-vie.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/** Dépendances facultatives de F05 : sans source (ou source inactive), la synchronisation est refusée (`desactive`). */
export type DepsCycleDeVie = { sourceCycleDeVie?: SourceCycleDeVie | undefined; journalSynchronisation?: JournalSynchronisationPort | undefined }

/**
 * Synchronise les technologies avec endoflife.date (UX-E10-F05, RG-EOL-04 à 07 ; LLD N5-3, N5-6, N5-7) : architecte (le planificateur
 * passe l'identité système). Les produits sont lus d'abord, hors du verrou ; chaque technologie est ensuite relue et écrite sous le verrou,
 * seulement si elle change (idempotence). Un produit en erreur n'empêche pas les autres. Le journal est écrit à chaque passage.
 */
export const synchroniserTechnologies =
  (deps: DepsEcriture & DepsCycleDeVie) =>
  async (): Promise<Result<JournalSynchronisation, ErreurCommande>> => {
    const acces = autoriser(deps, 'synchroniserTechnologies')
    if (!acces.ok) return acces
    const source = deps.sourceCycleDeVie
    if (source?.actif !== true) return err(validation('', 'desactive'))
    const par = acces.valeur.id
    const technologies = (await deps.depot.lister('technologie')).filter((o): o is Technologie => o.type === 'technologie' && o.statut === 'active' && o.produitEndoflife !== null)
    const produits = [...new Set(technologies.map((t) => t.produitEndoflife).filter((p): p is string => p !== null))].sort()
    const lus = new Map<string, Result<readonly CycleSource[], ErreurSourceCycleDeVie>>()
    for (const produit of produits) lus.set(produit, await source.lireProduit(produit))
    const journalProduits: ProduitLu[] = produits.map((produit) => {
      const r = lus.get(produit)
      return r?.ok === true ? { produit, statut: 'lu', code: null } : { produit, statut: 'erreur', code: r?.ok === false ? r.erreur : 'indisponible' }
    })

    const changements: ChangementVersion[] = []
    const nouvellesVersions: JournalSynchronisation['nouvellesVersions'][number][] = []
    for (const lue of technologies) {
      const cycles = lus.get(lue.produitEndoflife ?? '')
      if (cycles?.ok !== true) continue
      const ecrit = await enEcriture(async (): Promise<Result<null, ErreurCommande>> => {
        const relue = await charger(deps.depot, lue.id, 'technologie')
        if (!relue.ok) return relue
        // Relue sous le verrou : une technologie retirée ou sans produit entre-temps n'est plus synchronisée.
        if (relue.valeur.statut !== 'active' || relue.valeur.produitEndoflife !== lue.produitEndoflife) return ok(null)
        const r = synchroniserTechnologie(relue.valeur, cycles.valeur, deps.horloge.aujourdhui())
        for (const cycle of r.nouvellesVersions) nouvellesVersions.push({ technologie: relue.valeur.id, produit: lue.produitEndoflife ?? '', cycle })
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
      nouvellesVersions: nouvellesVersions.slice(0, MAX_CHANGEMENTS_JOURNAL),
    }
    await deps.journalSynchronisation?.ajouter(journal)
    return ok(journal)
  }

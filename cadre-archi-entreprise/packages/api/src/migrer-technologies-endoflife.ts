import { convertirTechnologie, produitsAPoser, type CycleSource, type Objet, type RapportConversion, type Technologie } from '@cadre/domaine'
import type { SourceCycleDeVie } from '@cadre/application'

// Conversion des technologies vers le suivi automatique endoflife.date (UX-E43 §6 ; LLD docs/lld/technologies-suivi-automatique.md).
// À blanc par défaut : le rapport dit, technologie par technologie, ce qui changerait ; `--appliquer` écrit. Idempotente : relancée, elle ne trouve plus rien à convertir.

export type DepotConversion = {
  lister(type: 'technologie'): Promise<readonly Objet[]>
  ecrire(objet: Objet, auteur: string): Promise<{ readonly ok: boolean }>
}

export const AUTEUR_CONVERSION = 'migration-endoflife'

export type ResultatConversion = { readonly rapports: readonly RapportConversion[]; readonly ecrites: number; readonly produitsIllisibles: readonly string[] }

/** Lit la liste officielle et les cycles des produits concernés, convertit chaque technologie active, écrit seulement avec `appliquer`. */
export const convertirTechnologies = async (depot: DepotConversion, source: SourceCycleDeVie, jour: string, appliquer: boolean): Promise<ResultatConversion> => {
  const technologies = (await depot.lister('technologie')).filter((o): o is Technologie => o.type === 'technologie' && o.statut === 'active')
  const liste = await source.listerProduits()
  const posees = produitsAPoser(technologies, liste.ok ? liste.valeur.produits : null)
  const produits = [...new Set(technologies.map((t) => posees.get(t.id) ?? t.produitEndoflife).filter((p): p is string => p !== null))].toSorted()
  const lus = new Map<string, readonly CycleSource[]>()
  const illisibles: string[] = []
  for (const p of produits) {
    const r = await source.lireProduit(p)
    if (r.ok) lus.set(p, r.valeur)
    else illisibles.push(p)
  }
  const rapports: RapportConversion[] = []
  let ecrites = 0
  for (const t of technologies) {
    const produit = posees.get(t.id) ?? null
    const cycles = lus.get(produit ?? t.produitEndoflife ?? '') ?? null
    const { technologie, rapport } = convertirTechnologie(t, produit, cycles, jour)
    if (technologie === t) continue
    rapports.push(rapport)
    if (!appliquer) continue
    const ecrit = await depot.ecrire({ ...technologie, modifieLe: jour, modifiePar: AUTEUR_CONVERSION }, AUTEUR_CONVERSION)
    if (ecrit.ok) ecrites += 1
  }
  return { rapports, ecrites, produitsIllisibles: illisibles }
}

/** Rapport lisible : une ligne par technologie convertie, puis le résumé. */
export const afficherRapportConversion = (r: ResultatConversion, appliquer: boolean, info: (ligne: string) => void): void => {
  info(`Conversion des technologies vers endoflife.date${appliquer ? '' : ' (à blanc : rien n\'est écrit)'}`)
  for (const x of r.rapports) {
    const morceaux = [
      x.rattache === null ? '' : `rattachée à ${x.rattache}`,
      x.passeesALaSource.length === 0 ? '' : `passées à la source : ${x.passeesALaSource.join(', ')}`,
      x.devenuesCorrigees.length === 0 ? '' : `devenues corrigées (à traiter) : ${x.devenuesCorrigees.join(', ')}`,
      x.laisseesManuelles.length === 0 ? '' : `laissées manuelles (absentes de la source) : ${x.laisseesManuelles.join(', ')}`,
    ].filter((m) => m !== '')
    info(`  ${x.technologie} · ${morceaux.join(' ; ')}`)
  }
  for (const p of r.produitsIllisibles) info(`  produit non lu : ${p} (ses versions n'ont pas été converties)`)
  info(`Résumé : ${String(r.rapports.length)} technologie(s) à convertir${appliquer ? `, ${String(r.ecrites)} écrite(s)` : ''}`)
}

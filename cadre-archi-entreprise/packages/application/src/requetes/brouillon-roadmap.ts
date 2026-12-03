import { appliquerEcartsAuxPlacements, dependancesNonTenues, indexDe, maturiteChiffrage, Priorite, MATURITES_CHIFFRAGE, CodeParametre, initiativeDeLot, err, ok, trimestreDe, type Placement, type BrouillonRoadmap, type DependanceCalculee, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { depotBrouillonRoadmap, type DepsBrouillonRoadmap } from '../commandes/brouillon-roadmap.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsCompositions } from './compositions.ts'
import { chargerAdherences } from './adherences.ts'
import { chargerDependances } from './dependances.ts'
import { selectionsDuBrouillon } from './parametres-brouillon.ts'

export type LigneImpact = { readonly id: string; readonly a: string; readonly b: string; readonly niveau: 'rouge' | 'orange' | null; readonly aTitre: string; readonly bTitre: string }

export type ImpactBrouillon = {
  readonly nom: string
  /** Dépendances non tenues : en vigueur, dans le brouillon, et l'écart (« +3 »). */
  readonly dependancesNonTenues: { readonly vigueur: number; readonly brouillon: number; readonly ecart: number }
  readonly adherencesProposees: { readonly vigueur: number; readonly brouillon: number; readonly ecart: number }
  /** Dépendances non tenues dans le brouillon et pas en vigueur. */
  readonly nouvelles: readonly LigneImpact[]
  /** Non tenues en vigueur, tenues dans le brouillon. */
  readonly resolues: readonly LigneImpact[]
  /** Dépendances dont une initiative est annulée dans le brouillon. */
  readonly caduques: readonly LigneImpact[]
  /** Adhérences proposées dans le brouillon et pas en vigueur (souvent deux initiatives devenues simultanées). */
  readonly adherencesNouvelles: readonly { readonly a: string; readonly b: string; readonly aTitre: string; readonly bTitre: string; readonly score: number }[]
  readonly adherencesResolues: readonly { readonly a: string; readonly b: string; readonly aTitre: string; readonly bTitre: string; readonly score: number }[]
  /** Initiatives annulées dans le brouillon. */
  readonly annulees: readonly string[]
}

const ligne = (d: DependanceCalculee, titres: ReadonlyMap<string, string>): LigneImpact => ({
  id: d.id, a: d.source, b: d.cible, niveau: d.alerte?.niveau === 'rouge' ? 'rouge' : d.alerte?.niveau === 'orange' ? 'orange' : null,
  aTitre: titres.get(d.source) ?? d.source, bTitre: titres.get(d.cible) ?? d.cible,
})

const comparerIds = (x: { id: string }, y: { id: string }): number => Number(x.id > y.id) - Number(x.id < y.id)

/**
 * Ce que le brouillon change (UX-E02-F04) : mêmes calculs que la vue en vigueur (dépendances, adhérences), refaits avec les écarts
 * du brouillon comme dates ; la différence est calculée ici, rien n'est écrit. Sans brouillon : `null`.
 */
export const lireImpactBrouillon =
  (deps: DepsCompositions & DepsBrouillonRoadmap) =>
  async (): Promise<Result<ImpactBrouillon | null, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireImpactBrouillon')
    if (!acces.ok) return acces
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    const b: BrouillonRoadmap | undefined = await depot.valeur.lire()
    if (b === undefined) return ok(null)
    const sel = await selectionsDuBrouillon(deps, b)
    if (!sel.ok) return sel
    const vigueur = await chargerAdherences(deps, { selection: sel.valeur.base })
    if (!vigueur.ok) return vigueur
    const brouillon = await chargerAdherences(deps, { selection: sel.valeur.courante, ecarts: b.ecarts })
    if (!brouillon.ok) return brouillon
    const annulees = b.ecarts.filter((e) => e.annulee).map((e) => e.initiative as string)
    const titres = brouillon.valeur.dependances.titres
    const nonTenuesV = dependancesNonTenues(vigueur.valeur.dependances.resultat)
    const nonTenuesB = dependancesNonTenues(brouillon.valeur.dependances.resultat).filter((d) => !annulees.includes(d.sourceInitiative) && !(d.cibleInitiative !== null && annulees.includes(d.cibleInitiative)))
    const idsV = new Set(nonTenuesV.map((d) => d.id))
    const idsB = new Set(nonTenuesB.map((d) => d.id))
    const caduques = brouillon.valeur.dependances.resultat.dependances.filter((d) => annulees.includes(d.sourceInitiative) || (d.cibleInitiative !== null && annulees.includes(d.cibleInitiative)))
    const proposees = (d: typeof vigueur.valeur) => d.adherences.filter((r) => r.etat === 'proposee' && !annulees.includes(r.a) && !annulees.includes(r.b))
    const proposeesV = proposees(vigueur.valeur)
    const proposeesB = proposees(brouillon.valeur)
    const cle = (r: { a: string; b: string }): string => `${r.a}|${r.b}`
    const cleV = new Set(proposeesV.map(cle))
    const cleB = new Set(proposeesB.map(cle))
    const titreIni = (id: string): string => titres.get(id) ?? id
    const vueAdh = (r: (typeof proposeesB)[number]) => ({ a: r.a, b: r.b, aTitre: titreIni(r.a), bTitre: titreIni(r.b), score: r.score })
    return ok({
      nom: b.nom,
      dependancesNonTenues: { vigueur: nonTenuesV.length, brouillon: nonTenuesB.length, ecart: nonTenuesB.length - nonTenuesV.length },
      adherencesProposees: { vigueur: proposeesV.length, brouillon: proposeesB.length, ecart: proposeesB.length - proposeesV.length },
      nouvelles: nonTenuesB.filter((d) => !idsV.has(d.id)).map((d) => ligne(d, titres)).toSorted(comparerIds),
      resolues: nonTenuesV.filter((d) => !idsB.has(d.id) && !caduques.some((c) => c.id === d.id)).map((d) => ligne(d, titres)).toSorted(comparerIds),
      caduques: caduques.map((d) => ligne(d, titres)).toSorted(comparerIds),
      adherencesNouvelles: proposeesB.filter((r) => !cleV.has(cle(r))).map(vueAdh),
      adherencesResolues: proposeesV.filter((r) => !cleB.has(cle(r)) && !annulees.includes(r.a) && !annulees.includes(r.b)).map((r) => vueAdh(r)),
      annulees,
    })
  }

/** Filtres facultatifs de la vue du brouillon (mêmes critères que la roadmap) ; absents : toutes les initiatives. */
const EntreeFiltres = z.strictObject({ origine: CodeParametre.optional(), maturite: z.enum(MATURITES_CHIFFRAGE).optional(), priorite: Priorite.optional() })
export type EntreeVueBrouillon = z.input<typeof EntreeFiltres>

export type PeriodeLigne = { readonly debut: string; readonly fin: string }
export type LigneBrouillon = {
  readonly initiative: string
  readonly titre: string
  readonly portefeuille: string | null
  /** Période en vigueur (pointillé), ou `null` si l'initiative n'est pas placée. */
  readonly vigueur: PeriodeLigne | null
  /** Période dans le brouillon ; `null` : annulée ou non placée. */
  readonly brouillon: PeriodeLigne | null
  readonly annulee: boolean
  readonly modifiee: boolean
  readonly notes: number
}

const empan = (placements: Readonly<Record<string, Placement>>, id: string): PeriodeLigne | null => {
  const ps = Object.entries(placements).filter(([cle]) => initiativeDeLot(cle) === id).map(([, p]) => p)
  if (ps.length === 0) return null
  const debut = Math.min(...ps.map((p) => indexDe(p.debut)))
  const fin = Math.max(...ps.map((p) => indexDe(p.debut) + p.duree - 1))
  return { debut: trimestreDe(debut), fin: trimestreDe(fin) }
}

/**
 * Lignes de la roadmap en brouillon (UX-E02-F02) : pour chaque initiative placée ou touchée, sa période en vigueur et celle du
 * brouillon (les écarts appliqués), son état (annulée, modifiée) et son nombre de post-it. Calculé à chaque lecture ; sans brouillon : `null`.
 */
export const lireVueBrouillon =
  (deps: DepsCompositions & DepsBrouillonRoadmap) =>
  async (entree: EntreeVueBrouillon = {}): Promise<Result<{ readonly lignes: readonly LigneBrouillon[] } | null, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireVueBrouillon')
    if (!acces.ok) return acces
    const filtres = EntreeFiltres.safeParse(entree)
    if (!filtres.success) return err(validation(filtres.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    const b = await depot.valeur.lire()
    if (b === undefined) return ok(null)
    const sel = await selectionsDuBrouillon(deps, b)
    if (!sel.ok) return sel
    const base = await chargerDependances(deps, sel.valeur.base)
    if (!base.ok) return base
    const donnees = await chargerDependances(deps, sel.valeur.courante)
    if (!donnees.ok) return donnees
    const apres = appliquerEcartsAuxPlacements(donnees.valeur.placements, b.ecarts)
    const { origine, maturite, priorite } = filtres.data
    const retenue = (i: (typeof donnees.valeur.initiatives)[number]): boolean =>
      (origine === undefined || (i.origine ?? null) === origine) && (maturite === undefined || maturiteChiffrage(i) === maturite) && (priorite === undefined || i.priorite === priorite)
    const lignes = donnees.valeur.initiatives
      .filter(retenue)
      .map((i): LigneBrouillon => {
        const vigueur = empan(base.valeur.placements, i.id)
        const e = b.ecarts.find((x) => x.initiative === i.id)
        const brouillon = e?.annulee === true ? null : empan(apres, i.id)
        return {
          initiative: i.id, titre: i.titre, portefeuille: i.portefeuille, vigueur, brouillon, annulee: e?.annulee === true,
          modifiee: e !== undefined || JSON.stringify(vigueur) !== JSON.stringify(empan(donnees.valeur.placements, i.id)), notes: b.postits.filter((p) => p.initiative === i.id).length,
        }
      })
      .filter((l) => l.vigueur !== null || l.modifiee)
      .toSorted((x, y) => Number((x.portefeuille ?? '') > (y.portefeuille ?? '')) - Number((x.portefeuille ?? '') < (y.portefeuille ?? '')) || Number(x.initiative > y.initiative) - Number(x.initiative < y.initiative))
    return ok({ lignes })
  }

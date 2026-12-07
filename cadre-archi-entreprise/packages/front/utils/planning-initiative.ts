import { estTrimestre, fenetreDepuisAnnee, indexTrimestre, trimestreDeDate, trimestreDepuisIndex } from '~/utils/trimestres'
import type { DependanceApi, NoeudDependancesApi } from '~/utils/dependances'

/**
 * Planning d'une initiative (onglet « Planning ») : au repos, chaque lot est dessiné à la période que le serveur sert ; seul l'aperçu d'un tirage
 * est calculé ici. Aucune date de scénario : une lecture d'ordre et de durée, jamais un engagement. Fonctions pures.
 */
export const DUREE_PAR_DEFAUT = 1
export const NB_TRIMESTRES = 8

/** Début du planning : la date souhaitée de l'initiative si elle est valide, sinon le trimestre du jour. */
export const departPlanning = (dateSouhaitee: string | null | undefined, aujourdhui: string): string =>
  estTrimestre(dateSouhaitee) ? dateSouhaitee : (trimestreDeDate(aujourdhui) ?? '2026-T1')

/**
 * Fenêtre de 8 trimestres : les deux années qui commencent à l'année du départ (comme toutes les timelines), ou à celle du plus ancien
 * projet lié quand il commence avant (pour ne pas laisser un prérequis hors de l'écran).
 */
export const fenetrePlanning = (depart: string, autresDebuts: readonly string[] = []): readonly string[] => {
  const annee = Math.min(Number(depart.slice(0, 4)), ...autresDebuts.filter(estTrimestre).map((d) => Number(d.slice(0, 4))))
  return fenetreDepuisAnnee(annee, NB_TRIMESTRES)
}

/**
 * Années proposées au sélecteur (une fenêtre de 24 mois par année de départ) : de l'année qui précède la plus ancienne date en jeu à celle qui
 * suit la plus récente, pour pouvoir toujours reculer ou avancer d'un cran.
 */
export const anneesDisponibles = (depart: string, lots: readonly { debut: string; fin: string }[], externes: readonly { periode: { debut: string; fin: string } | null }[]): readonly number[] => {
  const annees = [depart, ...lots.flatMap((l) => [l.debut, l.fin]), ...externes.flatMap((e) => (e.periode === null ? [] : [e.periode.debut, e.periode.fin]))]
    .filter(estTrimestre)
    .map((q) => Number(q.slice(0, 4)))
  const mini = Math.min(...annees) - 1
  const maxi = Math.max(...annees) + 1
  return Array.from({ length: maxi - mini + 1 }, (_, i) => mini + i)
}

/** Lot tel que l'onglet le reçoit du serveur (`GET /objets/:id/lots`) : `periode` est le trimestre effectif (daté ou « à la suite »). */
export type LotEntree = { id: string; titre: string; statut: string; dureeTrimestres: number | null; demarrage?: string | null | undefined; periode?: { debut: string; fin: string } | null | undefined }
/** Lot placé pour le dessin ; `debut` et `fin` nuls : lot « à dater », sans barre. */
export type LotPlace = { id: string; titre: string; statut: string; debut: string | null; duree: number; fin: string | null }

/** Durée en trimestres d'une période (`debut` et `fin` inclus). */
export const dureeDePeriode = (p: { debut: string; fin: string }): number => Math.max(1, indexTrimestre(p.fin) - indexTrimestre(p.debut) + 1)

/** Au repos : chaque lot à la période que le serveur sert ; sans période, il est « à dater ». Les lots abandonnés n'y figurent pas. */
export const placementsServis = (lots: readonly LotEntree[]): readonly LotPlace[] =>
  lots.filter((l) => l.statut !== 'abandonne').map((l) => ({
    id: l.id, titre: l.titre, statut: l.statut, debut: l.periode?.debut ?? null, fin: l.periode?.fin ?? null,
    duree: l.periode ? dureeDePeriode(l.periode) : (l.dureeTrimestres ?? DUREE_PAR_DEFAUT),
  }))

/**
 * Pendant un tirage seulement (reproduit `placementsDeInitiative`) : `decalage` trimestres de plus pour l'initiative (les lots datés non livrés suivent,
 * les autres se placent à la suite du curseur ; sans démarrage, un lot non ancré est « à dater ») et `durees` en cours de réglage par lot.
 * Au relâcher la commande part et la relecture du serveur fait foi.
 */
export const apercuPlacements = (lots: readonly LotEntree[], demarrage: string | null, decalage: number, durees: Readonly<Record<string, number>> = {}): readonly LotPlace[] => {
  let curseur: number | null = demarrage === null ? null : indexTrimestre(demarrage) + decalage
  return lots.filter((l) => l.statut !== 'abandonne').map((l) => {
    const duree = durees[l.id] ?? l.dureeTrimestres ?? DUREE_PAR_DEFAUT
    const date = l.demarrage ?? null
    const ancre = date === null ? null : indexTrimestre(date) + (l.statut === 'livre' ? 0 : decalage)
    const debut = ancre ?? curseur
    if (debut === null) return { id: l.id, titre: l.titre, statut: l.statut, debut: null, fin: null, duree }
    curseur = debut + duree
    return { id: l.id, titre: l.titre, statut: l.statut, debut: trimestreDepuisIndex(debut), fin: trimestreDepuisIndex(debut + duree - 1), duree }
  })
}

/** Enveloppe de l'initiative : du plus tôt des débuts au plus tard des fins des lots placés ; `null` sans lot placé. */
export const enveloppe = (lots: readonly LotPlace[]): { debut: string; duree: number; fin: string } | null => {
  const places = lots.flatMap((l) => (l.debut === null || l.fin === null ? [] : [{ debut: indexTrimestre(l.debut), fin: indexTrimestre(l.fin) }]))
  if (places.length === 0) return null
  const debut = Math.min(...places.map((p) => p.debut))
  const fin = Math.max(...places.map((p) => p.fin))
  return { debut: trimestreDepuisIndex(debut), duree: fin - debut + 1, fin: trimestreDepuisIndex(fin) }
}

/** Un autre projet lié à l'un des lots : sa période (celle du scénario affiché, si elle existe) et le sens du lien. */
export type Externe = {
  cle: string
  /** `depend` : le lot attend l'autre projet ; `requis` : l'autre projet attend le lot. */
  sens: 'depend' | 'requis'
  lot: string
  initiative: string | null
  titre: string
  periode: { debut: string; fin: string } | null
  niveau: 'rouge' | 'orange' | null
  etat: string
}

const externeDe = (lot: string, d: DependanceApi, sens: Externe['sens']): Externe | null => {
  if (sens === 'depend') {
    if (d.cibleType !== 'noeud' || d.cibleInitiative === d.sourceInitiative) return null
    return { cle: d.cibleResolue ?? d.cible, sens, lot, initiative: d.cibleInitiative, titre: d.cibleTitre ?? d.cible, periode: d.periodeCible, niveau: d.alerte?.niveau ?? null, etat: d.etat }
  }
  if (d.cibleInitiative === d.sourceInitiative) return null
  return { cle: d.source, sens, lot, initiative: d.sourceInitiative, titre: d.sourceTitre ?? d.source, periode: d.periodeSource, niveau: d.alerte?.niveau ?? null, etat: d.etat }
}

/** Les autres projets liés aux nœuds (lots) de l'initiative, sans doublon ; les liens entre lots de la même initiative et les décisions n'en font pas partie. */
export const externesDe = (noeuds: readonly NoeudDependancesApi[]): readonly Externe[] => {
  const vus = new Set<string>()
  const resultat: Externe[] = []
  for (const n of noeuds) {
    for (const [liste, sens] of [[n.dependDe, 'depend'], [n.requisPar, 'requis']] as const) {
      for (const d of liste) {
        const e = externeDe(n.noeud, d, sens)
        const cle = e === null ? '' : `${e.cle}|${e.sens}|${e.lot}`
        if (e === null || vus.has(cle)) continue
        vus.add(cle)
        resultat.push(e)
      }
    }
  }
  return resultat
}

/** Lignes distinctes d'autres projets (un projet lié à deux lots n'occupe qu'une ligne), dans l'ordre d'apparition. */
export const lignesExternes = (externes: readonly Externe[]): readonly { cle: string; initiative: string | null; titre: string; periode: Externe['periode'] }[] => {
  const vues = new Map<string, { cle: string; initiative: string | null; titre: string; periode: Externe['periode'] }>()
  for (const e of externes) if (!vues.has(e.cle)) vues.set(e.cle, { cle: e.cle, initiative: e.initiative, titre: e.titre, periode: e.periode })
  return [...vues.values()]
}

/** Durée après un déplacement du bord droit : en trimestres entiers (arrondi), bornée de 1 à 40. */
export const dureeApresRedimensionnement = (depart: number, deplacementPx: number, largeurTrimestrePx: number): number => {
  if (!(largeurTrimestrePx > 0)) return depart
  return Math.min(40, Math.max(1, depart + Math.round(deplacementPx / largeurTrimestrePx)))
}

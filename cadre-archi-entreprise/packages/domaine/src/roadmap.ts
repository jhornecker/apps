import { indexDe, trimestreDe, type NiveauAlerte, type Trimestre } from './consolidation.ts'
import type { DependanceCalculee } from './graphe-dependances.ts'
import { rangerBlocs, type Fenetre, type Insight } from './planification.ts'
import type { DateIso } from './temps.ts'

/**
 * Roadmap agrégée (L4-E09) : fonctions **pures** qui préparent les vues simplifiée et dépendances. Aucune règle de gestion nouvelle : on
 * agrège ce que les scénarios, les dépendances, les adhérences et les portes ont déjà calculé. Tout chiffre affiché vient d'ici (spec :
 * « jamais par le LLM »). Rien ne bloque : un écart devient un badge, une alerte ou un insight.
 */

/** ID de l'initiative d'un lot (`INI-009-L1` → `INI-009`) ; l'ID d'une initiative (lot implicite) est lui-même. */
export const initiativeDeLot = (cle: string): string => cle.replace(/-L\d+$/, '')

/** Mois par trimestre : seule unité de lecture de l'écart et de la marge à l'écran (hypothèse de L4-E09, 90 jours ≈ 3 mois). */
export const MOIS_PAR_TRIMESTRE = 3

/** Teinte (1 à `nb`) d'un code d'après son rang dans une liste ordonnée (origines, portefeuilles) ; 0 : inconnu. Les écrans et l'export la partagent. */
export const teinteDeRang = (codes: readonly string[], code: string | null | undefined, nb = 6): number => {
  const rang = code === null || code === undefined ? -1 : codes.indexOf(code)
  return rang < 0 ? 0 : (rang % nb) + 1
}

// --- Position d'une date dans la fenêtre (losanges de porte) -----------------------------------------------------------------

/**
 * Position d'une date ISO dans la fenêtre de 24 mois, en mois depuis janvier de l'année de départ (0 à 24, fraction du mois selon le jour).
 * `null` hors fenêtre : le losange n'est pas dessiné, la barre le dit dans son libellé.
 */
export const moisDansFenetre = (date: DateIso, fenetre: Pick<Fenetre, 'annee' | 'trimestres'>): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (m === null) return null
  const mois = (Number(m[1]) - fenetre.annee) * 12 + (Number(m[2]) - 1) + (Number(m[3]) - 1) / 31
  const total = fenetre.trimestres.length * 3
  return mois < 0 || mois >= total ? null : Math.round(mois * 100) / 100
}

// --- Barres d'initiative et rangement par bande ------------------------------------------------------------------------------

export type PlacementLot = { readonly lot: string; readonly debut: Trimestre; readonly duree: number }

/** Une barre de la roadmap : l'initiative, de son premier lot placé à son dernier. */
export type BarreBrute = {
  readonly initiative: string
  readonly debut: Trimestre
  readonly duree: number
  readonly fin: Trimestre
  /** Ligne de rangement automatique dans la bande (à partir de 0) ; -1 quand la barre est hors fenêtre (non dessinée). */
  readonly ligne: number
  readonly horsFenetre: boolean
}

/**
 * Agrège les placements d'un portefeuille par initiative (du début du premier lot à la fin du dernier) et range les barres visibles sur
 * le moins de lignes possible (`rangerBlocs`, déterministe). Triées par initiative ; `lignes` est le nombre de lignes de la bande.
 */
export const barresDeBande = (placements: readonly PlacementLot[], fenetre: Pick<Fenetre, 'trimestres'>): { readonly barres: readonly BarreBrute[]; readonly lignes: number } => {
  const groupes = new Map<string, { debut: number; fin: number }>()
  for (const p of placements) {
    const id = initiativeDeLot(p.lot)
    const debut = indexDe(p.debut)
    const fin = debut + p.duree - 1
    const g = groupes.get(id)
    groupes.set(id, g === undefined ? { debut, fin } : { debut: Math.min(g.debut, debut), fin: Math.max(g.fin, fin) })
  }
  const premier = indexDe(fenetre.trimestres[0] ?? '0-T1')
  const dernier = premier + fenetre.trimestres.length - 1
  const brutes = [...groupes.entries()].toSorted(([a], [b]) => {
    if (a < b) return -1
    if (a > b) return 1
    return 0
  }).map(([initiative, g]) => ({
    initiative, debut: trimestreDe(g.debut), duree: g.fin - g.debut + 1, fin: trimestreDe(g.fin), horsFenetre: g.fin < premier || g.debut > dernier,
  }))
  const rangs = rangerBlocs(brutes.filter((b) => !b.horsFenetre).map((b) => ({ cle: b.initiative, debut: b.debut, duree: b.duree })))
  const barres = brutes.map((b) => ({ ...b, ligne: rangs.get(b.initiative) ?? -1 }))
  return { barres, lignes: rangs.size === 0 ? 0 : Math.max(...rangs.values()) + 1 }
}

// --- Correspondances entre portefeuilles (RG-DEP-06) -------------------------------------------------------------------------

/** État d'une correspondance : tenue, non tenue (ou en retard), classée par une dérogation acceptée, ou à surveiller (non évaluable, en attente). */
export const ETATS_CORRESPONDANCE = ['non_tenue', 'classee', 'tenue', 'a_surveiller'] as const
export type EtatCorrespondance = (typeof ETATS_CORRESPONDANCE)[number]

export type InfoInitiative = { readonly titre: string; readonly portefeuille: string | null; readonly origine: string | null }

/** Une correspondance : la dépendance d'une initiative (qui **attend**) envers une initiative d'un autre portefeuille (qui **fournit**). */
export type Correspondance = {
  readonly cle: string
  readonly fournit: string
  readonly attend: string
  readonly fournitPortefeuille: string
  readonly attendPortefeuille: string
  /** Dépendance la plus grave du groupe : celle qu'« une proposition d'arbitrage » vise (source et cible déclarées). */
  readonly source: string
  readonly cible: string
  readonly nature: DependanceCalculee['nature']
  readonly criticite: DependanceCalculee['criticite']
  readonly etat: EtatCorrespondance
  readonly niveau: NiveauAlerte | null
  /** Trimestres manquants pour tenir (0 si tenue) ; `null` : une période manque. */
  readonly ecartTrimestres: number | null
  readonly ecartMois: number | null
  /** Premier trimestre où celle qui attend peut démarrer en respectant la dépendance. */
  readonly dateTenable: Trimestre | null
  /** Marge d'une correspondance tenue, en trimestres. */
  readonly margeTrimestres: number | null
  readonly margeMois: number | null
  /** Fin de la fournisseuse dans la composition affichée (la station de livraison). */
  readonly finFournit: Trimestre | null
  /** Début de celle qui attend dans la composition affichée. */
  readonly debutAttend: Trimestre | null
  /** Décision de dérogation acceptée qui classe l'alerte, le cas échéant. */
  readonly decision: string | null
}

/** Marge d'une dépendance **tenue** : trimestres entre la fin de la cible et le début de la source (début à début pour `debut_debut`). */
export const margeDependance = (d: Pick<DependanceCalculee, 'etat' | 'nature' | 'periodeSource' | 'periodeCible'>): number | null => {
  if (d.etat !== 'tenue' || d.periodeSource === null || d.periodeCible === null) return null
  const marge = d.nature === 'debut_debut'
    ? indexDe(d.periodeSource.debut) - indexDe(d.periodeCible.debut)
    : indexDe(d.periodeSource.debut) - indexDe(d.periodeCible.fin) - 1
  return Math.max(0, marge)
}

const GRAVITE: Readonly<Record<EtatCorrespondance, number>> = { non_tenue: 3, classee: 2, a_surveiller: 1, tenue: 0 }

const etatDe = (d: DependanceCalculee): EtatCorrespondance => {
  if (d.etat === 'non_tenue' || d.etat === 'en_retard') {
    if (d.classeePar === null) return 'non_tenue'
    return 'classee'
  }
  if (d.etat === 'tenue') return 'tenue'
  return 'a_surveiller'
}

const comparer = (a: string, b: string): number => {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

/**
 * Correspondances d'une composition : les dépendances **entre portefeuilles** (RG-DEP-06) regroupées par couple d'initiatives (la plus grave
 * porte l'état), triées par gravité (non tenues d'abord, rouges d'abord), puis par initiative qui attend. Les dépendances internes à un
 * portefeuille ou vers une décision n'en sont pas : elles se lisent dans la planification et la fiche.
 */
export const correspondances = (dependances: readonly DependanceCalculee[], infos: ReadonlyMap<string, InfoInitiative>): readonly Correspondance[] => {
  const groupes = new Map<string, DependanceCalculee[]>()
  for (const d of dependances) {
    if (!d.entrePortefeuilles || d.cibleInitiative === null || d.cibleResolue === null) continue
    const cle = `${d.cibleInitiative}>${d.sourceInitiative}`
    groupes.set(cle, [...(groupes.get(cle) ?? []), d])
  }
  const resultat: Correspondance[] = []
  for (const [cle, liste] of groupes) {
    const pire = liste.toSorted((a, b) => GRAVITE[etatDe(b)] - GRAVITE[etatDe(a)] || (a.alerte?.niveau === 'rouge' ? -1 : 0) - (b.alerte?.niveau === 'rouge' ? -1 : 0) || comparer(a.id, b.id))[0]
    const fournit = pire?.cibleInitiative
    if (pire === undefined || fournit === null || fournit === undefined) continue
    const etat = etatDe(pire)
    const attendInfo = infos.get(pire.sourceInitiative)
    const fournitInfo = infos.get(fournit)
    const ecarts = liste.map((d) => d.ecartTrimestres).filter((e): e is number => e !== null)
    let ecart: number | null = 0
    if (etat !== 'tenue') ecart = ecarts.length === 0 ? null : Math.max(...ecarts)
    const tenables = liste.map((d) => d.dateTenable).filter((t): t is Trimestre => t !== null).toSorted((a, b) => indexDe(b) - indexDe(a))
    const marges = liste.map(margeDependance).filter((m): m is number => m !== null)
    const marge = etat === 'tenue' && marges.length > 0 ? Math.min(...marges) : null
    resultat.push({
      cle, fournit, attend: pire.sourceInitiative,
      fournitPortefeuille: fournitInfo?.portefeuille ?? '', attendPortefeuille: attendInfo?.portefeuille ?? '',
      source: pire.source, cible: pire.cible, nature: pire.nature, criticite: pire.criticite, etat,
      niveau: etat === 'non_tenue' ? (pire.alerte?.niveau ?? 'orange') : null,
      ecartTrimestres: ecart, ecartMois: ecart === null ? null : ecart * MOIS_PAR_TRIMESTRE,
      dateTenable: etat === 'non_tenue' || etat === 'classee' ? (tenables[0] ?? null) : null,
      margeTrimestres: marge, margeMois: marge === null ? null : marge * MOIS_PAR_TRIMESTRE,
      finFournit: pire.periodeCible?.fin ?? null, debutAttend: pire.periodeSource?.debut ?? null,
      decision: pire.classeePar,
    })
  }
  return resultat.toSorted((a, b) =>
    GRAVITE[b.etat] - GRAVITE[a.etat] || (a.niveau === 'rouge' ? 0 : 1) - (b.niveau === 'rouge' ? 0 : 1) || comparer(a.attend, b.attend) || comparer(a.fournit, b.fournit))
}

/** Pire niveau de correspondance **non tenue** par initiative qui attend (le badge ⛓ de la vue simplifiée). */
export const niveauxNonTenus = (cs: readonly Correspondance[]): ReadonlyMap<string, NiveauAlerte> => {
  const m = new Map<string, NiveauAlerte>()
  for (const c of cs) {
    if (c.etat !== 'non_tenue') continue
    const avant = m.get(c.attend)
    if (c.niveau === 'rouge' || avant === undefined) m.set(c.attend, c.niveau ?? 'orange')
  }
  return m
}

// --- Matrice des flux --------------------------------------------------------------------------------------------------------

export type CelluleFlux = { readonly fournit: string; readonly attend: string; readonly n: number; readonly nonTenues: number; readonly tenues: number }
export type MatriceFlux = {
  readonly portefeuilles: readonly string[]
  /** Uniquement les cellules non vides, triées par ligne (qui fournit) puis colonne (qui attend). */
  readonly cellules: readonly CelluleFlux[]
  /** Portefeuille « au centre » : celui qui touche le plus de correspondances ; il attend `attend` et est attendu par `attendu`. */
  readonly centre: { readonly portefeuille: string; readonly attend: readonly string[]; readonly attendu: readonly string[] } | null
}

/** Qui attend qui : lignes = portefeuille qui fournit, colonnes = portefeuille qui attend. Calcul pur des comptes. */
export const matriceFlux = (cs: readonly Correspondance[], portefeuilles: readonly string[]): MatriceFlux => {
  const m = new Map<string, { fournit: string; attend: string; n: number; nonTenues: number; tenues: number }>()
  for (const c of cs) {
    const cle = `${c.fournitPortefeuille}>${c.attendPortefeuille}`
    const x = m.get(cle) ?? { fournit: c.fournitPortefeuille, attend: c.attendPortefeuille, n: 0, nonTenues: 0, tenues: 0 }
    m.set(cle, { ...x, n: x.n + 1, nonTenues: x.nonTenues + (c.etat === 'non_tenue' ? 1 : 0), tenues: x.tenues + (c.etat === 'tenue' ? 1 : 0) })
  }
  const cellules = [...m.values()].toSorted((a, b) => comparer(a.fournit, b.fournit) || comparer(a.attend, b.attend))
  const degres = new Map<string, number>()
  for (const c of cellules) {
    degres.set(c.fournit, (degres.get(c.fournit) ?? 0) + c.n)
    degres.set(c.attend, (degres.get(c.attend) ?? 0) + c.n)
  }
  const ordre = [...degres.entries()].toSorted(([a, x], [b, y]) => y - x || comparer(a, b))
  const premier = ordre[0]
  const second = ordre[1]
  // Un « centre » n'a de sens que s'il touche strictement plus de correspondances que les autres.
  const centre = premier !== undefined && (second === undefined || premier[1] > second[1])
    ? {
        portefeuille: premier[0],
        attend: [...new Set(cellules.filter((c) => c.attend === premier[0]).map((c) => c.fournit))].toSorted((x, y) => Number(x > y) - Number(x < y)),
        attendu: [...new Set(cellules.filter((c) => c.fournit === premier[0]).map((c) => c.attend))].toSorted((x, y) => Number(x > y) - Number(x < y)),
      }
    : null
  return { portefeuilles, cellules, centre }
}

// --- Plan de métro : nœuds ---------------------------------------------------------------------------------------------------

export type NoeudRoadmap = { readonly initiative: string; readonly correspondances: number; readonly adherences: number }

/** Nœuds : les initiatives qui cumulent au moins une correspondance et au moins une adhérence (⚠). */
export const noeudsRoadmap = (cs: readonly Correspondance[], adherences: ReadonlyMap<string, number>): readonly NoeudRoadmap[] => {
  const nb = new Map<string, number>()
  for (const c of cs) {
    nb.set(c.attend, (nb.get(c.attend) ?? 0) + 1)
    nb.set(c.fournit, (nb.get(c.fournit) ?? 0) + 1)
  }
  return [...nb.entries()]
    .flatMap(([initiative, correspondances]): NoeudRoadmap[] => {
      const a = adherences.get(initiative) ?? 0
      return a > 0 ? [{ initiative, correspondances, adherences: a }] : []
    })
    .toSorted((x, y) => y.correspondances + y.adherences - (x.correspondances + x.adherences) || comparer(x.initiative, y.initiative))
}

/** Nombre d'adhérences en chevauchement par initiative (⚠ quand > 0). */
export const adherencesParInitiative = (paires: readonly { readonly a: string; readonly b: string }[]): ReadonlyMap<string, number> => {
  const m = new Map<string, number>()
  for (const p of paires) {
    m.set(p.a, (m.get(p.a) ?? 0) + 1)
    m.set(p.b, (m.get(p.b) ?? 0) + 1)
  }
  return m
}

// --- Insights ----------------------------------------------------------------------------------------------------------------

export type EntreeInsightsRoadmap = {
  readonly fenetre: Fenetre
  readonly portefeuilles: number
  /** Barres de toute la roadmap (avant filtre) : initiative, début, bande. */
  readonly barres: readonly { readonly initiative: string; readonly debut: Trimestre; readonly portefeuille: string; readonly priorite?: string | undefined }[]
  readonly correspondances: readonly Correspondance[]
  readonly infos: ReadonlyMap<string, InfoInitiative>
  /** Portefeuilles qui affichent leurs dates souhaitées faute de scénario élu ou par choix. */
  readonly nonArbitres: readonly string[]
  /** Portefeuilles qui affichent leur scénario élu (arbitrés) : candidats à « arbitrée et cohérente ». */
  readonly arbitres: readonly string[]
  readonly adherences: ReadonlyMap<string, number>
}

const nom = (infos: ReadonlyMap<string, InfoInitiative>, id: string): string => infos.get(id)?.titre ?? ''

/**
 * Insights de la vue simplifiée : bandeau (initiatives, correspondances non tenues, portefeuilles non arbitrés) puis lecture de la roadmap
 * (une phrase par correspondance non tenue, pic de démarrages, portefeuilles arbitrés et cohérents). Phrases composées par le front.
 * Insight « N P1 dont M démarrent au trimestre T » (L4-E05) : T est le trimestre de la fenêtre où démarrent le plus de P1.
 */
export const insightsRoadmap = (e: EntreeInsightsRoadmap): { readonly bandeau: readonly Insight[]; readonly lecture: readonly Insight[] } => {
  const nonTenues = e.correspondances.filter((c) => c.etat === 'non_tenue')
  const bandeau: Insight[] = [
    { code: 'roadmap_initiatives', ton: 'neutre', params: { n: e.barres.length, portefeuilles: e.portefeuilles } },
    { code: 'roadmap_non_tenues', ton: nonTenues.length === 0 ? 'ok' : 'alerte', params: { n: nonTenues.length } },
  ]
  if (e.nonArbitres.length > 0) bandeau.push({ code: 'roadmap_non_arbitres', ton: 'info', params: { portefeuilles: e.nonArbitres } })
  const p1 = e.barres.filter((b) => b.priorite === 'p1')
  if (p1.length > 0) {
    const parTrimestre = e.fenetre.trimestres.map((t) => ({ t, n: p1.filter((b) => b.debut === t).length }))
    const premier = parTrimestre.toSorted((a, b) => b.n - a.n || indexDe(a.t) - indexDe(b.t))[0]
    bandeau.push({ code: 'roadmap_p1', ton: 'neutre', params: { n: p1.length, m: premier?.n ?? 0, trimestre: premier?.t ?? '' } })
  }

  const lecture: Insight[] = []
  for (const c of nonTenues.slice(0, 4)) {
    lecture.push({
      code: 'roadmap_attend', ton: 'alerte',
      params: {
        attend: c.attend, attendTitre: nom(e.infos, c.attend), attendPortefeuille: c.attendPortefeuille,
        fournit: c.fournit, fournitTitre: nom(e.infos, c.fournit), fournitPortefeuille: c.fournitPortefeuille, fin: c.finFournit ?? '',
      },
    })
  }
  const demarrages = new Map<string, number>()
  for (const b of e.barres) demarrages.set(b.debut, (demarrages.get(b.debut) ?? 0) + 1)
  const pic = e.fenetre.trimestres.map((t) => ({ t, n: demarrages.get(t) ?? 0 })).filter((x) => x.n >= 2).toSorted((a, b) => b.n - a.n || indexDe(a.t) - indexDe(b.t))[0]
  if (pic !== undefined) lecture.push({ code: 'roadmap_demarrages', ton: 'neutre', params: { n: pic.n, trimestre: pic.t } })
  const attendants = new Set(nonTenues.flatMap((c) => [c.attendPortefeuille, c.fournitPortefeuille]))
  for (const p of e.arbitres) {
    const alertes = e.barres.filter((b) => b.portefeuille === p && (e.adherences.get(b.initiative) ?? 0) > 0).length
    if (!attendants.has(p) && alertes === 0) lecture.push({ code: 'roadmap_portefeuille_coherent', ton: 'ok', params: { portefeuille: p } })
  }
  return { bandeau, lecture }
}

/** Insights de la vue dépendances : bandeau (correspondances, non tenues et cumul d'écart, nœuds, flux tenu) puis lecture (nœuds, centre). */
export const insightsCorrespondances = (cs: readonly Correspondance[], noeuds: readonly NoeudRoadmap[], flux: MatriceFlux, infos: ReadonlyMap<string, InfoInitiative>): { readonly bandeau: readonly Insight[]; readonly lecture: readonly Insight[] } => {
  const nonTenues = cs.filter((c) => c.etat === 'non_tenue')
  const bandeau: Insight[] = [{ code: 'correspondances', ton: 'neutre', params: { n: cs.length } }]
  if (cs.length > 0) bandeau.push({ code: 'correspondances_non_tenues', ton: nonTenues.length === 0 ? 'ok' : 'alerte', params: { n: nonTenues.length, mois: nonTenues.reduce((s, c) => s + (c.ecartMois ?? 0), 0) } })
  const premierNoeud = noeuds[0]
  if (premierNoeud !== undefined) bandeau.push({ code: 'noeuds', ton: 'info', params: { n: noeuds.length, initiative: premierNoeud.initiative, titre: nom(infos, premierNoeud.initiative) } })
  const tenue = cs.find((c) => c.etat === 'tenue' && c.margeMois !== null)
  if (tenue !== undefined) bandeau.push({ code: 'flux_tenu', ton: 'ok', params: { fournit: tenue.fournitPortefeuille, attend: tenue.attendPortefeuille, mois: tenue.margeMois ?? 0 } })

  const lecture: Insight[] = []
  for (const n of noeuds.slice(0, 3)) {
    const impactes = new Set(cs.filter((c) => c.attend === n.initiative || c.fournit === n.initiative).flatMap((c) => [c.attendPortefeuille, c.fournitPortefeuille]))
    const nonTenue = cs.filter((c) => c.etat === 'non_tenue' && (c.attend === n.initiative || c.fournit === n.initiative)).length
    lecture.push({ code: 'noeud', ton: nonTenue > 0 ? 'alerte' : 'info', params: { initiative: n.initiative, titre: nom(infos, n.initiative), correspondances: n.correspondances, nonTenues: nonTenue, adherences: n.adherences, portefeuilles: impactes.size } })
  }
  if (flux.centre !== null) lecture.push({ code: 'flux_centre', ton: 'neutre', params: { portefeuille: flux.centre.portefeuille, attend: flux.centre.attend, attendu: flux.centre.attendu } })
  return { bandeau, lecture }
}

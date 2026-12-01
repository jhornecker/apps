import { arrondi2, devDeJh, effectifEtendu, effectifNominal, finEffective, parametresDuGabarit, type SquadScenario } from './capacite.ts'
import { absorber, fractionTrimestre, gabaritDe, type EntreeCapaciteSquads, type EtatVerdict, type LotChiffre } from './capacite-moteur.ts'
import { indexDe, trimestreDe, type Placement, type Trimestre } from './consolidation.ts'
import { nombreDeLignes, rangerBlocs } from './planification.ts'
import { cleClassement, type Priorite } from './priorisation.ts'

// Répartition d'un scénario par squad (L5-E01b, vue capacitaire de la planification, RG-CAP-05) : quelle squad porte quel lot, son occupation,
// les relais entre squads et ce qui ne rentre pas. Fonction **pure et déterministe** (aucune horloge, aucun hasard ; les ex æquo se
// départagent par clé de lot) qui consomme les mêmes entrées que `calculerCapacite` : le verdict agrégé reste celui du moteur.
// Hypothèse : **un lot est porté par une seule squad** (une squad ne monte à son extension que si aucune n'a la place en nominal). Rien ne bloque : tout écart est une alerte.

const EPS = 1e-9
const comparer = (a: string, b: string): number => {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

export type LienRelais = { readonly source: string; readonly cible: string }

export type BlocSquad = {
  readonly cle: string
  readonly initiative: string
  readonly titreInitiative: string
  readonly titreLot: string | null
  readonly debut: Trimestre
  readonly duree: number
  readonly priorite: Priorite
  readonly rang: number | null
  readonly chargeJh: number
  /** Besoin en dev par trimestre de ce lot (charge répartie uniformément sur sa durée). */
  readonly dev: number
  /** Lots dont celui-ci dépend et qu'une **autre** squad porte : « relais ← cle ». */
  readonly relais: readonly string[]
  /** Voie de rangement (à partir de 0) dans la ligne de la squad : deux lots simultanés d'une même squad ne se recouvrent pas à l'écran. */
  readonly voie: number
}

export type CauseHorsCapacite = 'capacite' | 'fragmentation'
export type BlocHorsCapacite = BlocSquad & {
  /** `capacite` : un trimestre du lot dépasse la capacité étendue du portefeuille (verdict « ne rentre pas ») ; `fragmentation` : le total tient, aucune squad seule n'a la place. */
  readonly cause: CauseHorsCapacite
}

export type TrimestreSquad = { readonly trimestre: Trimestre; readonly charge: number; readonly nominal: number; readonly etendue: number; readonly etat: EtatVerdict | 'absente' }

export type LigneSquadRepartition = {
  readonly code: string
  /** Rang d'affichage (à partir de 1). */
  readonly numero: number
  readonly origine: 'enveloppe' | 'scenario'
  /** Squads du scénario : engagée si le scénario est élu, sinon proposée (RG-CAP-04) ; `null` pour l'enveloppe. */
  readonly etat: 'engagee' | 'proposee' | null
  readonly empruntee: boolean
  /** Charge portée sur la capacité nominale, sur les trimestres où la squad existe ; `null` : aucune capacité. */
  readonly occupation: number | null
  /** Pic d'occupation : la plus forte charge sur la capacité nominale d'un trimestre (au-delà de 1, la squad est en extension) ; `null` sans capacité. */
  readonly pic: number | null
  /** Nombre de voies de la ligne (au moins 1). */
  readonly voies: number
  readonly parTrimestre: readonly TrimestreSquad[]
  readonly blocs: readonly BlocSquad[]
}

export type AlerteRepartition = { readonly code: 'non_chiffres' | 'a_placer' | 'hors_fenetre' | 'aucune_squad'; readonly nombre: number }

export type RepartitionSquads = {
  readonly lignes: readonly LigneSquadRepartition[]
  readonly horsCapacite: readonly BlocHorsCapacite[]
  readonly voiesHorsCapacite: number
  /** Nombre de relais entre squads (liens de dépendance dont les deux lots sont portés par deux squads différentes). */
  readonly relais: number
  readonly nonChiffres: readonly string[]
  readonly aPlacer: readonly string[]
  readonly horsFenetre: readonly string[]
  readonly alertes: readonly AlerteRepartition[]
}

export type EntreeRepartition = EntreeCapaciteSquads & {
  readonly lots: readonly LotChiffre[]
  readonly placements: Readonly<Record<string, Placement>>
  readonly scenarioElu: boolean
  /** Dépendances entre lots du scénario : `source` dépend de `cible`. */
  readonly liens: readonly LienRelais[]
}

type SquadCapacite = {
  readonly code: string
  readonly origine: 'enveloppe' | 'scenario'
  readonly etat: 'engagee' | 'proposee' | null
  readonly empruntee: boolean
  readonly nominal: readonly number[]
  readonly etendue: readonly number[]
}

/** Capacité de chaque squad par trimestre (personnes) : l'enveloppe, puis les squads du scénario ; les squads prêtées se retranchent de la dernière squad de l'enveloppe (RG-PF-02). */
const capacitesParSquad = (e: EntreeRepartition): readonly SquadCapacite[] => {
  const principal = gabaritDe(e, null)
  const pp = parametresDuGabarit(e.parametres, principal)
  const nomP = effectifNominal(principal, pp)
  const extP = effectifEtendu(principal, pp)
  const n = Math.max(0, Math.floor(e.enveloppe ?? 0))
  // Part présente (0 à 1) de chaque squad d'enveloppe par trimestre, après les prêts.
  const presence = Array.from({ length: n }, () => e.trimestres.map(() => 1))
  e.trimestres.forEach((t, q) => {
    let retrait = e.prets.reduce((s, p) => s + fractionTrimestre(t, p.debut, p.fin), 0)
    for (let i = n - 1; i >= 0 && retrait > EPS; i--) {
      const pris = Math.min(1, retrait)
      const ligne = presence[i]
      if (ligne !== undefined) ligne[q] = 1 - pris
      retrait -= pris
    }
  })
  const lignes: SquadCapacite[] = presence.map((p, i) => ({
    code: `S${String(i + 1)}`, origine: 'enveloppe', etat: null, empruntee: false, nominal: p.map((f) => f * nomP), etendue: p.map((f) => f * extP),
  }))
  const scenario = e.squads.toSorted((a: SquadScenario, b: SquadScenario) => comparer(a.code, b.code))
  for (const s of scenario) {
    const g = gabaritDe(e, s.gabarit)
    const ps = parametresDuGabarit(e.parametres, g)
    const fin = finEffective(s, ps.engagementMinMois)
    const f = e.trimestres.map((t) => fractionTrimestre(t, s.debut, fin))
    lignes.push({ code: s.code, origine: 'scenario', etat: e.scenarioElu ? 'engagee' : 'proposee', empruntee: s.pretePar !== null, nominal: f.map((x) => x * effectifNominal(g, ps)), etendue: f.map((x) => x * effectifEtendu(g, ps)) })
  }
  return lignes
}

/**
 * Répartit les lots placés entre les squads : par ordre de priorité (lots en cours et livrés d'abord, puis P1 classées, P1, P2, P3 ; à égalité,
 * début puis clé), chaque lot va à la squad qui porte déjà son initiative si elle a la place (la squad « garde son fil »), sinon à la première
 * qui a la place sur toute sa durée en nominal, puis en extension (RG-CAP-01). Aucune squad n'a la place : le lot est « hors capacité ».
 */
export const repartirParSquad = (e: EntreeRepartition): RepartitionSquads => {
  const principal = gabaritDe(e, null)
  const pp = parametresDuGabarit(e.parametres, principal)
  const squads = capacitesParSquad(e)
  const index = new Map(e.trimestres.map((t, i) => [t, i]))
  const charge = squads.map(() => e.trimestres.map(() => 0))
  const nonChiffres: string[] = []
  const aPlacer: string[] = []
  const horsFenetre: string[] = []

  type Candidat = { readonly lot: LotChiffre; readonly place: Placement; readonly dev: number; readonly trimestres: readonly number[] }
  const candidats: Candidat[] = []
  for (const l of e.lots) {
    if (l.chargeJh === null) {
      nonChiffres.push(l.cle)
      continue
    }
    const place = e.placements[l.cle]
    if (place === undefined) {
      aPlacer.push(l.cle)
      continue
    }
    const trimestres = Array.from({ length: place.duree }, (_, k) => index.get(trimestreDe(indexDe(place.debut) + k))).filter((i): i is number => i !== undefined)
    if (trimestres.length === 0) {
      horsFenetre.push(l.cle)
      continue
    }
    candidats.push({ lot: l, place, dev: devDeJh(l.chargeJh / place.duree, pp), trimestres })
  }
  const final = (s: string): number => (s === 'en_cours' || s === 'livre' ? 0 : 1)
  candidats.sort((a, b) =>
    final(a.lot.statut) - final(b.lot.statut) || cleClassement(a.lot.priorite, a.lot.rang) - cleClassement(b.lot.priorite, b.lot.rang) || indexDe(a.place.debut) - indexDe(b.place.debut) || comparer(a.lot.cle, b.lot.cle))

  const porteur = new Map<string, number>()
  const parInitiative = new Map<string, number>()
  const rentre = (s: number, c: Candidat, limite: 'nominal' | 'etendue'): boolean => {
    const cap = squads[s]
    return cap !== undefined && c.trimestres.every((q) => (charge[s]?.[q] ?? 0) + c.dev <= (cap[limite][q] ?? 0) + EPS && (cap.etendue[q] ?? 0) > EPS)
  }
  const refuses: Candidat[] = []
  for (const c of candidats) {
    const prefere = parInitiative.get(c.lot.initiative)
    const ordre = prefere === undefined ? squads.map((_, i) => i) : [prefere, ...squads.map((_, i) => i).filter((i) => i !== prefere)]
    // RG-CAP-01 : le nominal d'abord (squad de l'initiative, puis première squad qui a la place), l'extension ensuite.
    const choisie = ordre.find((s) => rentre(s, c, 'nominal')) ?? ordre.find((s) => rentre(s, c, 'etendue'))
    if (choisie === undefined) {
      refuses.push(c)
      continue
    }
    for (const q of c.trimestres) {
      const ligne = charge[choisie]
      if (ligne !== undefined) ligne[q] = (ligne[q] ?? 0) + c.dev
    }
    porteur.set(c.lot.cle, choisie)
    if (!parInitiative.has(c.lot.initiative)) parInitiative.set(c.lot.initiative, choisie)
  }

  // Verdict agrégé, pour dire si un lot hors capacité l'est faute de place (capacité) ou par fragmentation.
  const totalCharge = e.trimestres.map((_, q) => candidats.reduce((s, c) => s + (c.trimestres.includes(q) ? c.dev : 0), 0))
  const totalNominal = e.trimestres.map((_, q) => squads.reduce((s, x) => s + (x.nominal[q] ?? 0), 0))
  const totalEtendue = e.trimestres.map((_, q) => squads.reduce((s, x) => s + (x.etendue[q] ?? 0), 0))
  const agregat = absorber(totalCharge, e.trimestres.map((t, q) => ({ trimestre: t, squads: 0, nominal: totalNominal[q] ?? 0, etendue: totalEtendue[q] ?? 0 })))

  const liensParSource = new Map<string, string[]>()
  for (const l of e.liens) liensParSource.set(l.source, [...(liensParSource.get(l.source) ?? []), l.cible])
  const bloc = (c: Candidat, voie = 0): BlocSquad => ({
    cle: c.lot.cle, initiative: c.lot.initiative, titreInitiative: c.lot.titreInitiative, titreLot: c.lot.titreLot, debut: c.place.debut, duree: c.place.duree,
    priorite: c.lot.priorite, rang: c.lot.rang, chargeJh: c.lot.chargeJh ?? 0, dev: arrondi2(c.dev), voie,
    relais: [...new Set(liensParSource.get(c.lot.cle) ?? [])]
      .filter((cible) => porteur.has(cible) && porteur.get(cible) !== porteur.get(c.lot.cle) && porteur.has(c.lot.cle))
      .toSorted(comparer),
  })
  const parCle = (a: BlocSquad, b: BlocSquad): number => indexDe(a.debut) - indexDe(b.debut) || comparer(a.cle, b.cle)
  const lignes: LigneSquadRepartition[] = squads.map((s, i) => {
    const siens = candidats.filter((c) => porteur.get(c.lot.cle) === i)
    const voies = rangerBlocs(siens.map((c) => ({ cle: c.lot.cle, debut: c.place.debut, duree: c.place.duree })))
    const blocs = siens.map((c) => bloc(c, voies.get(c.lot.cle) ?? 0)).toSorted(parCle)
    const sommeCharge = (charge[i] ?? []).reduce((a, b) => a + b, 0)
    const sommeNominal = s.nominal.reduce((a, b) => a + b, 0)
    return {
      code: s.code, numero: i + 1, origine: s.origine, etat: s.etat, empruntee: s.empruntee,
      occupation: sommeNominal <= EPS ? null : arrondi2(sommeCharge / sommeNominal),
      voies: Math.max(1, nombreDeLignes(voies)),
      pic: sommeNominal <= EPS ? null : arrondi2(Math.max(0, ...(charge[i] ?? []).map((c, q) => ((s.nominal[q] ?? 0) <= EPS ? 0 : c / (s.nominal[q] ?? 1))))),
      parTrimestre: e.trimestres.map((t, q): TrimestreSquad => {
        const c = charge[i]?.[q] ?? 0
        const nominal = s.nominal[q] ?? 0
        const etendue = s.etendue[q] ?? 0
        let etat: TrimestreSquad['etat']
        if (etendue <= EPS) etat = 'absente'
        else if (c <= nominal + EPS) etat = 'nominal'
        else if (c <= etendue + EPS) etat = 'etendu'
        else etat = 'ne_rentre_pas'
        return { trimestre: t, charge: arrondi2(c), nominal: arrondi2(nominal), etendue: arrondi2(etendue), etat }
      }),
      blocs,
    }
  })
  const voiesHors = rangerBlocs(refuses.map((c) => ({ cle: c.lot.cle, debut: c.place.debut, duree: c.place.duree })))
  const horsCapacite: BlocHorsCapacite[] = refuses.map((c): BlocHorsCapacite => ({
    ...bloc(c, voiesHors.get(c.lot.cle) ?? 0), relais: [], cause: c.trimestres.some((q) => agregat[q]?.etat === 'ne_rentre_pas') ? 'capacite' : 'fragmentation',
  })).toSorted(parCle)
  const relais = lignes.reduce((s, l) => s + l.blocs.reduce((t, b) => t + b.relais.length, 0), 0)
  const alertes: AlerteRepartition[] = []
  if (squads.length === 0) alertes.push({ code: 'aucune_squad', nombre: 0 })
  if (nonChiffres.length > 0) alertes.push({ code: 'non_chiffres', nombre: nonChiffres.length })
  if (aPlacer.length > 0) alertes.push({ code: 'a_placer', nombre: aPlacer.length })
  if (horsFenetre.length > 0) alertes.push({ code: 'hors_fenetre', nombre: horsFenetre.length })
  return { lignes, horsCapacite, voiesHorsCapacite: Math.max(1, nombreDeLignes(voiesHors)), relais, nonChiffres: nonChiffres.toSorted(comparer), aPlacer: aPlacer.toSorted(comparer), horsFenetre: horsFenetre.toSorted(comparer), alertes }
}

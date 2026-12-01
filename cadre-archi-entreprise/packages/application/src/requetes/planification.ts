import {
  alertesScenario, anneeDeDepart, cleClassement, estP1Actif, type Priorite, chainesDeLots, chevauchements, insightsDependances, DateSouhaitee, err, fenetreDe, indexDe, insightsSimplifies, lotsAPlacer, lotsDeInitiative, lotsDuPortefeuille, nombreDeLignes, occupationParTrimestre, ok,
  dureeDesLots, resteADecouper, periodeDe, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, placementsModifiables, rangerBlocs, ScnId, trimestreDe,
  type AlerteScenario, type CodeAlerteScenario, type DecisionId, type Fenetre, type Initiative, type Insight, type LienChaine, type LigneChaine, type NiveauAlerte, type Occupation, type Periode,
  type Result, type Scenario, type Trimestre,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { versInitiativeScenario } from '../commandes/scenarios-sync.ts'
import { autoriser } from '../securite/autoriser.ts'
import { chargerAdherences } from './adherences.ts'
import { calculerRoadmap, type DepsCompositions } from './compositions.ts'
import { tous } from './commun.ts'

/** Un lot posé sur la timeline (la vue dépendances en fait ses blocs). */
export type BlocLotPlanification = {
  readonly cle: string
  readonly initiative: string
  readonly titreInitiative: string
  readonly titreLot: string | null
  readonly implicite: boolean
  readonly origine: string | null
  readonly debut: Trimestre
  readonly duree: number
  readonly fin: Trimestre
  readonly alertes: readonly CodeAlerteScenario[]
  /** Pire niveau parmi les dépendances non tenues dont ce lot est la source (tenon rouge ou orange) ; `null` : aucune. */
  readonly nonTenu: NiveauAlerte | null
}

/** Un bloc de la vue simplifiée : l'initiative, de son premier lot placé à son dernier. */
export type BlocInitiativePlanification = {
  readonly initiative: string
  readonly titre: string
  readonly origine: string | null
  /** Priorité et rang en vigueur (L4-E05) : pastille P1, P2 ou P3 sur le bloc. */
  readonly priorite: Priorite
  readonly rang: number | null
  readonly debut: Trimestre
  readonly duree: number
  readonly fin: Trimestre
  /** Date souhaitée de l'initiative (affichée dans le bac et lue par le retard cumulé). */
  readonly souhaite: Trimestre | null
  /** Ligne de rangement automatique (à partir de 0). */
  readonly ligne: number
  /** Reste à découper : la taille de l'initiative au-delà de ses lots (trimestres). Le bloc l'affiche à la suite, en pointillé, jusqu'à ce que des lots le remplissent. */
  readonly reste: number
  /** Durée minimale : la somme des lots (ou 1 sans lot) ; on peut allonger l'initiative, jamais la raccourcir en dessous. */
  readonly minimum: number
  /** Lots placés de l'initiative : plusieurs ⇒ le bloc se déplace en groupe ; son allongement se règle sur la taille de l'initiative. */
  readonly lots: readonly { readonly cle: string; readonly debut: Trimestre; readonly duree: number }[]
  readonly alertes: readonly CodeAlerteScenario[]
  readonly nonTenu: NiveauAlerte | null
  /** Le bloc ne touche pas la fenêtre de 24 mois affichée : il n'est pas dessiné, l'écran le signale. */
  readonly horsFenetre: boolean
}

export type CartePlanification = {
  readonly cle: string
  readonly initiative: string
  readonly titreInitiative: string
  readonly titreLot: string | null
  readonly implicite: boolean
  readonly origine: string | null
  readonly priorite: Priorite
  readonly rang: number | null
  readonly souhaite: Trimestre | null
  /** Durée proposée en posant le lot : un trimestre (la taille macro vient de l'extension Capacité). */
  readonly duree: number
}

/** Dépendance d'un lot du scénario vers un lot d'un **autre portefeuille** : une étiquette en bout de chaîne, jamais un trait. */
export type ExterneChaine = {
  readonly source: string
  readonly cible: string
  readonly cibleInitiative: string
  readonly cibleTitre: string | null
  readonly portefeuille: string
  readonly nonTenu: NiveauAlerte | null
}

/** Vue dépendances (F02) : lignes de chaînes de lots, tenons (liens entre lots du scénario), étiquettes externes, insights. */
export type VueDependancesPlanification = {
  readonly lignes: readonly LigneChaine[]
  readonly liens: readonly LienChaine[]
  readonly externes: readonly ExterneChaine[]
  readonly insights: { readonly bandeau: readonly Insight[]; readonly lecture: readonly Insight[] }
}

export type VuePlanification = {
  readonly scenario: Pick<Scenario, 'id' | 'titre' | 'statut' | 'portefeuille' | 'eluPar'>
  /** Les placements se modifient (brouillon ou soumis) et cet utilisateur peut les modifier : le serveur décide, jamais le front. */
  readonly modifiable: boolean
  readonly fenetre: Fenetre & { readonly annees: readonly number[] }
  readonly initiatives: readonly BlocInitiativePlanification[]
  readonly lots: readonly BlocLotPlanification[]
  readonly lignes: number
  readonly bac: readonly CartePlanification[]
  readonly occupation: { readonly initiatives: Occupation; readonly lots: Occupation }
  readonly insights: { readonly bandeau: readonly Insight[]; readonly lecture: readonly Insight[] }
  readonly dependances: VueDependancesPlanification
  /** Alertes du scénario (lot inconnu, hors portefeuille, abandonné, hors horizon) : calculées, jamais bloquantes. */
  readonly alertes: readonly AlerteScenario[]
  /** État de la roadmap quand ce scénario est celui affiché pour son portefeuille (RG-SCN-03) ; `null` : scénario archivé (jamais composé). */
  readonly etatRoadmap: 'officielle' | 'simulee' | 'non_arbitree' | null
  readonly election: { readonly decision: DecisionId; readonly statut: string } | null
}

const Entree = z.strictObject({ scenario: ScnId, annee: z.number().int().min(2000).max(2100).optional() })
export type EntreePlanification = z.input<typeof Entree>

const FIN = (p: Pick<Periode, 'fin'>): number => indexDe(p.fin)
/** Date souhaitée croissante, les lots sans date en dernier. */
const parSouhait = (a: { souhaite: Trimestre | null }, b: { souhaite: Trimestre | null }): number => {
  if (a.souhaite === null) return 1
  if (b.souhaite === null) return -1
  return indexDe(a.souhaite) - indexDe(b.souhaite)
}

const souhaitee = (i: Initiative | undefined): Trimestre | null => (i?.dateSouhaitee != null && DateSouhaitee.safeParse(i.dateSouhaitee).success ? (i.dateSouhaitee) : null)

/**
 * Lecture de l'écran de planification d'un scénario (L4-E04-F01) : blocs, bac, rangement, occupation par trimestre et insights, tous
 * **calculés par le code**. Les dépendances et les adhérences sont évaluées sur la composition où ce scénario est celui de son
 * portefeuille et où les autres portefeuilles gardent leur choix par défaut : un retard ou un chevauchement avec un autre portefeuille
 * se voit donc contre l'état réel de celui-ci. Rien n'est écrit ; rien ne bloque (alertes et insights, jamais un refus).
 */
export const lirePlanification =
  (deps: DepsCompositions) =>
  async (entree: EntreePlanification): Promise<Result<VuePlanification, ErreurCommande>> => {
    const acces = autoriser(deps, 'lirePlanification', typeof entree.scenario === 'string' ? entree.scenario : undefined)
    if (!acces.ok) return acces
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const objet = await deps.index.lire(lu.data.scenario)
    if (objet?.type !== 'scenario') return err({ code: 'objet_introuvable', id: lu.data.scenario })
    const scenario = objet

    const donnees = await chargerAdherences(deps, { surcharge: { portefeuille: scenario.portefeuille, placements: scenario.placements } })
    if (!donnees.ok) return donnees
    const { initiatives: completes, adherences, dependances } = donnees.valeur
    const vues = completes.map(versInitiativeScenario)
    const parIni = new Map(completes.map((i) => [i.id as string, i]))
    const lotsConnus = new Map<string, { initiative: Initiative; titreLot: string | null; implicite: boolean }>()
    for (const i of completes) for (const l of lotsDeInitiative(versInitiativeScenario(i))) lotsConnus.set(l.cle, { initiative: i, titreLot: l.titre, implicite: l.implicite })

    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const alertes = alertesScenario(scenario, vues, { aujourdhui: deps.horloge.aujourdhui(), horizonMois: etat.parametrage.horizonMois })

    // Pire niveau de dépendance non tenue par lot source (l'initiative agrégée vaut pour son premier lot placé).
    const placesParLot = new Map(scenario.placements.map((p) => [p.lot as string, p]))
    const niveauParLot = new Map<string, NiveauAlerte>()
    let nonTenues = 0
    const placees = new Set<string>()
    for (const p of scenario.placements) {
      const c = lotsConnus.get(p.lot)
      if (c !== undefined) placees.add(c.initiative.id)
    }
    /** Lots du scénario qui portent la dépendance : le lot lui-même, ou, pour l'initiative agrégée, son premier lot posé. */
    const sourcesDe = (d: (typeof dependances.resultat.dependances)[number]): readonly string[] => {
      if (d.sourceGenre === 'initiative') return (parIni.get(d.sourceInitiative)?.lots ?? []).map((l) => l.id as string).filter((id) => placesParLot.has(id)).toSorted((a, b) => indexDe(placesParLot.get(a)?.debut ?? '0-T1') - indexDe(placesParLot.get(b)?.debut ?? '0-T1')).slice(0, 1)
      if (placesParLot.has(d.source)) return [d.source]
      return []
    }
    const liensBruts: { source: string; cible: string; nonTenu: NiveauAlerte | null }[] = []
    const externes: ExterneChaine[] = []
    for (const d of dependances.resultat.dependances) {
      if (!placees.has(d.sourceInitiative)) continue
      const nonTenu = (d.etat === 'non_tenue' || d.etat === 'en_retard') && d.classeePar === null ? (d.alerte?.niveau ?? 'orange') : null
      if (nonTenu !== null) nonTenues += 1
      for (const s of sourcesDe(d)) {
        if (nonTenu !== null && (nonTenu === 'rouge' || !niveauParLot.has(s))) niveauParLot.set(s, nonTenu)
        if (d.cibleResolue !== null && placesParLot.has(d.cibleResolue)) liensBruts.push({ source: s, cible: d.cibleResolue, nonTenu })
        else if (d.entrePortefeuilles && d.cibleInitiative !== null && d.cibleResolue !== null) {
          const cible = parIni.get(d.cibleInitiative)
          externes.push({ source: s, cible: d.cibleResolue, cibleInitiative: d.cibleInitiative, cibleTitre: cible?.titre ?? null, portefeuille: cible?.portefeuille ?? '', nonTenu })
        }
      }
    }

    const lots: BlocLotPlanification[] = scenario.placements.flatMap((p) => {
      const c = lotsConnus.get(p.lot)
      if (c === undefined) return []
      return [{
        cle: p.lot, initiative: c.initiative.id, titreInitiative: c.initiative.titre, titreLot: c.titreLot, implicite: c.implicite, origine: c.initiative.origine ?? null,
        debut: p.debut, duree: p.duree, fin: periodeDe(p).fin, alertes: alertes.filter((a) => a.lot === p.lot).map((a) => a.code), nonTenu: niveauParLot.get(p.lot) ?? null,
      }]
    })
    const debutsPlaces = lots.map((l) => l.debut)
    const annee = lu.data.annee ?? anneeDeDepart(debutsPlaces, deps.horloge.aujourdhui())
    const fenetre = fenetreDe(annee)
    const premier = indexDe(fenetre.trimestres[0] ?? '0-T1')
    const dernier = premier + fenetre.trimestres.length - 1

    const groupes = new Map<string, BlocLotPlanification[]>()
    for (const l of lots) groupes.set(l.initiative, [...(groupes.get(l.initiative) ?? []), l])
    const brutes = [...groupes.entries()].toSorted(([a], [b]) => {
      if (a < b) return -1
      if (a > b) return 1
      return 0
    }).map(([id, ls]) => {
      const debut = ls.map((l) => indexDe(l.debut)).sort((a, b) => a - b)[0] ?? 0
      const fin = ls.map((l) => FIN({ fin: l.fin })).sort((a, b) => b - a)[0] ?? debut
      const ini = parIni.get(id)
      return { id, ini, ls, debut, fin }
    })
    const blocs = brutes.map((b) => ({ cle: b.id, debut: trimestreDe(b.debut), duree: b.fin - b.debut + 1 }))
    const rangs = rangerBlocs(blocs)
    const initiatives: BlocInitiativePlanification[] = brutes.map((b) => {
      const niveaux = new Set(b.ls.map((l) => l.nonTenu))
      const nonTenuOrange = niveaux.has('orange') ? 'orange' : null
      return {
        initiative: b.id, titre: b.ini?.titre ?? b.id, origine: b.ini?.origine ?? null, priorite: b.ini?.priorite ?? 'p3', rang: b.ini?.rang ?? null, debut: trimestreDe(b.debut), duree: b.fin - b.debut + 1, fin: trimestreDe(b.fin),
        souhaite: souhaitee(b.ini), ligne: rangs.get(b.id) ?? 0,
        reste: resteADecouper(b.ini?.dureeTrimestres ?? null, b.ini?.lots ?? []), minimum: dureeDesLots(b.ini?.lots ?? []) ?? 1,
        lots: b.ls.map((l) => ({ cle: l.cle, debut: l.debut, duree: l.duree })),
        alertes: [...new Set(b.ls.flatMap((l) => l.alertes))],
        nonTenu: niveaux.has('rouge') ? 'rouge' : nonTenuOrange,
        horsFenetre: b.fin < premier || b.debut > dernier,
      }
    })

    const bac: CartePlanification[] = lotsAPlacer(scenario, vues)
      .map((l) => {
        const ini = parIni.get(l.initiative)
        return { cle: l.cle, initiative: l.initiative, titreInitiative: ini?.titre ?? '', titreLot: l.titre, implicite: l.implicite, origine: ini?.origine ?? null, priorite: ini?.priorite ?? 'p3', rang: ini?.rang ?? null, souhaite: souhaitee(ini), duree: l.duree }
      })
      // Priorité et rang (P1 classées, P1 non classées, P2, P3), puis date souhaitée croissante, puis ID.
      .toSorted((a, b) => cleClassement(a.priorite, a.rang) - cleClassement(b.priorite, b.rang) || parSouhait(a, b) || Number(a.cle > b.cle) - Number(a.cle < b.cle))

    const total = new Set([...lotsDuPortefeuille(vues, scenario.portefeuille).map((l) => l.initiative as string), ...initiatives.map((i) => i.initiative)]).size
    const paires = adherences
      .filter((r) => r.etat !== 'qualifiee' || r.qualification === 'conflit' || r.qualification === 'doublon')
      .map((r) => ({ a: r.a, b: r.b, elements: r.signaux[0]?.elements ?? [] }))
    const unites = initiatives.map((i) => ({ cle: i.initiative, debut: i.debut, duree: i.duree, souhaite: i.souhaite }))
    // « P1 toutes démarrées » : les P1 non finales du portefeuille, placées ou non, et le dernier début parmi les P1 placées.
    const p1Portefeuille = [...new Set(lotsDuPortefeuille(vues, scenario.portefeuille).map((l) => l.initiative as string))].filter((id) => {
      const i = parIni.get(id)
      return i !== undefined && estP1Actif(i)
    })
    const p1Debuts = initiatives.filter((b) => parIni.get(b.initiative)?.priorite === 'p1').map((b) => b.debut)
    const insights = insightsSimplifies({
      p1: { total: p1Portefeuille.length, debuts: p1Debuts },
      unites, total, fenetre, dependancesNonTenues: nonTenues,
      adherencesAQualifier: adherences.filter((r) => (r.etat === 'proposee' || r.etat === 'a_requalifier') && placees.has(r.a) && placees.has(r.b)).length,
      chevauchements: chevauchements(paires, unites),
    })

    // Vue dépendances (F02) : chaînes de lots et leurs insights ; les liens ne gardent que les couples de lots du scénario, sans doublon.
    const lotsChaine = lots.map((l) => ({ cle: l.cle, initiative: l.initiative, titreInitiative: l.titreInitiative, debut: l.debut, duree: l.duree }))
    const dejaVus = new Set<string>()
    const liens: LienChaine[] = liensBruts.filter((l) => {
      const cle = `${l.source}>${l.cible}`
      if (dejaVus.has(cle)) return false
      dejaVus.add(cle)
      return true
    })
    const lignesChaines = chainesDeLots(lotsChaine, liens)
    const aQualifier = adherences.filter((r) => (r.etat === 'proposee' || r.etat === 'a_requalifier') && placees.has(r.a) && placees.has(r.b)).length
    const insightsDeps = insightsDependances({
      lots: lotsChaine, liens, lignes: lignesChaines, fenetre, initiatives: initiatives.length, dependancesNonTenues: nonTenues, adherencesAQualifier: aQualifier, chevauchements: chevauchements(paires, unites),
    })

    const decisions = await tous(deps.index, 'decision')
    const ouverte = decisions.find((d) => d.typeDecision === 'planification' && (d.statut === 'brouillon' || d.statut === 'soumise') && d.liens.some((l) => l.type === 'elit' && l.cible === scenario.id))
    const roadmap = scenario.statut === 'archive'
      ? null
      : await calculerRoadmap(deps, { selection: [{ portefeuille: scenario.portefeuille, choix: scenario.id }] })
    const roles = acces.valeur.roles
    const annees = [...new Set([annee - 1, annee, annee + 1, annee + 2, ...debutsPlaces.map((d) => Number(d.slice(0, 4)))])].sort((a, b) => a - b)
    return ok({
      scenario: { id: scenario.id, titre: scenario.titre, statut: scenario.statut, portefeuille: scenario.portefeuille, eluPar: scenario.eluPar },
      modifiable: placementsModifiables(scenario.statut) && (roles.includes('architecte') || roles.includes('porteur')),
      fenetre: { ...fenetre, annees },
      initiatives, lots, lignes: nombreDeLignes(rangs), bac,
      occupation: { initiatives: occupationParTrimestre(blocs, fenetre), lots: occupationParTrimestre(lots.map((l) => ({ cle: l.cle, debut: l.debut, duree: l.duree })), fenetre) },
      insights, dependances: { lignes: lignesChaines, liens, externes, insights: insightsDeps }, alertes,
      etatRoadmap: roadmap?.ok ? roadmap.valeur.vue.etat : null,
      election: ouverte === undefined ? null : { decision: ouverte.id, statut: ouverte.statut },
    })
  }

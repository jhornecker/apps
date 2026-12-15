import {
  CampagneId, CodeParametre, campagneDe, comparerIds, effectifsQuadrants, err, estRetenueSurExercice, grilleCampagne, lireCampagneId, medianeBasse, naturePeriode, niveauValeur, ok,
  portefeuillesDeCampagne, quadrantCoutValeur, SEUIL_VALEUR, type GroupeGrilleCampagne, type IniId, type NatureCampagne, type NiveauValeur, type QuadrantCoutValeur, type Result, type SituationRoadmap,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { chargerCampagne, r, type DepsCampagne } from './campagne.ts'
import { entreesGrilleCampagne } from './grille-campagne.ts'

// Vue « Coût × valeur » de l'étape Arbitrer (UX-E08-F04, LLD `docs/lld/UX-E08-F04.md`) : les initiatives de la grille de la campagne, placées par coût total et
// valeur sur 5. Valeur, médiane, quadrants et effectifs sont calculés ici (domaine) ; le front ne fait que la géométrie.

const Entree = z.strictObject({ campagne: CampagneId, portefeuille: CodeParametre.optional() })
export type EntreeLireCoutValeurCampagne = z.input<typeof Entree>

/** Situation de l'initiative dans la campagne : `projetee` seulement dans l'annuelle (projetée non retenue). Point plein : retenue ou projetée (CV-7). */
/** La situation dans l'exercice est UNE : celle de la Roadmap (`SituationRoadmap`), lue de la même façon partout. */
export type SituationCoutValeur = SituationRoadmap

export type NonPlaceeCoutValeur = {
  readonly initiative: IniId
  readonly titre: string
  readonly portefeuille: string | null
  /** Coût total en euros (alloué, sinon demandé, CV-2). */
  readonly cout: number
  readonly dedans: boolean
  readonly situation: SituationCoutValeur
}

export type PointCoutValeur = NonPlaceeCoutValeur & {
  /** Valeur sur 5, au dixième (`niveauValeur`). */
  readonly valeur: number
  readonly notes: NiveauValeur['notes']
  readonly comptees: number
  readonly quadrant: QuadrantCoutValeur
}

export type CoutValeurCampagne = {
  readonly campagne: CampagneId
  readonly nature: NatureCampagne
  /** Options du filtre portefeuille (« Tous » puis celles-ci) : portefeuilles de la campagne, de l'exercice pour l'annuelle. */
  readonly portefeuilles: readonly string[]
  /** Portefeuilles de l'exercice, dans l'ordre de l'exercice : le rang donne la teinte et la forme d'un portefeuille, stables d'une campagne à l'autre (RG-CXV-08). */
  readonly ordrePortefeuilles: readonly string[]
  /** Filtre appliqué ; nul : tous (un code hors des options est ignoré, CV-6). */
  readonly portefeuille: string | null
  readonly seuilValeur: number
  /** Médiane basse des coûts des points affichés ; nulle sans point. */
  readonly medianeCout: number | null
  readonly effectifs: Record<QuadrantCoutValeur, number>
  readonly points: readonly PointCoutValeur[]
  /** Initiatives sans aucune note de valeur : pas de point, listées sous le graphique (RG-CXV-10). */
  readonly nonPlacees: readonly NonPlaceeCoutValeur[]
}

const COMPTES: readonly GroupeGrilleCampagne[] = ['engagees_avant', 'retenues', 'retenues_ou_projetees']

/** La vue Coût × valeur d'une campagne : `objet_introuvable` si elle n'existe pas. Tout rôle reconnu ; extension Budget exigée. */
export const lireCoutValeurCampagne =
  (deps: DepsCampagne) =>
  async (entree: EntreeLireCoutValeurCampagne): Promise<Result<CoutValeurCampagne, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireCoutValeurCampagne', entree.campagne)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'campagne', 'valeur_invalide'))
    const { exercice: idExercice, periode } = lireCampagneId(lu.data.campagne)
    const charge = await chargerCampagne(deps, idExercice)
    if (!charge.ok) return charge
    const { exercice, initiatives, lignes } = charge.valeur
    const c = campagneDe(exercice, periode)
    if (c === undefined) return err({ code: 'objet_introuvable', id: lu.data.campagne })
    const portefeuilles = portefeuillesDeCampagne(exercice, c)
    const filtre = lu.data.portefeuille !== undefined && portefeuilles.includes(lu.data.portefeuille) ? lu.data.portefeuille : null
    // CV-1 : les lignes de la grille, dans l'affichage classique ; leur groupe dit si elles comptent (point plein).
    const { cadre, lignesPeriode, entrees } = entreesGrilleCampagne(charge.valeur)
    const blocs = grilleCampagne(cadre, lignesPeriode, periode, entrees, { affichage: 'classique', tri: null }) ?? []
    const vues = blocs.flatMap((b) => b.groupes.flatMap((g) => g.lignes.map((l) => ({ retenue: l.entree.retenue, dedans: COMPTES.includes(g.groupe) }))))
      .filter((x) => filtre === null || x.retenue.portefeuille === filtre)
      .toSorted((a, b) => comparerIds(a.retenue.initiative, b.retenue.initiative))
    const lignesPlacees = vues.flatMap((x) => {
      const i = initiatives.get(x.retenue.initiative)
      const lc = lignes.find((l) => l.initiative === x.retenue.initiative)
      if (i === undefined || lc === undefined) return []
      const situation: SituationCoutValeur = !x.dedans ? 'non_retenue' : periode !== 'annuelle' || estRetenueSurExercice(x.retenue, exercice.id) ? 'retenue' : 'projetee'
      const base: NonPlaceeCoutValeur = { initiative: i.id, titre: i.titre, portefeuille: i.portefeuille, cout: r(lc.montants.coutTotalAlloue), dedans: x.dedans, situation }
      return [{ base, niveau: niveauValeur(i.wsjf) }]
    })
    const avecValeur = lignesPlacees.filter((x) => x.niveau.valeur !== null)
    const mediane = medianeBasse(avecValeur.map((x) => x.base.cout))
    const points: PointCoutValeur[] = avecValeur.flatMap(({ base, niveau }) =>
      niveau.valeur === null || mediane === null ? [] : [{ ...base, valeur: niveau.valeur, notes: niveau.notes, comptees: niveau.comptees, quadrant: quadrantCoutValeur(niveau.valeur, base.cout, mediane) }])
    return ok({
      campagne: lu.data.campagne, nature: naturePeriode(periode), portefeuilles, ordrePortefeuilles: exercice.portefeuilles.map((p) => p.portefeuille), portefeuille: filtre, seuilValeur: SEUIL_VALEUR, medianeCout: mediane,
      effectifs: effectifsQuadrants(points.map((p) => p.quadrant)), points,
      nonPlacees: lignesPlacees.filter((x) => x.niveau.valeur === null).map((x) => x.base),
    })
  }

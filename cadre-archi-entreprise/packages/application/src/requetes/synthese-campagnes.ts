import {
  atterrissageAuDessus, atterrissageExercice, bilansFiges, chiffresBudget, ecartMontantBudget, enteteDePortee, type ChiffresBudget, type EnteteBudget, perimetreAnnuelle, reliquatsParNature, sansBudget, ventilationAnnuelle, ventilationPeriode, type LigneRetenue, type VentilationAnnuelle, type VentilationPeriode, CampagneId, debutPeriode, dureePeriode, rangsPeriode, dernierTraite, err, ExerciceId, lecturePortefeuilles, lignePeriode, lireCampagneId, ok, ordreCampagnes, periodesAOuvrirLues, syntheseDeCampagne,
  synthesesDeCampagnes, type AtterrissageExercice, type LecturePortefeuille, type PeriodeAOuvrirLue, type CadrePeriode, type LignePeriode, type Result, type SyntheseDeCampagne,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { arrondi, chargerCampagne, r, type CampagneChargee, type DepsCampagne } from './campagne.ts'

// Synthèses de campagne et atterrissage de l'exercice (UX-E04-F13, RG-PER-01 à 13 ; LLD `docs/lld/UX-E04-F13.md` §5). Deux lectures : toutes les campagnes de
// l'exercice (page Exercice) et une campagne (bandeau commun des étapes, Q2). `lireBandeauCampagne` (F08) est retirée en L11 (UX-E04-F18, F19).

export type PeriodeChargee = { readonly cadre: CadrePeriode; readonly lignes: readonly LignePeriode[] }

/** Le cadre et les lignes de période depuis la campagne chargée (une seule lecture de l'index). Bilans figés : ceux des campagnes clôturées (F15 V15-1). */
export const chargerPeriode = (charge: CampagneChargee): PeriodeChargee => {
  const { exercice, initiatives, lignes, synthese } = charge
  return {
    cadre: { exercice, disponible: synthese.detail.disponible, reserve: synthese.reserve, runExistant: synthese.detail.runExistant, bilans: bilansFiges(exercice) },
    lignes: lignes.flatMap((l) => {
      const i = initiatives.get(l.initiative)
      return i === undefined ? [] : [lignePeriode(exercice.id, i, l.montants)]
    }),
  }
}

// --- Arrondis de sortie (à l'euro, `null` conservé) ---

export const sortieSynthese = (s: SyntheseDeCampagne): SyntheseDeCampagne => ({
  ...s, base: arrondi(s.base), retenu: r(s.retenu), ecart: arrondi(s.ecart),
  annuelle: s.annuelle === null ? null : {
    retenu: r(s.annuelle.retenu), projete: r(s.annuelle.projete), resteAAffecter: arrondi(s.annuelle.resteAAffecter),
    run: { existant: r(s.annuelle.run.existant), nouveau: r(s.annuelle.run.nouveau), annee: r(s.annuelle.run.annee) },
  },
  portefeuilles: s.portefeuilles.map((p) => ({ ...p, enveloppe: arrondi(p.enveloppe), passe: r(p.passe), base: arrondi(p.base), retenu: r(p.retenu), ecart: arrondi(p.ecart) })),
})

export const sortieAtterrissage = (a: AtterrissageExercice): AtterrissageExercice => ({
  disponible: arrondi(a.disponible), engage: r(a.engage), restant: r(a.restant), sansEnveloppe: r(a.sansEnveloppe), reserve: arrondi(a.reserve), reserveComptee: arrondi(a.reserveComptee),
  total: arrondi(a.total), ecart: arrondi(a.ecart), ecartPart: a.ecartPart === null ? null : Math.round(a.ecartPart * 10_000) / 10_000, projection: r(a.projection),
  portefeuilles: a.portefeuilles.map((p) => ({
    ...p, enveloppe: arrondi(p.enveloppe), baseReevaluee: arrondi(p.baseReevaluee), consomme: r(p.consomme), restant: r(p.restant), total: r(p.total), ecart: arrondi(p.ecart),
    trimestres: p.trimestres.map((t) => ({ ...t, consommation: r(t.consommation), base: arrondi(t.base), atterri: r(t.atterri) })),
  })),
})

/** Les chiffres du budget arrondis à l'euro ; l'écart est recalculé sur les montants arrondis pour que l'état et les montants affichés se lisent ensemble. */
export const sortieChiffresBudget = (c: ChiffresBudget): ChiffresBudget => {
  const portefeuilles = c.portefeuilles.map((p) => {
    const retenu = r(p.retenu), projete = r(p.projete), enveloppe = arrondi(p.enveloppe)
    const ecart = ecartMontantBudget(retenu + projete, enveloppe)
    return { ...p, enveloppe, retenu, projete, arbitre: retenu + projete, ecart, atterrissageAuDessus: atterrissageAuDessus(ecart, p.entete.ecart) }
  })
  const retenu = r(c.retenu), projete = r(c.projete), disponible = arrondi(c.disponible)
  const ecartExercice = ecartMontantBudget(retenu + projete, disponible)
  return {
    ...c, disponible, enveloppes: arrondi(c.enveloppes), reserve: arrondi(c.reserve), retenu, projete, arbitre: retenu + projete, ecart: ecartExercice, atterrissageAuDessus: atterrissageAuDessus(ecartExercice, c.entete.ecart),
    portefeuilles, portefeuillesEnDepassement: portefeuilles.filter((p) => p.ecart.etat === 'depasse').length,
  }
}

export type SynthesesCampagnes = {
  /** La synthèse budgétaire unique (`chiffresBudget`) : tous les écrans et exports lisent ces chiffres. */
  readonly budget: ChiffresBudget
  readonly exercice: ExerciceId; readonly disponible: number | null; readonly campagnes: SyntheseDeCampagne[]; readonly atterrissage: AtterrissageExercice
  /** F16 : campagnes « prévues » (calculées) et leur base, une ligne par portefeuille, rang du dernier trimestre traité (0 à 4). */
  readonly aOuvrir: PeriodeAOuvrirLue[]; readonly portefeuilles: LecturePortefeuille[]; readonly dernierTraite: number
  /** Ordre des lignes du tableau des campagnes : campagnes et « prévues » confondues (`ordreCampagnes`). */
  readonly ordre: CampagneId[]
}
/**
 * F17 (bandeau commun des étapes) : durée en mois, mois restants de l'exercice et passé des portefeuilles (formule de la base, nuls pour l'annuelle ou une période
 * qui commence au premier trimestre), nombre de retenues qui consomment sur la période (nul pour l'annuelle), écart rapporté à la base (nul sans base) ;
 * `clotureEnFinExercice` : l'annuelle ne se clôture qu'une fois les campagnes de période clôturées (F15 Q4), l'étape Clôturer l'annonce « en fin d'exercice ».
 */
export type BandeauPeriode = {
  readonly mois: number; readonly moisRestants: number | null; readonly passe: number | null; readonly initiatives: number | null; readonly ecartPart: number | null
  readonly clotureEnFinExercice: boolean
  /** UX-E04-F21 : les quatre cases du bandeau de l'annuelle ventilées CAPEX / OPEX (RG-VEN-05 à 09) ; nul pour une campagne de période (étape V5). */
  readonly ventilation: VentilationAnnuelle | null
  /** UX-E04-F21, V5 : base, retenu et écart d'une campagne de période ventilés ; nul pour l'annuelle et une période clôturée. */
  readonly ventilationPeriode: VentilationPeriode | null
  /** E5 : ce que les enveloppes de portefeuille totalisent (euros arrondis au millier) et l'écart du budget de l'exercice à cette somme (budget − somme : positif = non réparti, négatif = enveloppes au-delà du budget) ; nul hors annuelle, sans budget ou sans enveloppe saisie. */
  readonly enveloppesPortefeuilles: { readonly somme: number; readonly ecart: number } | null
}
/** `entete` : la ligne de pilotage de la portée de la campagne (l'exercice pour l'annuelle), lue dans la synthèse budgétaire unique. */
export type SyntheseCampagnePeriode = { readonly synthese: SyntheseDeCampagne; readonly atterrissage: AtterrissageExercice; readonly bandeau: BandeauPeriode; readonly entete: EnteteBudget }

const part = (n: number): number => Math.round(n * 10_000) / 10_000
/** RG-VAR-03 : les compléments du bandeau d'une campagne. */
export const bandeauPeriode = (s: SyntheseDeCampagne, lignes: readonly LignePeriode[], periodesEnCours = false): BandeauPeriode => {
  const debut = debutPeriode(s.periode)
  const rangs = rangsPeriode(s.periode)
  const annuelle = s.periode === 'annuelle'
  const codes = s.portefeuilles.map((p) => p.portefeuille)
  const consomme = (l: LignePeriode): boolean => rangs.some((k) => (l.consommation[k - 1] ?? 0) > 0)
  return {
    mois: dureePeriode(s.periode) * 3,
    moisRestants: annuelle || debut === 1 ? null : (5 - debut) * 3,
    passe: annuelle || debut === 1 ? null : r(s.portefeuilles.reduce((t, p) => t + p.passe, 0)),
    initiatives: annuelle ? null : lignes.filter((l) => l.retenue && l.portefeuille !== null && codes.includes(l.portefeuille) && consomme(l)).length,
    ecartPart: s.base === null || s.ecart === null || s.base === 0 ? null : part(s.ecart / s.base),
    clotureEnFinExercice: annuelle && periodesEnCours,
    ventilation: null,
    ventilationPeriode: null,
    enveloppesPortefeuilles: null,
  }
}

/**
 * UX-E04-F21 : la ventilation de l'annuelle. Les non retenues chiffrées sont le groupe « ni retenues ni projetées » de `perimetreAnnuelle` (relu, jamais
 * recopié : la grille et le bandeau ne divergent pas) ; les non chiffrées, `sansBudget` de l'annuelle.
 */
export const ventilationDeLAnnuelle = (charge: CampagneChargee, cadre: CadrePeriode, lignes: readonly LignePeriode[]): VentilationAnnuelle => {
  const retenues: LigneRetenue[] = charge.lignes.flatMap((l) => {
    const i = charge.initiatives.get(l.initiative)
    return i === undefined ? [] : [{ initiative: l.initiative, titre: l.titre, statut: l.statut, portefeuille: l.portefeuille, campagneRetenue: i.campagneRetenue, montants: l.montants }]
  })
  const autres = new Set(perimetreAnnuelle(charge.exercice, retenues).autres.map((l) => l.initiative))
  const v = ventilationAnnuelle(
    cadre, charge.exercice, reliquatsParNature(charge.lignes.map((l) => l.montants)), lignes, lignes.filter((l) => autres.has(l.initiative)), sansBudget(retenues, null).length,
  )
  // A15 : le nombre est LE compteur de la synthèse unique (non retenues, sans budget comprises), pas le seul groupe chiffré de la grille.
  return { ...v, nonRetenues: { ...v.nonRetenues, nombre: lignes.filter((l) => l.nonRetenue).length } }
}

/** E5 : somme des enveloppes saisies des portefeuilles et écart du budget de l'exercice à cette somme (fonction pure, arrondi au millier comme le reste du bandeau). */
export const enveloppesDesPortefeuilles = (enveloppes: readonly (number | null)[], budget: number | null): { somme: number; ecart: number } | null => {
  const saisies = enveloppes.filter((e): e is number => e !== null)
  if (budget === null || saisies.length === 0) return null
  const somme = saisies.reduce((t, e) => t + e, 0)
  const arrondie = arrondi(somme) ?? 0
  return { somme: arrondie, ecart: budget - arrondie }
}

const EntreeExercice = z.strictObject({ exercice: ExerciceId })
const EntreeCampagne = z.strictObject({ campagne: CampagneId })

/** Toutes les campagnes de l'exercice (base, retenu, écart) et l'atterrissage à périmètre constant. Tout rôle reconnu. */
export const listerSynthesesCampagnes =
  (deps: DepsCampagne) =>
  async (entree: { exercice: string }): Promise<Result<SynthesesCampagnes, ErreurCommande>> => {
    const acces = autoriser(deps, 'listerSynthesesCampagnes', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeExercice.safeParse(entree)
    if (!lu.success) return err(validation('exercice', 'id_invalide'))
    const charge = await chargerCampagne(deps, lu.data.exercice)
    if (!charge.ok) return charge
    const { cadre, lignes } = chargerPeriode(charge.valeur)
    return ok({
      budget: sortieChiffresBudget(chiffresBudget(cadre, lignes)),
      exercice: cadre.exercice.id, disponible: arrondi(cadre.disponible),
      campagnes: synthesesDeCampagnes(cadre, lignes).map(sortieSynthese), atterrissage: sortieAtterrissage(atterrissageExercice(cadre, lignes)),
      aOuvrir: periodesAOuvrirLues(cadre, lignes).map((x) => ({ ...x, base: arrondi(x.base), portefeuilles: x.portefeuilles.map((p) => ({ ...p, base: arrondi(p.base) })) })),
      portefeuilles: lecturePortefeuilles(cadre, lignes).map((x) => ({
        ...x, enveloppe: arrondi(x.enveloppe), base: arrondi(x.base), retenu: r(x.retenu), ecart: arrondi(x.ecart), projete: r(x.projete), atterrissage: r(x.atterrissage), ecartAtterrissage: arrondi(x.ecartAtterrissage),
      })),
      dernierTraite: dernierTraite(cadre),
      ordre: ordreCampagnes(cadre.exercice),
    })
  }

/** Une campagne (base, retenu, écart) et l'atterrissage de son exercice ; campagne absente de l'exercice : `objet_introuvable`. Tout rôle reconnu. */
export const lireSyntheseCampagne =
  (deps: DepsCampagne) =>
  async (entree: { campagne: string }): Promise<Result<SyntheseCampagnePeriode, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSyntheseCampagne', entree.campagne)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeCampagne.safeParse(entree)
    if (!lu.success) return err(validation('campagne', 'id_invalide'))
    const { exercice, periode } = lireCampagneId(lu.data.campagne)
    const charge = await chargerCampagne(deps, exercice)
    if (!charge.ok) return charge
    const { cadre, lignes } = chargerPeriode(charge.valeur)
    const s = syntheseDeCampagne(cadre, lignes, periode)
    if (s === undefined) return err({ code: 'objet_introuvable', id: lu.data.campagne })
    const chiffres = sortieChiffresBudget(chiffresBudget(cadre, lignes))
    const ventilation = periode === 'annuelle' ? ventilationDeLAnnuelle(charge.valeur, cadre, lignes) : null
    const bandeau = bandeauPeriode(s, lignes, cadre.exercice.campagnes.some((c) => c.periode !== 'annuelle' && c.etat === 'en_cours'))
    return ok({
      synthese: sortieSynthese(s), atterrissage: sortieAtterrissage(atterrissageExercice(cadre, lignes)),
      entete: periode === 'annuelle' ? chiffres.entete : enteteDePortee(chiffres, s.portefeuilles.map((p) => p.portefeuille)),
      bandeau: periode === 'annuelle'
        ? { ...bandeau, ventilation, enveloppesPortefeuilles: enveloppesDesPortefeuilles(cadre.exercice.portefeuilles.map((p) => p.enveloppe), ventilation?.budget.total ?? null) }
        : { ...bandeau, ventilationPeriode: ventilationPeriode(cadre, lignes, periode, charge.valeur.exercice.ventilation) },
    })
  }

import {
  apercuOuverture, aRevoir, atterrissageExercice, bilanDeCampagne, CampagneId, campagnesDePeriodeEnCours, CodeParametre, err, etApres, ExerciceId, idCampagne, lireCampagneId,
  NatureCampagne, ok, periodeDepuis, syntheseDeCampagne, trimestresPeriode,
  type ApercuOuvertureCampagne, type AtterrissageExercice, type BilanCampagne, type ClotureCampagne, type EtApres, type EtatCampagne, type IniId, type Result, type SyntheseDeCampagne,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { arrondi, chargerCampagne, r, type DepsCampagne } from './campagne.ts'
import { chargerPeriode, sortieAtterrissage, sortieSynthese } from './synthese-campagnes.ts'

// Aperçus de la clôture (UX-E04-F15, page Clôturer F19) et de l'ouverture d'une campagne (F16, dialogue). Le même calcul que les commandes, sans rien écrire.

export type ApercuCloture = {
  readonly synthese: SyntheseDeCampagne
  /** Le bilan figé (campagne clôturée qui en porte un) ou celui qui serait figé maintenant. */
  readonly bilan: BilanCampagne
  readonly fige: boolean
  readonly cloture: ClotureCampagne | null
  /** RG-RAF-09 : engagées dont le reste à faire est à revoir à l'arrêt de la campagne (dernier trimestre). */
  readonly aRevoir: readonly { readonly initiative: IniId; readonly titre: string }[]
  /** RG-CLO-06 : la campagne suivante de même durée ; nulle sans suivante et pour l'annuelle. */
  readonly etApres: EtApres | null
  /** Annuelle seulement (RG-CLO-07, 08) : campagnes de période en cours (qui bloquent) et projection tracée de chaque campagne de période clôturée. */
  readonly annuelle: {
    readonly enCours: readonly CampagneId[]
    readonly periodes: readonly { readonly campagne: CampagneId; readonly etat: EtatCampagne; readonly projection: number | null; readonly atterrissage: number | null }[]
  } | null
  readonly atterrissage: AtterrissageExercice
}

const EntreeCampagne = z.strictObject({ campagne: CampagneId })

const sortieEtApres = (a: EtApres | null): EtApres | null =>
  a === null ? null : { ...a, enveloppes: arrondi(a.enveloppes), passe: r(a.passe), base: arrondi(a.base), dejaPris: r(a.dejaPris), marge: arrondi(a.marge), atterrissage: arrondi(a.atterrissage) }

/** RG-CLO-01, 06 à 08 : ce que la page Clôturer affiche avant le geste. Tout rôle reconnu. */
export const previsualiserCloture =
  (deps: DepsCampagne) =>
  async (entree: { campagne: string }): Promise<Result<ApercuCloture, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserCloture', entree.campagne)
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
    const c = cadre.exercice.campagnes.find((x) => x.periode === periode)
    if (s === undefined || c === undefined) return err({ code: 'objet_introuvable', id: lu.data.campagne })
    const atterrissage = atterrissageExercice(cadre, lignes)
    const cloture = c.etat === 'cloturee' ? c.cloture : null
    const arrete = trimestresPeriode(cadre.exercice, periode).at(-1)
    const lignesRevoir = charge.valeur.lignes.flatMap((l) => {
      const i = charge.valeur.initiatives.get(l.initiative)
      return i === undefined ? [] : [{ initiative: i.id, titre: i.titre, campagneRetenue: i.campagneRetenue, demarrage: i.demarrage, resteAFaire: i.resteAFaire, montants: l.montants }]
    })
    return ok({
      synthese: sortieSynthese(s),
      bilan: cloture?.bilan ?? bilanDeCampagne(s, atterrissage),
      fige: cloture !== null,
      cloture,
      aRevoir: arrete === undefined ? [] : aRevoir(lignesRevoir, cadre.exercice.id, arrete).map((l) => ({ initiative: l.initiative, titre: l.titre })),
      etApres: sortieEtApres(etApres(cadre, lignes, periode, atterrissage.total)),
      annuelle: periode !== 'annuelle' ? null : {
        enCours: campagnesDePeriodeEnCours(cadre.exercice),
        periodes: cadre.exercice.campagnes.filter((x) => x.periode !== 'annuelle').map((x) => ({
          campagne: idCampagne(cadre.exercice.id, x.periode), etat: x.etat, projection: x.cloture?.bilan.projection ?? null, atterrissage: x.cloture?.bilan.atterrissage ?? null,
        })),
      },
      atterrissage: sortieAtterrissage(atterrissage),
    })
  }

const EntreeOuverture = z.strictObject({
  exercice: ExerciceId,
  nature: NatureCampagne,
  debut: z.number().int().min(1).max(4).optional(),
  dureeTrimestres: z.number().int().min(1).max(4).optional(),
  portefeuilles: z.array(CodeParametre).max(100).optional(),
})
export type EntreePrevisualiserOuvertureCampagne = z.input<typeof EntreeOuverture>

/** F16 RG-VEX-06 : le calcul du dialogue « Ouvrir une campagne » (portefeuilles proposés, base, conflit), sans rien écrire. Tout rôle reconnu. */
export const previsualiserOuvertureCampagne =
  (deps: DepsCampagne) =>
  async (entree: EntreePrevisualiserOuvertureCampagne): Promise<Result<ApercuOuvertureCampagne, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserOuvertureCampagne', typeof entree.exercice === 'string' ? entree.exercice : undefined)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeOuverture.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const { nature, debut, dureeTrimestres } = lu.data
    const periode = periodeDepuis(nature, debut ?? 1, dureeTrimestres ?? (nature === 'annuelle' ? 4 : 1))
    if (periode === null) return err(validation('debut', 'periode_invalide'))
    const charge = await chargerCampagne(deps, lu.data.exercice)
    if (!charge.ok) return charge
    const { cadre, lignes } = chargerPeriode(charge.valeur)
    const a = apercuOuverture(cadre, lignes, periode, lu.data.portefeuilles)
    return ok({ ...a, enveloppes: arrondi(a.enveloppes), passe: r(a.passe), base: arrondi(a.base), disponible: arrondi(a.disponible) })
  }

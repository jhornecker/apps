import {
  apercuResteAFaire, chiffresBudget, montantRetenu, periodesAOuvrir, type ApercuResteAFaire, type EnteteBudget, type PeriodeCampagne,
  apercuOuverture, aRevoir, atterrissageExercice, bilanDeCampagne, CampagneId, campagnesDePeriodeEnCours, CodeParametre, err, etApres, ExerciceId, idCampagne, lireCampagneId,
  NatureCampagne, ok, periodeDepuis, syntheseDeCampagne, trimestresPeriode,
  type ApercuOuvertureCampagne, type AtterrissageExercice, type BilanCampagne, type ClotureCampagne, type EtApres, type EtatCampagne, type IniId, type Result, type SyntheseDeCampagne,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { lireExerciceIndex } from './budget-initiative.ts'
import { arrondi, chargerCampagne, r, type DepsCampagne } from './campagne.ts'
import { arrondirApercuResteAFaire, contexteResteAFaire, proprietaireResteAFaire } from './reste-a-faire.ts'
import { chargerPeriode, sortieAtterrissage, sortieChiffresBudget, sortieSynthese } from './synthese-campagnes.ts'

// Aperçus de la clôture (UX-E04-F15, page Clôturer F19) et de l'ouverture d'une campagne (F16, dialogue). Le même calcul que les commandes, sans rien écrire.

export type ApercuCloture = {
  readonly synthese: SyntheseDeCampagne
  /** Le bilan figé (campagne clôturée qui en porte un) ou celui qui serait figé maintenant. */
  readonly bilan: BilanCampagne
  readonly fige: boolean
  readonly cloture: ClotureCampagne | null
  /**
   * RG-RAF-09 : engagées dont le reste à faire est à revoir à l'arrêt de la campagne (dernier trimestre). F19 (RG-VCL-05) : l'aperçu de leur revue (nul si le
   * domaine la refuse), la part du passé dans le coût total (nulle sans coût), l'empreinte et le droit de la revue (F20 V20-1).
   */
  readonly aRevoir: readonly LigneResteAFaire[]
  /** RG-CLO-06 : la campagne suivante de même durée ; nulle sans suivante et pour l'annuelle. */
  readonly etApres: EtApres | null
  /** Annuelle seulement (RG-CLO-07, 08) : campagnes de période en cours (qui bloquent) et projection tracée de chaque campagne de période clôturée. */
  readonly annuelle: {
    readonly enCours: readonly CampagneId[]
    readonly periodes: readonly { readonly campagne: CampagneId; readonly portefeuilles: readonly string[]; readonly etat: EtatCampagne; readonly projection: number | null; readonly atterrissage: number | null }[]
    /** F19 RG-VCL-07 : « définitif » quand aucune campagne de période n'est en cours ; sinon « provisoire ». */
    readonly definitif: boolean
    /** Périodes jamais ouvertes : elles ne bloquent pas la clôture (F15 Q4). */
    readonly jamaisOuvertes: readonly PeriodeCampagne[]
    readonly bilan: BilanExercice
  } | null
  readonly atterrissage: AtterrissageExercice
  /** F19 : empreinte de l'exercice (commande de clôture) et droits annoncés (le use case revalide). */
  readonly empreinte: string
  readonly droits: { readonly cloturer: boolean; readonly creerSeance: boolean }
}

export type LigneResteAFaire = {
  readonly initiative: IniId
  readonly titre: string
  readonly empreinte: string
  readonly modifiable: boolean
  readonly partPasse: number | null
  readonly apercu: ApercuResteAFaire | null
}

/** F19 RG-VCL-07 : bilan de l'exercice par portefeuille (enveloppe, retenu des retenues, atterrissage, écart), réserve et total ; euros arrondis. */
export type BilanExercice = {
  readonly portefeuilles: readonly { readonly portefeuille: string; readonly enveloppe: number | null; readonly retenu: number; readonly atterrissage: number; readonly ecart: number | null }[]
  readonly reserve: { readonly enveloppe: number; readonly atterrissage: number | null; readonly ecart: number | null } | null
  readonly total: { readonly disponible: number | null; readonly retenu: number; readonly atterrissage: number | null; readonly ecart: number | null }
  /** La ligne de pilotage de chaque portefeuille et de l'exercice, lue dans la synthèse budgétaire unique (même modèle que l'en-tête de la Roadmap). */
  readonly entetes: readonly { readonly portefeuille: string; readonly entete: EnteteBudget }[]
  readonly entete: EnteteBudget
}

const EntreeCampagne = z.strictObject({ campagne: CampagneId })

const sortieEtApres = (a: EtApres | null): EtApres | null =>
  a === null ? null : { ...a, enveloppes: arrondi(a.enveloppes), passe: r(a.passe), base: arrondi(a.base), dejaPris: r(a.dejaPris), marge: arrondi(a.marge), atterrissage: arrondi(a.atterrissage), depassement: arrondi(a.depassement) }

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
    // L'empreinte porte sur l'objet stocké (celui que relit la commande), pas sur l'exercice enrichi des TJM : sinon la clôture est toujours refusée en conflit.
    const exerciceStocke = await lireExerciceIndex(deps, exercice)
    if (!exerciceStocke.ok) return exerciceStocke
    const utilisateur = acces.valeur
    const permis = (action: keyof typeof PERMISSIONS): boolean => utilisateur.roles.some((role) => PERMISSIONS[action].includes(role))
    const { cadre, lignes } = chargerPeriode(charge.valeur)
    const s = syntheseDeCampagne(cadre, lignes, periode)
    const c = cadre.exercice.campagnes.find((x) => x.periode === periode)
    if (s === undefined || c === undefined) return err({ code: 'objet_introuvable', id: lu.data.campagne })
    const atterrissage = atterrissageExercice(cadre, lignes)
    const cloture = c.etat === 'cloturee' ? c.cloture : null
    const arrete = trimestresPeriode(cadre.exercice, periode).at(-1)
    const lignesRevoir = charge.valeur.lignes.flatMap((l) => {
      const i = charge.valeur.initiatives.get(l.initiative)
      return i === undefined ? [] : [{ initiative: i.id, titre: i.titre, campagneRetenue: i.campagneRetenue, demarrage: i.demarrage, resteAFaire: i.resteAFaire, montants: l.montants, source: i }]
    })
    const ouvert = charge.valeur.exercice.statut !== 'clos'
    // F19 RG-VCL-05 : l'aperçu de la revue de chaque engagée, à l'arrêt de la campagne (même contexte que la commande `reviserResteAFaire`).
    const ligneRaf = (l: (typeof lignesRevoir)[number]): LigneResteAFaire => {
      const i = l.source
      const ctx = contexteResteAFaire(charge.valeur.exercice, i, periode === 'annuelle' ? undefined : lu.data.campagne)
      const apercu = ctx.ok ? arrondirApercuResteAFaire(apercuResteAFaire(i, ctx.valeur.ctx, ctx.valeur.arrete)) : null
      const proprietaire = proprietaireResteAFaire(i, utilisateur)
      return {
        initiative: l.initiative, titre: l.titre, empreinte: empreinteObjet(i), modifiable: ctx.ok && ouvert && permis('reviserResteAFaire') && proprietaire,
        partPasse: apercu === null || apercu.coutTotal === 0 ? null : apercu.passe / apercu.coutTotal, apercu,
      }
    }
    const enCours = campagnesDePeriodeEnCours(cadre.exercice)
    const chiffres = sortieChiffresBudget(chiffresBudget(cadre, lignes))
    const retenuParPortefeuille = (p: string | null): number => r(montantRetenu(cadre, lignes, p))
    return ok({
      synthese: sortieSynthese(s),
      bilan: cloture?.bilan ?? bilanDeCampagne(s, atterrissage),
      fige: cloture !== null,
      cloture,
      aRevoir: arrete === undefined ? [] : aRevoir(lignesRevoir, cadre.exercice.id, arrete).map(ligneRaf),
      etApres: sortieEtApres(etApres(cadre, lignes, periode, atterrissage.total)),
      annuelle: periode !== 'annuelle' ? null : {
        enCours, definitif: enCours.length === 0, jamaisOuvertes: periodesAOuvrir(cadre.exercice).map((x) => x.periode).filter((x) => x !== 'annuelle'),
        bilan: {
          // Audit L11 (M1) : la part « sans portefeuille » est déjà dans la réserve comptée (`reserveComptee`), comme dans la maquette : pas de ligne à part.
          portefeuilles: atterrissage.portefeuilles.flatMap((x) => (x.portefeuille === null ? [] : [{
            portefeuille: x.portefeuille, enveloppe: arrondi(x.enveloppe), retenu: retenuParPortefeuille(x.portefeuille), atterrissage: r(x.total), ecart: arrondi(x.ecart),
          }])),
          reserve: atterrissage.reserve === null ? null : {
            enveloppe: r(atterrissage.reserve), atterrissage: arrondi(atterrissage.reserveComptee),
            ecart: atterrissage.reserveComptee === null ? null : r(atterrissage.reserveComptee - atterrissage.reserve),
          },
          total: { disponible: arrondi(atterrissage.disponible), retenu: r(montantRetenu(cadre, lignes)), atterrissage: arrondi(atterrissage.total), ecart: arrondi(atterrissage.ecart) },
          entetes: chiffres.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, entete: p.entete })),
          entete: chiffres.entete,
        },
        periodes: cadre.exercice.campagnes.filter((x) => x.periode !== 'annuelle').map((x) => ({
          campagne: idCampagne(cadre.exercice.id, x.periode), portefeuilles: [...x.portefeuilles], etat: x.etat, projection: x.cloture?.bilan.projection ?? null, atterrissage: x.cloture?.bilan.atterrissage ?? null,
        })),
      },
      atterrissage: sortieAtterrissage(atterrissage),
      empreinte: empreinteObjet(exerciceStocke.valeur),
      droits: {
        cloturer: ouvert && c.etat === 'en_cours' && permis(periode === 'annuelle' ? 'cloturerExercice' : 'cloturerCampagne') && (periode !== 'annuelle' || enCours.length === 0),
        creerSeance: permis('planifierRevue'),
      },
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

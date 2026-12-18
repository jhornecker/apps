import { ajustementAffiche, atterrissageExercice, CampagneId, controlerRetenue, estProjetee, estRetenueSurExercice, lireCampagneId, alertesDeLigne, dependancesCampagneNonTenues, DUREES_PROPOSEES, demarragesProposes, err, estDatee, ExerciceId, IniId, niveauValeur, ok, type AlerteLigne, type NiveauValeur, type Priorite, type Result, type StatutBudget, type StatutLot, type Trimestre } from '@cadre/domaine'
import { z } from 'zod'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { lectureMontants, type LectureMontantsInitiative } from './budget-initiative.ts'
import { arrondi, chargerCampagne, type DepsCampagne } from './campagne.ts'
import { chargerPeriode } from './synthese-campagnes.ts'
import { gestesDeLigne } from './grille-arbitrage.ts'
import { choixRetentionDe, ciblesPeriode, type ChoixRetention } from './grille-campagne.ts'
import { proprietaireResteAFaire } from './reste-a-faire.ts'

// Fiche d'arbitrage d'une initiative (UX-E04-F07) : une seule lecture pour le panneau commun (Arbitrer, Détail, Ajuster). Elle embarque la lecture des montants
// de F02 telle quelle (V7-2) et ajoute ce qui est propre à l'arbitrage. Aucun second calcul : les alertes et les droits sont ceux de la grille.

const Entree = z.strictObject({ id: IniId, exercice: ExerciceId, campagne: CampagneId.optional() })
export type EntreeLireFicheArbitrage = z.input<typeof Entree>

export type FicheArbitrage = {
  readonly initiative: IniId
  readonly titre: string
  readonly portefeuille: string | null
  readonly exercice: ExerciceId
  readonly budget: LectureMontantsInitiative
  /** UX-E08-F04 (RG-CXV-14) : valeur sur 5 et ses quatre notes, pour la ligne « Valeur » de l'onglet Détail. */
  readonly valeur: NiveauValeur
  readonly arbitrage: {
    readonly reliquat: boolean
    readonly retenue: boolean
    readonly priorite: Priorite
    readonly statutBudget: StatutBudget
    readonly demarrage: Trimestre | null
    readonly souhaite: Trimestre | null
    readonly dureeReference: number
    readonly dureeEffective: number
    readonly etalee: boolean
    readonly buildExercice: number
    readonly buildNominalExercice: number
    readonly plafondBuildExercice: number
    readonly report: number
    /** Coût total ajusté (alloué ≠ demandé au-delà de l'arrondi, `ajustementAffiche`) : la carte d'ajustement de la fiche complète reste visible en lecture. */
    readonly ajuste: boolean
    readonly annotation: string | null
    readonly alertes: readonly AlerteLigne[]
    readonly dependancesNonTenues: readonly IniId[]
  }
  /**
   * F20 : situation de l'initiative dans les campagnes et droits des deux cases de l'onglet Arbitrer. `retenir` : retenir dans la campagne de la page (depuis
   * l'annuelle, le serveur choisit la campagne de période, V12-5) ou retirer ; `projeter` : projeter ou ne plus projeter (faux tant qu'elle est retenue, RG-RET-03).
   */
  readonly campagne: {
    readonly retenueDans: CampagneId | null
    readonly projetee: boolean
    readonly droits: { readonly retenir: boolean; readonly projeter: boolean }
    /** Pourquoi une case est grisée (`null` quand elle est permise) : le serveur dit, l'écran affiche. */
    readonly raisons: { readonly retenir: RaisonCase | null; readonly projeter: RaisonCase | null }
    /** Les statuts du menu de la fiche : les mêmes que la pastille de la grille (annuelle comme période). */
    readonly choixRetention: readonly ChoixRetention[]
    readonly atterrissage: { readonly total: number | null; readonly ecart: number | null }
  }
  readonly lots: readonly { readonly id: string; readonly titre: string; readonly statut: StatutLot; readonly dureeTrimestres: number | null }[]
  readonly options: { readonly demarrages: readonly Trimestre[]; readonly durees: readonly number[] }
  readonly droits: {
    readonly priorite: boolean
    readonly planification: boolean
    readonly statut: boolean
    readonly etalement: boolean
    readonly ajustement: boolean
    readonly annotation: boolean
    readonly chiffrage: boolean
    /** F20 : revue du reste à faire (F14) : tout rôle sauf lecteur, le porteur sur les siennes ; le serveur revalide (éligibilité, arrêt). */
    readonly resteAFaire: boolean
  }
}

type UtilisateurFiche = Parameters<typeof gestesDeLigne>[2]

const permisPour = (utilisateur: UtilisateurFiche, action: keyof typeof PERMISSIONS): boolean => utilisateur.roles.some((role) => PERMISSIONS[action].includes(role))

/** Période visée par la campagne demandée, `null` si elle n'est pas demandée ou concerne un autre exercice. */
const periodeCiblee = (campagne: CampagneId | undefined, exercice: ExerciceId): ReturnType<typeof lireCampagneId>['periode'] | null => {
  if (campagne === undefined) return null
  const lue = lireCampagneId(campagne)
  return lue.exercice !== exercice ? null : lue.periode
}

const peutAnnoter = (i: Parameters<typeof roleSurObjet>[0], utilisateur: UtilisateurFiche): boolean =>
  roleSurObjet(i, utilisateur) || utilisateur.roles.some((r) => r === 'decideur')

export type RaisonCase = 'exercice_clos' | 'initiative_close' | 'retenue_dans_campagne' | 'reliquat_engage' | 'campagne_inconnue' | 'regle_retenue' | 'droit_manquant'

const campagneDeFiche = (c: {
  retenueDans: FicheArbitrage['campagne']['retenueDans']
  projetee: boolean
  possible: boolean
  reliquat: boolean
  peutRetenir: boolean
  ouvert: boolean
  cibleConnue: boolean
  choixRetention: readonly ChoixRetention[]
  atterrissage: { total: number | null; ecart: number | null }
  permis: (action: keyof typeof PERMISSIONS) => boolean
}): FicheArbitrage['campagne'] => {
  const retenir = c.possible && (c.retenueDans !== null ? c.permis('retirerDeCampagne') : c.peutRetenir)
  const projeter = c.possible && c.retenueDans === null && !c.reliquat && c.permis(c.projetee ? 'definirStatutBudget' : 'retenirInitiative')
  const ferme: RaisonCase | null = !c.ouvert ? 'exercice_clos' : !c.possible ? 'initiative_close' : null
  const raisonRetenir = (): RaisonCase | null => {
    if (retenir) return null
    if (ferme !== null) return ferme
    if (c.retenueDans !== null) return 'droit_manquant'
    if (!c.cibleConnue) return 'campagne_inconnue'
    return c.permis('retenirDansCampagne') ? 'regle_retenue' : 'droit_manquant'
  }
  const raisonProjeter = (): RaisonCase | null => {
    if (projeter) return null
    if (ferme !== null) return ferme
    if (c.retenueDans !== null) return 'retenue_dans_campagne'
    if (c.reliquat) return 'reliquat_engage'
    return 'droit_manquant'
  }
  return {
    retenueDans: c.retenueDans, projetee: c.projetee,
    droits: { retenir, projeter },
    raisons: { retenir: raisonRetenir(), projeter: raisonProjeter() },
    choixRetention: c.choixRetention,
    atterrissage: { total: arrondi(c.atterrissage.total), ecart: arrondi(c.atterrissage.ecart) },
  }
}

/**
 * La fiche d'une initiative sur un exercice : montants (F02), situation d'arbitrage, alertes de la grille (RG-FIC-02), lots, options et droits (RG-FIC-01).
 * Tout rôle reconnu peut lire ; les droits disent ce qu'il pourra écrire (l'exercice clos les ferme tous).
 */
export const lireFicheArbitrage =
  (deps: DepsCampagne) =>
  async (entree: EntreeLireFicheArbitrage): Promise<Result<FicheArbitrage, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireFicheArbitrage', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const charge = await chargerCampagne(deps, lu.data.exercice)
    if (!charge.ok) return charge
    const { exercice, lignes, initiatives, campagne } = charge.valeur
    const i = initiatives.get(lu.data.id)
    const ligne = lignes.find((l) => l.initiative === lu.data.id)
    if (i === undefined || ligne === undefined) return err({ code: 'objet_introuvable', id: lu.data.id })
    const utilisateur = acces.valeur
    const m = ligne.montants
    const ouvert = exercice.statut !== 'clos'
    const nonTenues = dependancesCampagneNonTenues(ligne, charge.valeur.cibles)
    const budget = lectureMontants(deps, i, exercice, utilisateur)
    const gestes = gestesDeLigne(m, i, utilisateur, ouvert)
    const permis = (action: keyof typeof PERMISSIONS): boolean => permisPour(utilisateur, action)
    const final = i.statut === 'cloturee' || i.statut === 'abandonnee'
    const possible = ouvert && !final
    const retenueDans = estRetenueSurExercice(i, exercice.id) ? i.campagneRetenue : null
    const cible = periodeCiblee(lu.data.campagne, exercice.id)
    const peutRetenir = cible !== null && controlerRetenue(exercice, cible, i, m).ok && permis('retenirDansCampagne')
    const projetee = estProjetee(m) && retenueDans === null
    const choixRetention = choixRetentionDe(
      retenueDans !== null ? { nature: 'retenue', coche: true, campagne: retenueDans } : { nature: 'case', coche: projetee, campagne: null }, i.portefeuille, ciblesPeriode(exercice),
    )
    const periodes = chargerPeriode(charge.valeur)
    const atterrissage = atterrissageExercice(periodes.cadre, periodes.lignes)
    const proprietaire = proprietaireResteAFaire(i, utilisateur)
    return ok({
      initiative: i.id,
      titre: i.titre,
      portefeuille: i.portefeuille,
      exercice: exercice.id,
      budget,
      valeur: niveauValeur(i.wsjf),
      arbitrage: {
        reliquat: m.reliquatEngage, retenue: m.statutBudget !== 'non_retenue', priorite: ligne.priorite, statutBudget: m.statutBudget ?? 'entrant_roadmap',
        demarrage: i.demarrage, souhaite: estDatee(m) ? null : m.debutEffectif, dureeReference: m.dureeReference, dureeEffective: m.dureeEffective, etalee: m.etalee,
        buildExercice: budget.montants.buildExercice, buildNominalExercice: budget.montants.buildNominalExercice, plafondBuildExercice: budget.montants.plafondBuildExercice, report: budget.montants.report,
        ajuste: ajustementAffiche(m) !== null, annotation: i.annotationArbitrage, alertes: alertesDeLigne(ligne, nonTenues), dependancesNonTenues: nonTenues,
      },
      campagne: campagneDeFiche({ retenueDans, projetee, possible, reliquat: m.reliquatEngage, peutRetenir, ouvert, cibleConnue: cible !== null, choixRetention, atterrissage, permis }),
      lots: i.lots.map((l) => ({ id: l.id, titre: l.titre, statut: l.statut, dureeTrimestres: l.dureeTrimestres })),
      options: { demarrages: demarragesProposes(campagne.trimestres), durees: [...DUREES_PROPOSEES] },
      droits: {
        priorite: gestes.priorite, planification: gestes.planification, statut: gestes.statut, etalement: gestes.etalement, ajustement: gestes.ajustement,
        annotation: ouvert && !final && permis('definirAnnotationArbitrage') && peutAnnoter(i, utilisateur),
        chiffrage: ouvert && budget.complements.droits.chiffrer,
        resteAFaire: possible && permis('reviserResteAFaire') && proprietaire,
      },
    })
  }

import {
  alertesDeLigne, CampagneId, controlerRetenue, CriteresGrilleCampagne, campagneDe, dependancesCampagneNonTenues, demarragesProposes, err, estDatee, estProjetee, estRetenueSurExercice, grilleCampagne, lireCampagneId,
  naturePeriode, ok, chiffreesHorsCampagne, type HorsCampagne, ordreCampagnes, periodesAOuvrir, sansBudget, trimestresPeriode, atterrissageExercice, atterrissagePortefeuille, ventilationBlocAnnuelle, ventilationPeriode, type VentilationPeriode, type AlerteLigne, type EntreeGrilleCampagne, type EtatCampagne, type ExerciceId, type GroupeGrilleCampagne, type IniId,
  type LigneGrilleCalculee, type LignePeriode, type CadrePeriode, type LigneRetenue, type NatureCampagne, type PeriodeCampagne, type Priorite, type Result, type StatutBudget, type Trimestre,
} from '@cadre/domaine'
import { z } from 'zod'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'
import { arrondi, chargerCampagne, r, type CampagneChargee, type DepsCampagne } from './campagne.ts'
import { gestesDeLigne } from './grille-arbitrage.ts'
import { chargerPeriode, ventilationDeLAnnuelle } from './synthese-campagnes.ts'

// Grille d'une campagne (UX-E04-F17, LLD `docs/lld/UX-E04-F17.md`) : l'étape « 1 · Arbitrer ». Groupes, poids de période, cumul, ligne de base, tri et droits
// sont calculés ici (domaine `grilleCampagne`) ; le front range et met en forme.

const Entree = z.strictObject({ campagne: CampagneId, ...CriteresGrilleCampagne.shape })
export type EntreeLireGrilleCampagne = z.input<typeof Entree>

/** Case de la première colonne : une case (retenir, ou projeter dans l'annuelle), une engagée d'une campagne précédente, une retenue vue de l'annuelle. */
export type ChoixLigne = { readonly nature: 'case' | 'engagee' | 'retenue'; readonly coche: boolean; readonly campagne: CampagneId | null }

export type LigneGrilleCampagne = {
  readonly initiative: IniId
  readonly titre: string
  readonly portefeuille: string | null
  readonly empreinte: string
  readonly priorite: Priorite
  readonly statutBudget: StatutBudget
  readonly reliquat: boolean
  readonly datee: boolean
  readonly demarrage: Trimestre | null
  readonly souhaite: Trimestre | null
  readonly buildExercice: number
  readonly buildNominal: number
  readonly plafondBuild: number
  readonly etalee: boolean
  readonly partPeriode: number | null
  readonly cumul: number | null
  readonly auDela: boolean
  /** Retenue (période) ou retenue ou projetée (annuelle) : sinon la ligne est « écartée ». */
  readonly dedans: boolean
  readonly choix: ChoixLigne
  readonly alertes: readonly AlerteLigne[]
  readonly dependancesNonTenues: readonly IniId[]
  readonly annotation: string | null
  readonly modifiable: { readonly choix: boolean; readonly retention: boolean; readonly priorite: boolean; readonly planification: boolean; readonly etalement: boolean }
  /**
   * Les statuts que propose la pastille (la même sur l'annuelle et sur une campagne de période), dans l'ordre d'affichage (TECH-E02-F08). Le front les affiche tels quels ; un choix
   * `indisponible` est montré grisé avec sa raison. Le droit d'écrire reste `modifiable.retention`, et la commande revérifie tout.
   */
  readonly choixRetention: readonly ChoixRetention[]
}

export type ChoixRetention = {
  readonly statut: 'non_retenue' | 'retenue' | 'planifiee'
  readonly campagne: CampagneId | null
  readonly courant: boolean
  readonly indisponible: 'campagne_a_ouvrir' | 'hors_portefeuille' | null
}
/** Campagne de période proposée comme cible depuis l'annuelle : ouverte (en cours) ou prévue (à ouvrir) ; une clôturée n'est plus proposée. */
export type CiblePeriode = { readonly campagne: CampagneId; readonly ouverte: boolean; readonly portefeuilles: readonly string[] }

export type BlocGrilleCampagne = {
  readonly portefeuille: string | null
  readonly base: number | null
  readonly retenu: number
  readonly ecart: number | null
  /** Atterrissage annuel du portefeuille (arrondi au millier) et signal orange : l'écart au retenu est dans la base mais l'atterrissage la dépasse. Nul sans portefeuille ou sans enveloppe. */
  readonly atterrissage: { readonly total: number; readonly ecart: number; readonly auDessus: boolean } | null
  /** Base, retenu et écart du portefeuille par nature (CAPEX / OPEX, arrondis au millier) ; nul pour un bloc sans portefeuille ou sans base. */
  readonly ventilation: VentilationPeriode | null
  readonly groupes: readonly { readonly groupe: GroupeGrilleCampagne; readonly lignes: readonly LigneGrilleCampagne[] }[]
  readonly ligneBase: { readonly avant: IniId | null; readonly reste: number | null } | null
}

export type GrilleCampagne = {
  readonly campagne: CampagneId
  readonly exercice: ExerciceId
  readonly periode: PeriodeCampagne
  readonly nature: NatureCampagne
  readonly etat: EtatCampagne
  readonly trimestres: readonly Trimestre[]
  readonly criteres: CriteresGrilleCampagne
  readonly blocs: readonly BlocGrilleCampagne[]
  /** RV5 : initiatives vivantes sans montant, sur les portefeuilles de la campagne (toutes pour l'annuelle). */
  readonly sansBudget: readonly { readonly id: IniId; readonly titre: string }[]
  /** C1 : initiatives chiffrées mais hors campagne (pas encore instruites), avec la raison : elles n'apparaissent dans aucun groupe de la grille. */
  readonly horsCampagne: readonly HorsCampagne[]
  /** Ligne finale « Disponible de l'exercice · atterrissage projeté » (RG-VAR-06). */
  readonly atterrissage: { readonly disponible: number | null; readonly total: number | null; readonly ecart: number | null }
  readonly options: { readonly demarrages: readonly Trimestre[] }
}

/** Signal orange du bloc : lu sur l'atterrissage du portefeuille (jamais recalculé côté écran) ; seulement pour un portefeuille avec enveloppe. */
const atterrissageDuBloc = (cadre: CadrePeriode, lignes: readonly LignePeriode[], portefeuille: string | null, ecartBloc: number | null): BlocGrilleCampagne['atterrissage'] => {
  if (portefeuille === null) return null
  const a = atterrissagePortefeuille(cadre, lignes, portefeuille)
  if (a.ecart === null) return null
  const ecart = r(a.ecart), total = r(a.total)
  return { total, ecart, auDessus: (ecartBloc ?? 0) <= 0 && ecart > 0 }
}

const FINALS: readonly string[] = ['cloturee', 'abandonnee']
const COMPTES: readonly GroupeGrilleCampagne[] = ['engagees_avant', 'retenues', 'retenues_ou_projetees']
const permis = (u: Utilisateur, action: Action): boolean => u.roles.some((role) => PERMISSIONS[action].includes(role))

type ChoixEtDroit = { readonly choix: ChoixLigne; readonly droit: boolean; readonly retention: boolean }

const choixAnnuelle = (
  exercice: ExerciceId, groupe: GroupeGrilleCampagne, l: LigneRetenue, reliquat: boolean, u: Utilisateur, possible: boolean, retenable: boolean,
): ChoixEtDroit => {
  const retenueExercice = estRetenueSurExercice(l, exercice)
  // Pastille « retenue / non retenue » de l'annuelle : mêmes commandes et mêmes droits que la case de la période (la campagne de période est choisie par le serveur, Q6).
  const retention = retenueExercice ? possible && permis(u, 'retirerDeCampagne') : retenable && permis(u, 'retenirDansCampagne')
  if (retenueExercice) return { choix: { nature: 'retenue', coche: true, campagne: l.campagneRetenue }, droit: false, retention }
  const projetee = groupe === 'retenues_ou_projetees'
  return { choix: { nature: 'case', coche: projetee, campagne: null }, droit: possible && !reliquat && permis(u, projetee ? 'definirStatutBudget' : 'retenirInitiative'), retention }
}

/**
 * Choix et droit de la case : retenir / retirer (période), projeter / ne plus projeter (annuelle) ; une engagée ou une retenue vue de l'annuelle n'a pas de case.
 * Retenir suit la règle de la commande (`controlerRetenue`, `retenable`), comme la fiche latérale.
 */
const choixDe = (
  exercice: ExerciceId, periode: PeriodeCampagne, groupe: GroupeGrilleCampagne, l: LigneRetenue, reliquat: boolean, u: Utilisateur, ouverte: boolean, retenable: boolean,
): { readonly choix: ChoixLigne; readonly droit: boolean; readonly retention: boolean } => {
  const possible = ouverte && !FINALS.includes(l.statut)
  if (periode === 'annuelle') return choixAnnuelle(exercice, groupe, l, reliquat, u, possible, retenable)
  // Période : la même pastille que l'annuelle (mêmes commandes, mêmes droits) ; la case reste la commande de la période (retenir / retirer).
  const planifiee = groupe === 'engagees_avant' || groupe === 'retenues'
  const retention = planifiee ? possible && permis(u, 'retirerDeCampagne') : retenable && permis(u, 'retenirDansCampagne')
  if (groupe === 'engagees_avant') return { choix: { nature: 'engagee', coche: true, campagne: l.campagneRetenue }, droit: false, retention }
  const coche = groupe === 'retenues'
  return { choix: { nature: 'case', coche, campagne: coche ? l.campagneRetenue : null }, droit: coche ? possible && permis(u, 'retirerDeCampagne') : retenable && permis(u, 'retenirDansCampagne'), retention }
}

export const ciblesPeriode = (exercice: Parameters<typeof ordreCampagnes>[0]): CiblePeriode[] => {
  const prevues = periodesAOuvrir(exercice)
  return ordreCampagnes(exercice).flatMap((id): CiblePeriode[] => {
    const { periode } = lireCampagneId(id)
    if (periode === 'annuelle') return []
    const c = campagneDe(exercice, periode)
    if (c !== undefined) return c.etat === 'cloturee' ? [] : [{ campagne: id, ouverte: true, portefeuilles: c.portefeuilles }]
    const a = prevues.find((x) => x.periode === periode)
    return a === undefined ? [] : [{ campagne: id, ouverte: false, portefeuilles: a.portefeuilles }]
  })
}

/**
 * Statuts proposés par la pastille de l'annuelle : planifiée (ou en reliquat) → seulement repasser en « non retenue » ; sinon non retenue, retenue (annuelle)
 * et chaque campagne de période ouverte ou prévue, grisée si elle est à ouvrir ou si le portefeuille de l'initiative n'en fait pas partie.
 */
export const choixRetentionDe = (choix: ChoixLigne, portefeuille: string | null, cibles: readonly CiblePeriode[]): ChoixRetention[] => {
  const nonRetenue = (courant: boolean): ChoixRetention => ({ statut: 'non_retenue', campagne: null, courant, indisponible: null })
  if (choix.nature === 'retenue' || choix.nature === 'engagee' || (choix.nature === 'case' && choix.campagne !== null)) return [{ statut: 'planifiee', campagne: choix.campagne, courant: true, indisponible: null }, nonRetenue(false)]
  return [
    nonRetenue(!choix.coche),
    { statut: 'retenue', campagne: null, courant: choix.coche, indisponible: null },
    ...cibles.map((c): ChoixRetention => ({
      statut: 'planifiee', campagne: c.campagne, courant: false,
      indisponible: !c.ouverte ? 'campagne_a_ouvrir' : portefeuille !== null && !c.portefeuilles.includes(portefeuille) ? 'hors_portefeuille' : null,
    })),
  ]
}

/**
 * Les entrées de la grille d'une campagne (UX-E04-F17), partagées avec la vue Coût × valeur (UX-E08-F04, CV-1) : une seule sélection des lignes, celle de
 * `grilleCampagne` du domaine. `retenues` : toutes les initiatives de l'exercice (sans budget comprises) ; `entrees` : celles qui ont une ligne de période.
 */
export const entreesGrilleCampagne = (charge: CampagneChargee): { readonly cadre: CadrePeriode; readonly lignesPeriode: readonly LignePeriode[]; readonly retenues: readonly LigneRetenue[]; readonly entrees: readonly EntreeGrilleCampagne[] } => {
  const { initiatives, lignes } = charge
  const { cadre, lignes: lignesPeriode } = chargerPeriode(charge)
  const parPeriode = new Map(lignesPeriode.map((l) => [l.initiative, l]))
  const retenues: LigneRetenue[] = lignes.flatMap((l) => {
    const i = initiatives.get(l.initiative)
    return i === undefined ? [] : [{ initiative: l.initiative, titre: l.titre, statut: l.statut, portefeuille: l.portefeuille, campagneRetenue: i.campagneRetenue, montants: l.montants }]
  })
  const entrees: EntreeGrilleCampagne[] = retenues.flatMap((l) => {
    const p = parPeriode.get(l.initiative)
    const i = initiatives.get(l.initiative)
    const lc = lignes.find((x) => x.initiative === l.initiative)
    return p === undefined || i === undefined || lc === undefined ? [] : [{ retenue: l, periode: p, priorite: lc.priorite, demarrage: i.demarrage }]
  })
  return { cadre, lignesPeriode, retenues, entrees }
}

/** La grille d'une campagne de l'exercice : `objet_introuvable` si la campagne n'existe pas. Tout rôle reconnu peut lire ; les droits disent ce qu'il pourra écrire. */
export const lireGrilleCampagne =
  (deps: DepsCampagne) =>
  async (entree: EntreeLireGrilleCampagne): Promise<Result<GrilleCampagne, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireGrilleCampagne', entree.campagne)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'campagne', 'valeur_invalide'))
    const { campagne: id, ...criteres } = lu.data
    const { exercice: idExercice, periode } = lireCampagneId(id)
    const charge = await chargerCampagne(deps, idExercice)
    if (!charge.ok) return charge
    const c = campagneDe(charge.valeur.exercice, periode)
    if (c === undefined) return err({ code: 'objet_introuvable', id })
    const { exercice, initiatives, lignes } = charge.valeur
    const { cadre, lignesPeriode, retenues, entrees } = entreesGrilleCampagne(charge.valeur)
    const blocs = grilleCampagne(cadre, lignesPeriode, periode, entrees, criteres) ?? []
    const u = acces.valeur
    const ouvert = exercice.statut !== 'clos'
    const ouverte = ouvert && c.etat === 'en_cours'
    const cibles = ciblesPeriode(exercice)
    const ligne = (groupe: GroupeGrilleCampagne, x: LigneGrilleCalculee): LigneGrilleCampagne[] => {
      const l = x.entree.retenue
      const i = initiatives.get(l.initiative)
      const lc = lignes.find((y) => y.initiative === l.initiative)
      if (i === undefined || lc === undefined) return []
      const m = lc.montants
      const nonTenues = dependancesCampagneNonTenues(lc, charge.valeur.cibles)
      const gestes = gestesDeLigne(m, i, u, ouvert)
      const { choix, droit, retention } = choixDe(exercice.id, periode, groupe, l, m.reliquatEngage, u, ouverte, ouvert && controlerRetenue(exercice, periode, i, m).ok)
      const datee = estDatee(m)
      return [{
        initiative: l.initiative, titre: l.titre, portefeuille: l.portefeuille, empreinte: empreinteObjet(i), priorite: lc.priorite, statutBudget: m.statutBudget ?? 'entrant_roadmap',
        reliquat: m.reliquatEngage, datee, demarrage: i.demarrage, souhaite: datee ? null : m.debutEffectif,
        buildExercice: r(m.buildExercice), buildNominal: r(m.buildNominalExercice), plafondBuild: r(m.plafondBuildExercice), etalee: m.etalee,
        partPeriode: arrondi(x.partPeriode), cumul: arrondi(x.cumul), auDela: x.auDela, dedans: COMPTES.includes(groupe), choix,
        alertes: alertesDeLigne(lc, nonTenues), dependancesNonTenues: nonTenues, annotation: i.annotationArbitrage,
        modifiable: { choix: droit, retention, priorite: gestes.priorite, planification: gestes.planification, etalement: gestes.etalement },
        // Même pastille partout. En période, « retenue » (annuelle) = projetée : `coche` n'y dit que « planifiée dans la campagne », la projection se lit sur les montants.
        choixRetention: choixRetentionDe(periode === 'annuelle' || choix.coche ? choix : { ...choix, coche: estProjetee(m) }, l.portefeuille, cibles),
      }]
    }
    const a = atterrissageExercice(cadre, lignesPeriode)
    // Le « reste » de la ligne de base de l'annuelle est celui du bandeau (une même information, un seul calcul) : différence des valeurs arrondies au millier.
    const resteBandeau = periode === 'annuelle' ? ventilationDeLAnnuelle(charge.valeur, cadre, lignesPeriode).reste : null
    const resteAnnuel = resteBandeau === null || resteBandeau.total === null ? null : resteBandeau.etat === 'depasse' ? -resteBandeau.total : resteBandeau.total
    return ok({
      campagne: id, exercice: exercice.id, periode, nature: naturePeriode(periode), etat: c.etat, trimestres: trimestresPeriode(exercice, periode), criteres,
      blocs: blocs.map((b) => ({
        portefeuille: b.portefeuille, base: arrondi(b.base), retenu: r(b.retenu), ecart: arrondi(b.ecart),
        atterrissage: atterrissageDuBloc(cadre, lignesPeriode, b.portefeuille, b.ecart),
        ventilation: b.portefeuille === null ? null
          : periode === 'annuelle' ? ventilationBlocAnnuelle(cadre, lignesPeriode, b.portefeuille, exercice.ventilation)
            : ventilationPeriode(cadre, lignesPeriode, periode, exercice.ventilation, b.portefeuille),
        groupes: b.groupes.map((g) => ({ groupe: g.groupe, lignes: g.lignes.flatMap((x) => ligne(g.groupe, x)) })),
        ligneBase: b.ligneBase === null ? null : { avant: b.ligneBase.avant, reste: b.portefeuille === null && resteAnnuel !== null && b.ligneBase.reste !== null ? resteAnnuel : arrondi(b.ligneBase.reste) },
      })),
      sansBudget: sansBudget(retenues, periode === 'annuelle' ? null : c.portefeuilles),
      horsCampagne: chiffreesHorsCampagne(retenues, periode === 'annuelle' ? null : c.portefeuilles),
      atterrissage: { disponible: arrondi(a.disponible), total: arrondi(a.total), ecart: arrondi(a.ecart) },
      options: { demarrages: demarragesProposes(charge.valeur.campagne.trimestres) },
    })
  }

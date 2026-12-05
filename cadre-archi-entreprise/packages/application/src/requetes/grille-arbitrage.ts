import {
  alertesDeLigne, alertesGrille, arrondi2, blocs, CriteresGrille, DUREES_PROPOSEES, demarragesProposes, dependancesCampagneNonTenues, err, estDatee, ExerciceId, ok, reductionAffichee,
  type BlocCalcule, type BlocGrille, type EntetePortefeuille, type GrilleArbitrage, type Initiative, type LigneCampagne, type LigneGrille, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { capaciteActive, exigerBudget } from '../extensions.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'
import { arrondi, chargerCampagne, r, sortieCapacite, type CampagneChargee, type DepsCampagne } from './campagne.ts'
import { modificationsDepuisDernierSnapshot, type DepsSnapshots } from './snapshots.ts'

// Grille d'arbitrage (UX-E04-F05) : lecture calculée par le domaine (ordre, tri, filtres, cumul, flottaison, alertes), jamais par le front.

const Entree = z.strictObject({ exercice: ExerciceId, ...CriteresGrille.shape })
export type EntreeLireGrilleArbitrage = z.input<typeof Entree>

const FINALS: readonly string[] = ['cloturee', 'abandonnee']
const permis = (utilisateur: Utilisateur, action: Action): boolean => utilisateur.roles.some((role) => PERMISSIONS[action].includes(role))
const tj2 = (n: number): number => arrondi2(n)

/** Gestes permis sur une ligne (F05 § 5, F06 § 5) : rôle, exercice ouvert, état de l'initiative. Partagé avec la fiche d'arbitrage (RG-FIC-01). */
export const gestesDeLigne = (
  m: Pick<LigneCampagne['montants'], 'reliquatEngage' | 'statutBudget' | 'plafondBuildExercice' | 'dansLaCampagne'>, priorite: string, rang: number | null,
  i: Initiative, utilisateur: Utilisateur, ouvert: boolean,
): LigneGrille['modifiable'] => {
  const reliquat = m.reliquatEngage
  const retenue = m.statutBudget !== 'non_retenue'
  const final = FINALS.includes(i.statut)
  // Une non retenue n'est pas arbitrable (`arbitrerInitiatives` la refuse) : seul `statut` (retour à retenue) reste ouvert ;
  // `prioriteSiRetenue` dit si le droit d'arbitrer s'appliquerait une fois retenue (V5-14).
  const arbitrerSiRetenue = ouvert && !reliquat && !final && permis(utilisateur, 'arbitrerInitiatives') && roleSurObjet(i, utilisateur)
  const arbitrer = arbitrerSiRetenue && retenue
  const p1Classee = priorite === 'p1' && rang !== null
  // Étaler et réduire : arbitrage de l'architecte et du décideur, reliquat compris (A6-7) ; étaler exige un trimestre nominal dans l'exercice (plafond non nul).
  const geste = (action: Action): boolean => ouvert && !final && retenue && m.dansLaCampagne && permis(utilisateur, action)
  return {
    priorite: arbitrer && !p1Classee, prioriteSiRetenue: arbitrerSiRetenue && !p1Classee, planification: arbitrer,
    statut: ouvert && !reliquat && !final && permis(utilisateur, 'definirStatutBudget'),
    etalement: geste('definirEtalement') && m.plafondBuildExercice > 0.5, reduction: geste('acterReduction'),
  }
}

const ligneGrille = (
  l: LigneCampagne, cumul: number | null, i: Initiative, charge: CampagneChargee, utilisateur: Utilisateur, ouvert: boolean, modifiees: ReadonlySet<string>,
): LigneGrille => {
  const m = l.montants
  const nonTenues = dependancesCampagneNonTenues(l, charge.cibles)
  const datee = estDatee(m)
  const reduction = reductionAffichee(m)
  return {
    initiative: l.initiative, titre: l.titre, portefeuille: l.portefeuille, empreinte: empreinteObjet(i), reliquat: m.reliquatEngage, retenue: m.statutBudget !== 'non_retenue',
    priorite: l.priorite, rang: l.rang, statutBudget: m.statutBudget ?? 'entrant_roadmap', datee,
    demarrage: i.demarrage, souhaite: datee ? null : m.debutEffectif, dureeReference: m.dureeReference, dureeEffective: m.dureeEffective, etalee: m.etalee,
    buildExercice: r(m.buildExercice), buildNominal: r(m.buildNominalExercice), plafondBuild: r(m.plafondBuildExercice), runExercice: r(m.runExercice), totalExercice: r(m.totalExercice), cumul: arrondi(cumul),
    coutTotalDemande: r(m.coutTotalDemande), coutTotalAlloue: r(m.coutTotalAlloue), reduction: reduction === null ? null : { montant: r(reduction.montant), pct: reduction.pct },
    partAnterieure: r(m.partAnterieure), report: r(m.report), dependancesNonTenues: nonTenues, alertes: alertesDeLigne(l, nonTenues), modifieeDepuisSnapshot: modifiees.has(l.initiative),
    annotation: i.annotationArbitrage !== null, modifiable: gestesDeLigne(m, l.priorite, l.rang, i, utilisateur, ouvert),
  }
}

const enteteSortie = (e: EntetePortefeuille | null, avecEtp: boolean): EntetePortefeuille | null =>
  e === null ? null : {
    ...e, enveloppe: arrondi(e.enveloppe), reference: arrondi(e.reference), total: r(e.total), ecart: arrondi(e.ecart), report: r(e.report), provisoire: r(e.provisoire),
    charge: { ...e.charge, interneEuros: r(e.charge.interneEuros), interneJh: tj2(e.charge.interneJh), externeEuros: r(e.charge.externeEuros), accompagnementEuros: r(e.charge.accompagnementEuros), accompagnementJh: tj2(e.charge.accompagnementJh), run: r(e.charge.run) },
    capacite: sortieCapacite(e.capacite, avecEtp),
  }

/**
 * La grille d'arbitrage d'un exercice : les blocs (un, ou un par portefeuille) avec leurs lignes ordonnées, filtrées et cumulées, la ligne de flottaison,
 * les alertes et les droits. L'ordre, le tri et les filtres sont des paramètres de la requête (V5-1) : le cumul en dépend. Tout rôle reconnu peut lire.
 */
export const lireGrilleArbitrage =
  (deps: DepsCampagne & DepsSnapshots) =>
  async (entree: EntreeLireGrilleArbitrage): Promise<Result<GrilleArbitrage, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireGrilleArbitrage', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'exercice', 'valeur_invalide'))
    const { exercice: id, ...criteres } = lu.data
    const charge = await chargerCampagne(deps, id)
    if (!charge.ok) return charge
    const { exercice, campagne, lignes, initiatives } = charge.valeur
    const codes = campagne.portefeuilles.flatMap((l) => (l.portefeuille === null ? [] : [l.portefeuille]))
    if (criteres.portefeuille !== null && !codes.includes(criteres.portefeuille)) return err(validation('portefeuille', 'portefeuille_inconnu'))
    const avecEtp = capaciteActive(deps)
    const utilisateur = acces.valeur
    const ouvert = exercice.statut !== 'clos'
    const modifiees = new Set((await modificationsDepuisDernierSnapshot(deps, exercice)).modifications.map((h) => h.objet))
    const calcules = blocs(lignes, criteres, campagne, exercice)
    const sortie = (b: BlocCalcule): BlocGrille => ({
      portefeuille: b.portefeuille,
      reference: { nature: b.reference.nature, montant: arrondi(b.reference.montant) },
      entete: enteteSortie(b.entete, avecEtp),
      lignes: b.lignes.flatMap(({ ligne, cumul }) => {
        const i = initiatives.get(ligne.initiative)
        return i === undefined ? [] : [ligneGrille(ligne, cumul, i, charge.valeur, utilisateur, ouvert, modifiees)]
      }),
      flottaison: b.flottaison === null ? null : { ...b.flottaison, cumul: r(b.flottaison.cumul) },
    })
    return ok({
      exercice: exercice.id,
      trimestres: [...campagne.trimestres],
      criteres,
      blocs: calcules.map(sortie),
      alertes: alertesGrille(lignes, charge.valeur.parametrage, charge.valeur.cibles),
      compteurs: { affichees: calcules.reduce((a, b) => a + b.lignes.length, 0), total: lignes.filter((l) => l.montants.dansLaCampagne).length },
      options: { portefeuilles: codes, demarrages: demarragesProposes(campagne.trimestres), durees: [...DUREES_PROPOSEES] },
      droits: { arbitrer: permis(utilisateur, 'arbitrerInitiatives'), statuer: permis(utilisateur, 'definirStatutBudget') },
    })
  }

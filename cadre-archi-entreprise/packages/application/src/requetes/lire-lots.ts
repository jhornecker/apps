import {
  alertesLot, choixEquipes, indexDe, trimestreDeDate, dureeDesLots, equipeEffective, lotsAvantDemarrage, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, resoudreEquipe, placementsDeInitiative, lotEstCouvert, lotsCouverts, precedentsDesLots, resteADecouper, consoliderInitiative, err, pireAlerte, ok, statutsLotAtteignables, suppressionLotPermise,
  pireNiveauDependances, type AlerteDependance, type AlerteLot, type Consolidation, type IniId, type LienLot, type TailleMacro, type Confiance, type LotIniId, type NiveauAlerte, type Periode, type Result, type StatutLot, type Trimestre,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import { autoriser } from '../securite/autoriser.ts'
import { versEquipeLue, type ChoixEquipeVue, type EquipeLue } from './equipes.ts'
import { capaciteActive } from '../extensions.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'
import { chargerDependances } from './dependances.ts'

export type LotVue = {
  readonly id: LotIniId
  readonly titre: string
  readonly statut: StatutLot
  readonly livrables: string | null
  /** Taille propre du lot en trimestres (`null` : celle de l'initiative). */
  readonly dureeTrimestres: number | null
  readonly liens: readonly LienLot[]
  /** Trimestre de démarrage saisi (UX-E12-F02) ; `null` : à la suite du lot précédent. */
  readonly demarrage: Trimestre | null
  /** Valeur stockée : le code d'une équipe déclarée, ou un ancien texte libre (`null` : aucune, le lot hérite de l'équipe de son initiative). */
  readonly equipe: string | null
  /** La valeur stockée lue : équipe déclarée ou « non reconnue » (ancien texte à rattacher). */
  readonly equipePropre: EquipeLue | null
  /** Équipe qui porte le lot : la sienne, sinon celle de l'initiative. */
  readonly equipeEffective: EquipeLue | null
  /** Taille, charge et confiance (extension Capacité) : retirées des réponses de l'API quand elle est inactive. */
  readonly taille: TailleMacro | null
  readonly chargeJh: number | null
  /** Budget du lot en euros (nul : non budgété) ; l'initiative en est le cumul quand tous ses lots actifs en ont un. */
  readonly budget: number | null
  readonly confiance: Confiance | null
  /** Statuts que le cycle de vie permet d'atteindre depuis l'état actuel (vide pour un lot final). */
  readonly statutsAtteignables: readonly StatutLot[]
  readonly supprimable: boolean
  readonly alertes: readonly AlerteLot[]
  /** RG-OLO-03 : lot précédent d'un lot « à la suite » (`null` : premier, il suit le démarrage de l'initiative, ou lot daté ou à dater). */
  readonly suiteDe: LotIniId | null
  /** Alertes de dépendances du lot (L4-E02) : code, niveau (criticité), cible déclarée. */
  readonly alertesDependances: readonly AlerteDependanceLot[]
  /** Période effective du lot (`placementsDeInitiative`) ; `null` : « à dater ». */
  readonly periode: Periode | null
}

export type AlerteDependanceLot = { readonly code: AlerteDependance; readonly niveau: NiveauAlerte; readonly cible: string }

export type LotsInitiative = {
  readonly initiative: IniId
  /** Étape de l'initiative (cycle MVP) : affichée à part de l'état d'exécution, qui est calculé. */
  readonly etape: string
  /** L'utilisateur peut ajouter, modifier, faire avancer et supprimer des lots (rôle et état de l'initiative). */
  readonly modifiable: boolean
  /** Date de démarrage de l'initiative (trimestre), `null` : « à dater ». Origine du déroulé des lots (UX-E12-F01). */
  readonly demarrage: string | null
  /** Durée de l'initiative (trimestres) ; avec des lots, jamais sous leur somme (`minimum`), le surplus est le `reste` à découper. */
  readonly dureeTrimestres: number | null
  readonly minimum: number
  readonly reste: number
  readonly lots: readonly LotVue[]
  readonly consolidation: Consolidation
  /** Équipe affectée à l'initiative (ses lots en héritent). */
  readonly equipeInitiative: EquipeLue | null
  /** Équipes actives proposées à la saisie : celles du portefeuille de l'initiative, puis les transverses, puis les autres. */
  readonly choixEquipes: readonly ChoixEquipeVue[]
  /** L'extension Capacité est active : un lot peut porter des jours estimés (`chargeJh`). */
  readonly estimationJours: boolean
}

const FINALS: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])

/**
 * Lots d'une initiative et leur consolidation (RG-LOT-04), lus dans l'index. Les périodes viennent des dates de l'initiative et de ses lots
 * (`placementsDeInitiative`, aucun scénario) ; l'alerte RG-LOT-03 s'appuie sur le cycle de validation (L4-E10 : porte B atteinte).
 */
export const lireLotsInitiative =
  (deps: DepsPortefeuilles) =>
  async (entree: { id: IniId }): Promise<Result<LotsInitiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireLotsInitiative', entree.id)
    if (!acces.ok) return acces
    const objet = await deps.index.lire(entree.id)
    if (objet?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const avantDemarrage = lotsAvantDemarrage(objet)
    const precedents = precedentsDesLots(objet)
    const couverts = lotsCouverts(objet)
    const placementsLots = placementsDeInitiative(objet)
    const trimestreCourant = trimestreDeDate(deps.horloge.aujourdhui())
    const enCoursFutur = (id: string): boolean => {
      const debut = placementsLots[id]?.debut
      return debut !== undefined && indexDe(debut) > indexDe(trimestreCourant)
    }
    const alertesParLot = new Map(objet.lots.map((l) => [l.id, alertesLot(l, { horsPerimetre: !lotEstCouvert(couverts, l.id), suspendue: objet.validation === 'suspendue', avantDemarrage: avantDemarrage.has(l.id), enCoursFutur: enCoursFutur(l.id) })]))
    // Dépendances de l'initiative : alertes par lot (ou lot implicite), dans la pire alerte (RG-LOT-04).
    const donnees = await chargerDependances(deps)
    const siennes = (donnees.ok ? donnees.valeur.resultat.dependances : []).filter((d) => d.sourceInitiative === objet.id)
    const alertesDependances = (cle: string): readonly AlerteDependanceLot[] =>
      siennes.flatMap((d) => (d.source === cle && d.alerte !== null ? [{ code: d.alerte.code, niveau: d.alerte.niveau, cible: d.cible }] : []))
    const cles = objet.lots.length === 0 ? [objet.id as string] : objet.lots.map((l) => l.id as string)
    const niveaux: Record<string, NiveauAlerte> = {}
    for (const cle of cles) {
      const pire = pireNiveauDependances(siennes.filter((d) => d.source === cle))
      const lot = alertesParLot.get(cle as LotIniId) ?? []
      if (pire === 'rouge' || (pire === null && lot.length > 0)) niveaux[cle] = pire ?? 'orange'
      else if (pire === 'orange') niveaux[cle] = 'orange'
    }
    const consolide = consoliderInitiative(objet, { alertes: niveaux, placements: placementsDeInitiative(objet) })
    const declarees = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage.equipes
    // Une dépendance déclarée sur l'initiative entière (qui a des lots) compte dans sa pire alerte.
    const agregee = objet.lots.length === 0 ? null : pireNiveauDependances(siennes.filter((d) => d.source === objet.id))
    const consolidation = { ...consolide, alerte: pireAlerte([consolide.alerte, agregee]) }
    const lots: LotVue[] = objet.lots.map((l, i) => ({
      id: l.id,
      titre: l.titre,
      statut: l.statut,
      livrables: l.livrables, dureeTrimestres: l.dureeTrimestres, demarrage: l.demarrage, equipe: l.equipe, equipePropre: versEquipeLue(resoudreEquipe(l.equipe, declarees)), equipeEffective: versEquipeLue(resoudreEquipe(equipeEffective(l, objet), declarees)), taille: l.taille, chargeJh: l.chargeJh, budget: l.budget ?? null, confiance: l.confiance,
      liens: l.liens,
      statutsAtteignables: statutsLotAtteignables(l.statut),
      supprimable: suppressionLotPermise(l),
      alertes: alertesParLot.get(l.id) ?? [],
      suiteDe: precedents[l.id] ?? null,
      alertesDependances: alertesDependances(l.id),
      periode: consolidation.lots[i]?.periode ?? null,
    }))
    return ok({
      initiative: objet.id,
      etape: objet.statut,
      modifiable: roleSurObjet(objet, acces.valeur) && !FINALS.has(objet.statut),
      demarrage: objet.demarrage,
      dureeTrimestres: objet.dureeTrimestres,
      minimum: dureeDesLots(objet.lots) ?? 1,
      reste: resteADecouper(objet.dureeTrimestres, objet.lots),
      lots,
      consolidation,
      equipeInitiative: versEquipeLue(resoudreEquipe(objet.equipe, declarees)),
      choixEquipes: choixEquipes(declarees, objet.portefeuille).map((c) => ({ code: c.equipe.code, libelle: c.equipe.libelle, portefeuille: c.equipe.portefeuille, groupe: c.groupe })),
      estimationJours: capaciteActive(deps),
    })
  }

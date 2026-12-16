import {
  alertesRevues, alertesValidation, ALERTES_VALIDATION, err, joursEntre, niveauValeur, NIVEAU_ALERTE_VALIDATION, ok, porteAtteinteRevues, SEUIL_ATTENDUS_JOURS, syntheseGouvernance,
  type AlerteValidation, type IniId, type MaturiteChiffrage, type NiveauAlerteValidation, type AlerteDependance, type SyntheseGouvernance, type Result, type ValidationInitiative,
} from '@cadre/domaine'
import { parametrageValidation } from '../commandes/validation.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import { autoriser } from '../securite/autoriser.ts'
import { revuesDe, type ProchaineAction, type RevueVue, type SituationRevues } from './revues-vue.ts'
import { nomsDes, type NomsAffiches } from './noms.ts'
import { chargerDependances } from './dependances.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

export type EtapeParcours = { readonly code: 'idee' | 'porte_a' | 'avant_projet' | 'porte_b' | 'construction' | 'livree'; readonly etat: 'fait' | 'courant' | 'a_venir' }

export type ValidationVue = {
  readonly initiative: IniId
  readonly validation: ValidationInitiative
  readonly modifiable: boolean
  readonly complexite: {
    readonly valeur: string | null
    readonly proposee: string | null
    readonly validePar: string | null
    readonly choix: readonly string[]
  }
  readonly parcours: readonly EtapeParcours[]
  readonly alertes: readonly AlerteValidationVue[]
  /** Météo de la gouvernance (prochaine échéance, avancement des attendus, alertes), calculée par le domaine à la date de l'horloge. */
  readonly gouvernance: SyntheseGouvernance
  /**
   * Détail de l'attendu `valeur_declaree` de la porte B (UX-E08-F02, RG-VPB-05) : valeur sur 5 (au dixième), notes comptées, valeur attendue décrite
   * (conseillée, sans effet sur le statut).
   */
  /** Noms (et directions) des personnes citées (validation de la complexité) ; un identifiant inconnu est absent. */
  readonly noms: NomsAffiches
  readonly valeurDeclaree: { readonly valeur: number | null; readonly comptees: number; readonly total: number; readonly decrite: boolean }
  /** Revues d'engagement (UX-E21, contrat § 5.1) : cartes de l'onglet Gouvernance, lots couverts, maturité du chiffrage, phrase de situation et prochaine action de la frise. */
  readonly revues: readonly RevueVue[]
  readonly lotsCouverts: { readonly tous: boolean; readonly lots: readonly { readonly id: string; readonly titre: string }[] }
  readonly maturite: MaturiteChiffrage
  readonly situation: SituationRevues
  readonly prochaineAction: ProchaineAction | null
  /** E19 : toutes les décisions qui portent sur l'initiative (ADR, arbitrages, portes), avec leur état et leur séance ; l'onglet les groupe par état. */
  readonly decisionsLiees: readonly DecisionLieeVue[]
}

export type DecisionLieeVue = { readonly id: string; readonly titre: string; readonly statut: string; readonly typeDecision: string | null; readonly date: string | null; readonly seance: string | null }

/**
 * Alerte de l'onglet : une alerte de validation (RG-GAT-01 à 03), ou une alerte de dépendance de l'initiative (L4-E02 ; `cible` : la
 * cible déclarée).
 */
export type AlerteValidationVue = {
  readonly code: AlerteValidation | AlerteDependance
  readonly niveau: NiveauAlerteValidation
  readonly cible?: string | undefined
}

const ORDRE_PARCOURS = ['idee', 'porte_a', 'avant_projet', 'porte_b', 'construction', 'livree'] as const

const etatParcours = (i: number, courante: number): 'fait' | 'courant' | 'a_venir' => {
  if (i < courante) return 'fait'
  return i === courante ? 'courant' : 'a_venir'
}

/** Position de l'initiative sur le parcours (index de l'étape courante) d'après son cycle ; ajournée et abandonnée : arrêt à la porte atteinte. */
const positionParcours = (v: ValidationInitiative, a: boolean, b: boolean): number => {
  switch (v) {
    case 'idee': return 0
    case 'avant_projet': return 2
    case 'en_realisation':
    case 'suspendue': return 4
    case 'livree': return 5
    case 'ajournee':
    case 'abandonnee': if (b) return 3
    if (a) return 3
    return 1
  }
}

/**
 * Onglet Validation d'une initiative : parcours, revues d'engagement (une carte par revue : attendus, score indicatif, décision, avis), alertes (RG-GAT-01 à
 * 03), alertes de dépendances de l'initiative (L4-E02-F02), complexité. Tout est calculé par du code, lu dans l'index ; rien ne bloque.
 * La charge transverse (extension Capacité) s'y branchera : elle n'existe pas encore.
 */
export const lireValidation =
  (deps: DepsPortefeuilles) =>
  async (entree: { id: IniId }): Promise<Result<ValidationVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireValidation', entree.id)
    if (!acces.ok) return acces
    const ini = await deps.index.lire(entree.id)
    if (ini?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const param = await parametrageValidation(deps)
    const aujourdhui = deps.horloge.aujourdhui()
    const notesValeur = niveauValeur(ini.wsjf)
    const rv = await revuesDe(deps, ini, acces.valeur)
    const a = porteAtteinteRevues(ini, 'a')
    const b = porteAtteinteRevues(ini, 'b')
    const courante = positionParcours(ini.validation, a, b)
    // `attendus_incomplets_proche` : une revue non tranchée dont la séance est à 30 jours au plus (ou dépassée) avec des attendus encore incomplets.
    const incompletes = rv.revues.some((r) => r.issue === null && r.seance !== null && r.score.pourcent < 100 && joursEntre(aujourdhui, r.seance.date) <= SEUIL_ATTENDUS_JOURS)
    const alertes: readonly AlerteValidation[] = [
      ...alertesValidation(ini, { aujourdhui, parametrage: param }),
      ...(incompletes ? (['attendus_incomplets_proche'] as const) : []),
    ].toSorted((x, y) => ALERTES_VALIDATION.indexOf(x) - ALERTES_VALIDATION.indexOf(y))
    // Alertes de dépendances de l'initiative (de ses lots, de son lot implicite ou d'elle-même) : rouges d'abord. Un calcul impossible n'ôte rien.
    const donnees = await chargerDependances(deps)
    const dependances = (donnees.ok ? donnees.valeur.resultat.dependances : [])
      .filter((d) => d.sourceInitiative === ini.id && d.alerte !== null)
      .toSorted((x, y) => {
        const parNiveau = (x.alerte?.niveau === 'rouge' ? 0 : 1) - (y.alerte?.niveau === 'rouge' ? 0 : 1)
        if (parNiveau !== 0) return parNiveau
        if (x.id < y.id) return -1
        return x.id > y.id ? 1 : 0
      })
    const parcours = ORDRE_PARCOURS.map((code, i) => ({ code, etat: etatParcours(i, courante) }))
    const alertesVue: AlerteValidationVue[] = [
      // `lot_hors_perimetre` nomme le lot (E20) : une alerte par lot en cours que ni la porte B ni une revue intermédiaire ne couvre.
      ...alertes.flatMap((code): AlerteValidationVue[] => {
        if (code !== 'lot_hors_perimetre') return [{ code, niveau: NIVEAU_ALERTE_VALIDATION[code] }]
        const lots = alertesRevues(ini).flatMap((x) => (x.code === 'lot_hors_perimetre' && x.lot !== null ? [x.lot] : []))
        return lots.length === 0 ? [{ code, niveau: NIVEAU_ALERTE_VALIDATION[code] }] : lots.map((lot) => ({ code, niveau: NIVEAU_ALERTE_VALIDATION[code], cible: lot }))
      }),
      ...dependances.flatMap((d): AlerteValidationVue[] => {
        if (d.alerte === null) return []
        return [{ code: d.alerte.code, niveau: d.alerte.niveau, cible: d.cible }]
      }),
    ]
    const decisionsLiees: DecisionLieeVue[] = []
    for (const e of await deps.index.liensEntrants(ini.id)) {
      if (e.sourceType !== 'decision' || e.lien.type !== 'decide_pour') continue
      const d = await deps.index.lire(e.source)
      if (d?.type !== 'decision') continue
      const seance = d.liens.find((l) => l.type === 'inscrit_a')
      decisionsLiees.push({ id: d.id, titre: d.titre, statut: d.statut, typeDecision: d.typeDecision ?? null, date: d.dateDecision ?? null, seance: seance === undefined ? null : seance.cible })
    }
    decisionsLiees.sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
    return ok({
      initiative: ini.id,
      validation: ini.validation,
      modifiable: roleSurObjet(ini, acces.valeur) && ini.statut !== 'cloturee' && ini.statut !== 'abandonnee',
      complexite: { valeur: ini.complexite, proposee: ini.complexiteProposee, validePar: ini.complexiteValidePar, choix: param.complexites },
      parcours,
      alertes: alertesVue,
      gouvernance: syntheseGouvernance({ parcours, portes: rv.revues.filter((r) => r.issue === null).map((r) => ({ code: r.type, etat: r.etat, prevue: r.seance?.date ?? null, pourcent: r.score.pourcent })), alertes: alertesVue }, aujourdhui),
      valeurDeclaree: { valeur: notesValeur.valeur, comptees: notesValeur.comptees, total: notesValeur.total, decrite: ini.valeur.valeurAttendue !== null },
      noms: await nomsDes(deps, [ini.complexiteValidePar]),
      revues: rv.revues,
      lotsCouverts: rv.lotsCouverts,
      maturite: rv.maturite,
      situation: rv.situation,
      prochaineAction: rv.prochaineAction,
      decisionsLiees,
    })
  }

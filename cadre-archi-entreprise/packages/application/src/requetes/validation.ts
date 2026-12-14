import {
  alertesValidation, attendusDerives, err, niveauValeur, etatPorte, maturiteChiffrage, NIVEAU_ALERTE_VALIDATION, ok, placementsDeInitiative, porteBAtteinte, porteFranchie, refusFranchissement, scoreAttendus, statutAttendu,
  CODES_PORTE, type AlerteValidation, type CodePorte, type DecisionId, type EtatPorte, type IniId, type InstanceId, type IssuePorte, type MaturiteChiffrage, type NiveauAlerteValidation,
  type AlerteDependance, type SyntheseGouvernance, syntheseGouvernance, type Result, type ScoreAttendus, type StatutAttendu, type TypeInstance, type AvisArchitecture, type ValidationInitiative, type DateIso,
} from '@cadre/domaine'
import { parametrageValidation } from '../commandes/validation.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import { typeInstancePermis } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, tousVisibles } from './commun.ts'
import { revuesDe, type ProchaineAction, type RevueVue, type SituationRevues } from './revues-vue.ts'
import { nomsDes, type NomsAffiches } from './noms.ts'
import { chargerDependances } from './dependances.ts'
import type { Geste } from './notation-ecrans-sorties.ts'
import { geste } from './notation-parc.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

export type AttenduVue = {
  readonly code: string
  readonly statut: StatutAttendu
  /** `true` : déduit des données de l'initiative par le code (non déclarable). */
  readonly calcule: boolean
  readonly note: string | null
}

export type PorteVue = {
  readonly code: CodePorte
  /** Libellé du paramétrage (« Opportunité », « Lancement ») ; les titres « Porte A » viennent des fichiers de langue. */
  readonly libelle: string
  readonly etat: EtatPorte
  readonly issue: IssuePorte | null
  readonly issuesPermises: readonly IssuePorte[]
  /** Geste « Proposer la décision » (rôle). */
  readonly proposer: Geste
  /**
   * Une entrée par issue permise : proposable ou refusée avec sa raison (porte B franchie sans valeur déclarée : `valeur_non_declaree`,
   * UX-E08-F02 RG-VPB-06). Le front l'affiche tel quel.
   */
  readonly issuesProposables: readonly { readonly issue: IssuePorte; readonly geste: Geste }[]
  readonly prevue: DateIso | null
  readonly franchieLe: DateIso | null
  readonly instance: TypeInstance
  readonly decision: DecisionId | null
  /** Décision de porte en cours (brouillon ou soumise), s'il y en a une. */
  readonly decisionOuverte: { readonly id: DecisionId; readonly statut: string } | null
  readonly attendus: readonly AttenduVue[]
  readonly score: ScoreAttendus
  /** Porte B : avis d'architecture. `null` pour la porte A ou sans prérequis. */
  readonly avis: {
    readonly requis: boolean
    readonly decision: DecisionId | null
    readonly avis: AvisArchitecture | null
    readonly demande: { readonly id: DecisionId; readonly statut: string } | null
    /** Prochaine séance de l'instance d'architecture, si une demande peut y être inscrite. */
    readonly prochaineSeance: { readonly id: InstanceId; readonly date: DateIso } | null
  } | null
}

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
  readonly maturiteChiffrage: MaturiteChiffrage
  readonly parcours: readonly EtapeParcours[]
  readonly portes: readonly PorteVue[]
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
  /**
   * Revues d'engagement (UX-E21-R4, contrat § 5.1), calculées par le serveur. Facultatifs le temps de la bascule : l'ancien flux des portes reste servi,
   * et `SortieValidation` (API) ne les expose pas encore (route `GET /initiatives/:id/reviews`).
   */
  readonly revues?: readonly RevueVue[]
  readonly lotsCouverts?: { readonly tous: boolean; readonly lots: readonly { readonly id: string; readonly titre: string }[] }
  readonly maturite?: MaturiteChiffrage
  readonly situation?: SituationRevues
  readonly prochaineAction?: ProchaineAction | null
}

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
 * Onglet Validation d'une initiative : parcours, une carte par porte (attendus, score indicatif, décision, avis), alertes (RG-GAT-01 à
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
    const derives = attendusDerives(ini)
    const notesValeur = niveauValeur(ini.wsjf)
    const decisions = (await tousVisibles(deps, 'decision')).filter((d) => d.liens.some((l) => (l.type === 'franchit' || l.type === 'avis_sur') && l.cible === ini.id))
    const seances = (await tous(deps.index, 'instance')).filter((s) => s.statut === 'planifiee' && s.date >= aujourdhui)
    // UX-E12-F02 : débuts des lots d'après les dates de l'initiative et de ses lots, sans scénario.
    const debuts = Object.fromEntries(Object.entries(placementsDeInitiative(ini)).map(([lot, p]) => [lot, p.debut]))
    const instanceAvis: TypeInstance = typeInstancePermis(deps, 'revue_architecture').ok ? 'revue_architecture' : 'comite_dsi'
    const prochaine = seances.filter((s) => s.typeInstance === instanceAvis).toSorted((a, b) => {
      if (a.date < b.date) return -1
      if (a.date > b.date) return 1
      return 0
    })[0]

    const proposer = geste(acces.valeur, 'proposerPorte')
    const portes: PorteVue[] = CODES_PORTE.map((code) => {
      const p = ini.portes[code]
      const pp = param.portes[code]
      // `go_partiel` n'existe que pour les revues d'engagement : l'ancien flux des portes ne le propose pas.
      const issuesDePorte = pp.issues.filter((i): i is IssuePorte => i !== 'go_partiel')
      const ouverte = decisions.find((d) => d.typeDecision === 'porte' && (d.statut === 'brouillon' || d.statut === 'soumise') && d.liens.some((l) => l.type === 'franchit' && l.porte === code))
      const demande = decisions.find((d) => d.typeDecision === 'avis_architecture' && (d.statut === 'brouillon' || d.statut === 'soumise'))
      const requis = code === 'b' && pp.prerequis === 'avis_architecture'
      const demandeAvis = demande === undefined ? null : { id: demande.id, statut: demande.statut }
      const prochaineAvis = prochaine === undefined ? null : { id: prochaine.id, date: prochaine.date }
      return {
        code,
        libelle: pp.libelle,
        etat: etatPorte(p),
        issue: p.issue,
        issuesPermises: issuesDePorte,
        proposer,
        issuesProposables: issuesDePorte.map((i) => {
          const refus = refusFranchissement(ini, code, i)
          return { issue: i, geste: refus === null || !proposer.permis ? proposer : { permis: false, raison: refus } }
        }),
        prevue: p.prevue,
        franchieLe: p.franchieLe,
        instance: p.instance ?? pp.instance,
        decision: p.decision,
        decisionOuverte: ouverte === undefined ? null : { id: ouverte.id, statut: ouverte.statut },
        attendus: pp.attendus.map((c) => ({ code: c, statut: statutAttendu(c, p.attendus, derives), calcule: c in derives, note: p.attendus.find((a) => a.code === c)?.note ?? null })),
        score: scoreAttendus(pp.attendus, p.attendus, derives),
        avis: requis ? {
          requis,
          decision: ini.portes.b.avisArchi,
          avis: ini.portes.b.avis,
          demande: demandeAvis,
          prochaineSeance: prochaineAvis,
        } : null,
      }
    })
    const a = porteFranchie(ini.portes.a)
    const b = porteBAtteinte(ini)
    const courante = positionParcours(ini.validation, a, b)
    const alertes = alertesValidation(ini, { aujourdhui, parametrage: param, debutsLots: debuts })
    // Alertes de dépendances de l'initiative (de ses lots, de son lot implicite ou d'elle-même) : rouges d'abord. Un calcul impossible n'ôte rien.
    const donnees = await chargerDependances(deps)
    const dependances = (donnees.ok ? donnees.valeur.resultat.dependances : [])
      .filter((d) => d.sourceInitiative === ini.id && d.alerte !== null)
      .toSorted((a, b) => {
        const parNiveau = (a.alerte?.niveau === 'rouge' ? 0 : 1) - (b.alerte?.niveau === 'rouge' ? 0 : 1)
        if (parNiveau !== 0) return parNiveau
        if (a.id < b.id) return -1
        return a.id > b.id ? 1 : 0
      })
    const parcours = ORDRE_PARCOURS.map((code, i) => ({ code, etat: etatParcours(i, courante) }))
    const alertesVue: AlerteValidationVue[] = [
      ...alertes.map((code): AlerteValidationVue => ({ code, niveau: NIVEAU_ALERTE_VALIDATION[code] })),
      ...dependances.flatMap((d): AlerteValidationVue[] => {
        if (d.alerte === null) return []
        return [{ code: d.alerte.code, niveau: d.alerte.niveau, cible: d.cible }]
      }),
    ]
    const rv = await revuesDe(deps, ini, acces.valeur)
    return ok({
      initiative: ini.id,
      validation: ini.validation,
      modifiable: roleSurObjet(ini, acces.valeur) && ini.statut !== 'cloturee' && ini.statut !== 'abandonnee',
      complexite: { valeur: ini.complexite, proposee: ini.complexiteProposee, validePar: ini.complexiteValidePar, choix: param.complexites },
      maturiteChiffrage: maturiteChiffrage(ini),
      parcours,
      portes,
      alertes: alertesVue,
      gouvernance: syntheseGouvernance({ parcours, portes: portes.map((p) => ({ code: p.code, etat: p.etat, prevue: p.prevue, pourcent: p.score.pourcent })), alertes: alertesVue }, aujourdhui),
      valeurDeclaree: { valeur: notesValeur.valeur, comptees: notesValeur.comptees, total: notesValeur.total, decrite: ini.valeur.valeurAttendue !== null },
      noms: await nomsDes(deps, [ini.complexiteValidePar]),
      revues: rv.revues,
      lotsCouverts: rv.lotsCouverts,
      maturite: rv.maturite,
      situation: rv.situation,
      prochaineAction: rv.prochaineAction,
    })
  }

import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import type { TypeObjet } from './id.ts'
import type { z } from 'zod'
import { StatutDecision } from './objets/decision.ts'
import { StatutApplication } from './objets/application.ts'
import { StatutCapacite } from './objets/capacite.ts'
import { StatutEnjeu } from './objets/enjeu.ts'
import { StatutGap } from './objets/gap.ts'
import { StatutInitiative } from './objets/initiative.ts'
import { StatutNc } from './objets/nc.ts'
import { StatutRegle } from './objets/regle.ts'
import { StatutInstance } from './objets/instance.ts'
import { StatutExercice } from './objets/exercice.ts'
import { StatutTechnologie } from './objets/technologie.ts'
import { StatutIdee } from './objets/idee.ts'
import { StatutDonneeMaitre } from './objets/donnee-maitre.ts'

type Statut<T extends TypeObjet> = z.infer<(typeof SCHEMA_STATUT)[T]>

const SCHEMA_STATUT = {
  regle: StatutRegle,
  enjeu: StatutEnjeu,
  capacite: StatutCapacite,
  gap: StatutGap,
  application: StatutApplication,
  initiative: StatutInitiative,
  decision: StatutDecision,
  instance: StatutInstance,
  nc: StatutNc,
  exercice: StatutExercice,
  technologie: StatutTechnologie,
  idee: StatutIdee,
  donnee_maitre: StatutDonneeMaitre,
} as const satisfies Record<TypeObjet, z.ZodType>

export type StatutDe<T extends TypeObjet> = Statut<T>

/** Transitions de chaque statut : le compilateur impose d'écrire une ligne par statut de chaque type. */
type Table = { readonly [T in TypeObjet]: { readonly [S in Statut<T>]: readonly Statut<T>[] } }

/**
 * Cycles de vie. Toute transition absente est refusée ; un statut sans issue est final.
 * Les statuts viennent de `docs/spec.md` ; les transitions sont proposées (voir hypothèses de `docs/epics/MVP-E02.md`).
 */
export const TRANSITIONS = {
  regle: {
    brouillon: ['active', 'retiree'],
    active: ['retiree'],
    retiree: [],
  },
  // UX-E42-F06 : `deprecie` est un statut, posé et retiré par `deprecierEnjeu` / `retablirEnjeu` seulement (`STATUTS_PAR_COMMANDE`) ;
  // la sortie de `deprecie` ne va que vers le statut d'avant (`depreciation.avant`, RG-DEP-02), calculé par la commande.
  enjeu: {
    propose: ['valide', 'deprecie'],
    valide: ['deprecie'],
    deprecie: ['propose', 'valide'],
  },
  capacite: {
    active: ['retiree'],
    retiree: [],
  },
  gap: {
    ouvert: ['couvert', 'abandonne'],
    couvert: ['resorbe', 'ouvert', 'abandonne'],
    resorbe: [],
    abandonne: [],
  },
  application: {
    cible: ['actuelle'],
    actuelle: ['a_decommissionner'],
    a_decommissionner: ['decommissionnee', 'actuelle'],
    decommissionnee: [],
  },
  initiative: {
    brouillon: ['en_qualification', 'abandonnee'],
    en_qualification: ['en_instruction', 'abandonnee'],
    en_instruction: ['en_arbitrage', 'abandonnee'],
    en_arbitrage: ['decidee', 'en_instruction', 'abandonnee'],
    decidee: ['en_realisation', 'abandonnee'],
    en_realisation: ['cloturee', 'abandonnee'],
    cloturee: [],
    abandonnee: [],
  },
  decision: {
    brouillon: ['soumise'],
    soumise: ['acceptee', 'rejetee', 'brouillon'],
    acceptee: ['remplacee', 'depreciee'],
    rejetee: [],
    remplacee: [],
    depreciee: [],
  },
  instance: {
    planifiee: ['ordre_du_jour_valide'],
    ordre_du_jour_valide: ['tenue', 'planifiee'],
    tenue: ['close'],
    close: [],
  },
  exercice: {
    ouvert: ['clos'],
    clos: [],
  },
  // UX-E10-F04 : une technologie retirée reste lisible (historique, calcul) et peut revenir.
  // UX-E17 : une idée à l'étude est incorporée ou écartée ; un écart se défait (`remettreALEtude`) ; `archivee` : ménage (I5).
  idee: {
    a_l_etude: ['incorporee', 'ecartee', 'archivee'],
    incorporee: ['archivee'],
    ecartee: ['a_l_etude', 'archivee'],
    archivee: ['a_l_etude', 'incorporee', 'ecartee'],
  },
  technologie: {
    active: ['retiree'],
    retiree: ['active'],
  },
  // UX-E23 : une donnée maître retirée reste lisible et se restaure ; pas de suppression en V1.
  donnee_maitre: {
    active: ['retiree'],
    retiree: ['active'],
  },
  nc: {
    ouverte: ['acceptee', 'en_remediation', 'levee'],
    acceptee: ['en_remediation', 'levee', 'ouverte'],
    en_remediation: ['levee', 'ouverte'],
    levee: [],
  },
} as const satisfies Table

const TABLE_PAR_TYPE: Readonly<Record<TypeObjet, Readonly<Record<string, readonly string[]>>>> = TRANSITIONS

/** Tous les statuts d'un type, dans l'ordre de la spec. */
export const statutsDe = (type: TypeObjet): readonly string[] => SCHEMA_STATUT[type].options

/** Statuts atteignables depuis `de` (vide pour un statut final ou inconnu). */
export const transitionsPossibles = (type: TypeObjet, de: string): readonly string[] => TABLE_PAR_TYPE[type][de] ?? []

/**
 * Autorise un changement de statut. Rester sur le même statut n'est pas une transition : c'est accepté
 * (enregistrer une modification n'est pas changer d'étape). Tout autre passage non listé est refusé,
 * y compris vers un statut qui n'existe pas pour ce type.
 */
export const verifierTransition = (type: TypeObjet, de: string, vers: string): Result<string, ErreurMetier> => {
  if (de === vers && statutsDe(type).includes(de)) return ok(vers)
  return transitionsPossibles(type, de).includes(vers) ? ok(vers) : err({ code: 'transition_interdite', type, de, vers })
}

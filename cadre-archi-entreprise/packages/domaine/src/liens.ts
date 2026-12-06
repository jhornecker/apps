import { z } from 'zod'
import { ObjetId, InstanceId, IniId } from './id.ts'
import { attributsDependance, CibleDependance, SourceDependance } from './dependances.ts'
import { DateIso } from './temps.ts'
import { attributsAdherence } from './adherences.ts'
import { AvisArchitecture, CodePorte, IssuePorte } from './parametrage-validation.ts'
import { Priorite, Rang } from './priorisation.ts'

/**
 * Liens typés : un schéma d'attributs par type de lien (union discriminée sur `type`).
 * Le couple (type source, lien, type cible) est vérifié à part : voir `couples.ts`.
 * Un lien est déclaré dans l'objet source uniquement.
 */
const lien = <T extends string, S extends z.ZodRawShape>(type: T, attributs: S) =>
  z.strictObject({ type: z.literal(type), cible: ObjetId, ...attributs })

/** Échéance d'un ADR requis : ID de revue, fin d'instruction, ou date. */
export const RequisAvant = z.union([InstanceId, z.literal('fin_instruction'), DateIso])
export type RequisAvant = z.infer<typeof RequisAvant>

export const IssueDecision = z.enum(['accepte', 'refuse', 'reporte', 'complement_demande'])
export type IssueDecision = z.infer<typeof IssueDecision>

export const Lien = z.discriminatedUnion('type', [
  // `couverture` : requise pour `application sert capacite`, nulle pour `gap sert enjeu` (ADR projet « liens des capacités »).
  lien('sert', { couverture: z.enum(['totale', 'partielle']).nullable().default(null) }),
  lien('porte_sur', {}),
  // `niveau` : requis pour `initiative vise gap`, nul pour `enjeu vise capacite`.
  lien('vise', { niveau: z.enum(['reduit', 'contribue']).nullable().default(null) }),
  lien('touche', { nature: z.enum(['cree', 'modifie', 'decommissionne']) }),
  lien('evaluee_sur', { evaluation: z.enum(['conforme', 'ecart', 'a_confirmer']) }),
  lien('decide_pour', { bloquant: z.boolean(), requisAvant: RequisAvant.nullable().default(null) }),
  lien('inscrit_a', {
    ordre: z.number().int().min(1).nullable().default(null),
    dureeMin: z.number().int().min(1).nullable().default(null),
    issue: IssueDecision.nullable().default(null),
  }),
  lien('agit_sur', { action: z.enum(['cree', 'modifie', 'deroge']) }),
  // `valeur` : la valeur que l'ADR fixe pour ce champ de l'application (classement TIME ou statut). Nulle pour les fichiers antérieurs.
  lien('modifie', { champ: z.enum(['time', 'statut']), valeur: z.string().min(1).nullable().default(null) }),
  lien('accepte', { dateRevue: DateIso }),
  lien('remplace', {}),
  lien('viole', {}),
  lien('concerne', {}),
  lien('remediee_par', {}),
  // Une décision de planification propose d'élire ce scénario (ADR projet « scénarios, compositions et clichés »).
  lien('elit', {}),
  // Une décision de type `porte` propose l'issue d'une porte pour cette initiative ; son acceptation fait avancer le cycle de validation
  // (ADR projet « cycle de validation, portes et avis »). `issue` : proposée, nulle tant que l'instance n'a pas tranché.
  lien('franchit', { porte: CodePorte, issue: IssuePorte.nullable().default(null) }),
  // Un avis d'architecture porte sur cette initiative ; accepté, il remplit le prérequis de la porte B.
  lien('avis_sur', { avis: AvisArchitecture.nullable().default(null) }),
  // Dépendance d'une initiative (ou de son lot implicite) : cible initiative, lot ou décision (ADR projet « dépendances »). Posée par
  // `declarerDependance`, jamais à la main. Les liens d'un lot sont dans l'entrée de lot (`LienLot`), avec les mêmes attributs.
  z.strictObject({ type: z.literal('depend_de'), cible: CibleDependance, ...attributsDependance }),
  // Une décision de dérogation classe l'alerte de la dépendance `dependance` (nulle : toutes) de la source citée (`cible` : lot ou initiative).
  z.strictObject({ type: z.literal('deroge'), cible: SourceDependance, dependance: CibleDependance.nullable().default(null) }),
  // Qualification d'une adhérence détectée (L4-E03, ADR projet « adhérences ») : posée par `qualifierAdherence` dans l'initiative de plus petit ID.
  z.strictObject({ type: z.literal('adherence'), cible: IniId, ...attributsAdherence }),
  // Une décision de priorisation propose la priorité et le rang de cette initiative (L4-E05, ADR projet « priorisation »). `rangAvant` et
  // `prioriteAvant` gardent le classement précédent (contexte de la décision) ; acceptée, la décision écrit `priorite` et `rang` dans l'initiative.
  lien('priorise', { priorite: Priorite, rang: Rang.nullable().default(null), prioriteAvant: Priorite.nullable().default(null), rangAvant: Rang.nullable().default(null) }),
  lien('traite', { sujet: z.literal('information') }),
  // UX-E10-F04 (LLD N4-3) : un seul lien par technologie, avec les versions utilisées (au moins une, sans doublon).
  // UX-E10-F07 (LLD N7-3) : la décision cite l'évaluation dont elle vient (points à trancher).
  lien('cite', {}),
  lien('utilise', {
    versions: z.array(z.string().regex(/^[0-9A-Za-z][0-9A-Za-z._-]{0,39}$/)).min(1).max(20).refine((v) => new Set(v).size === v.length, { message: 'version_en_double' }),
  }),
])
export type Lien = z.infer<typeof Lien>

export const TYPES_LIEN = Lien.options.map((o) => o.shape.type.value)
export type TypeLien = Lien['type']

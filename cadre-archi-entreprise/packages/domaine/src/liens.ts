import { z } from 'zod'
import { ObjetId, InstanceId, IniId, RevueIniId } from './id.ts'
import { attributsDependance, CibleDependance } from './dependances.ts'
import { DateIso } from './temps.ts'
import { attributsAdherence } from './adherences.ts'
import { AvisArchitecture, CodePorte, IssuePorte, IssueRevue } from './parametrage-validation.ts'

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
  lien('agit_sur', { action: z.enum(['cree', 'modifie']) }),
  // `valeur` : la valeur que l'ADR fixe pour ce champ de l'application (classement TIME ou statut). Nulle pour les fichiers antérieurs.
  lien('modifie', { champ: z.enum(['time', 'statut']), valeur: z.string().min(1).nullable().default(null) }),
  lien('accepte', { dateRevue: DateIso }),
  lien('remplace', {}),
  // Un enjeu opérationnel répond à (un seul) enjeu stratégique (LLD enjeux-okr, RG-ENJ-02).
  lien('repond_a', {}),
  lien('viole', {}),
  lien('concerne', {}),
  lien('remediee_par', {}),
  // Une décision de type `porte` propose l'issue d'une porte pour cette initiative ; son acceptation fait avancer le cycle de validation
  // (ADR projet « cycle de validation, portes et avis »). `issue` : proposée, nulle tant que l'instance n'a pas tranché.
  // UX-E21 : `franchit` désigne une porte (ancien flux, `porte`) ou une **revue d'engagement** (`revue`), l'une ou l'autre exactement. Le lien d'une revue porte l'issue
  // proposée (`IssueRevue`) et, pour « réduit » et « suspendu » (et le montant accordé d'une porte), le budget de l'issue : `montant` et `dureeTrimestres`, revalidés
  // à l'acceptation. Le lien par `porte` disparaît avec le champ `portes` (bascule R3/R4). Un seul objet (et non deux variantes) : `Lien` reste une union
  // discriminée sur `type`, que lisent le métamodèle et les couples.
  lien('franchit', {
    porte: CodePorte.exactOptional(),
    revue: RevueIniId.exactOptional(),
    issue: IssueRevue.nullable().default(null),
    montant: z.number().finite().nullable().exactOptional(),
    dureeTrimestres: z.number().int().min(1).max(40).nullable().exactOptional(),
  }).superRefine((l, ctx) => {
    const refus = (path: string, message: string): void => ctx.addIssue({ code: 'custom', path: [path], message })
    if ((l.porte === undefined) === (l.revue === undefined)) refus('revue', 'porte_ou_revue')
    if (l.porte !== undefined && (l.montant != null || l.dureeTrimestres != null)) refus('montant', 'budget_sans_revue')
    if (l.porte !== undefined && l.issue !== null && !IssuePorte.safeParse(l.issue).success) refus('issue', 'issue_hors_porte')
  }),
  // Un avis d'architecture porte sur cette initiative ; accepté, il remplit le prérequis de la porte B.
  // `revue` (UX-E21) : la revue d'engagement que l'avis éclaire ; absente pour l'ancien flux (avis de la porte B).
  lien('avis_sur', { avis: AvisArchitecture.nullable().default(null), revue: RevueIniId.exactOptional() }),
  // Dépendance d'une initiative (ou de son lot implicite) : cible initiative, lot ou décision (ADR projet « dépendances »). Posée par
  // `declarerDependance`, jamais à la main. Les liens d'un lot sont dans l'entrée de lot (`LienLot`), avec les mêmes attributs.
  z.strictObject({ type: z.literal('depend_de'), cible: CibleDependance, ...attributsDependance }),
  // Qualification d'une adhérence détectée (L4-E03, ADR projet « adhérences ») : posée par `qualifierAdherence` dans l'initiative de plus petit ID.
  z.strictObject({ type: z.literal('adherence'), cible: IniId, ...attributsAdherence }),
  lien('traite', { sujet: z.literal('information') }),
  // UX-E10-F04 (LLD N4-3) : un seul lien par technologie, avec les versions utilisées (au moins une, sans doublon).
  lien('utilise', {
    versions: z.array(z.string().regex(/^[0-9A-Za-z][0-9A-Za-z._-]{0,39}$/)).min(1).max(20).refine((v) => new Set(v).size === v.length, { message: 'version_en_double' }),
  }),
])
export type Lien = z.infer<typeof Lien>

export const TYPES_LIEN = Lien.options.map((o) => o.shape.type.value)
export type TypeLien = Lien['type']

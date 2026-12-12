import { z } from 'zod'
import { RegId, TypeObjet } from './id.ts'
import { TYPES_LIEN } from './liens.ts'
import { CibleSaisie, CommandePrealable, CommandeSaisie, TypeSaisie } from './catalogue-saisie.ts'
import { CodeParametre } from './codes.ts'
import { ValeurNormalisee } from './valeur-normalisee.ts'
import { FichierId, IdCorrespondance, MAX_FICHIERS_CHAT } from './conversation-base.ts'
import { SignalSaisie, ValeurAffichee } from './conversation-valeur.ts'
import { AppuiSaisie, SourceSaisie } from './conversation-source.ts'

/**
 * Une ligne « avant → après » ; `derive` : ligne calculée par le code (ex. coût total demandé), pas demandée. `note` : ce que le code a fait de la
 * valeur dite, dit sur la ligne (`lu_comme` {brut, code}, `lu_comme_choix` {brut, code} « à votre choix », `nouveau_portefeuille` {code, libelle}) ;
 * nulle sinon. Une proposition d'avant la note se relit avec `null`. `appui` : les extraits de la source qui fondent la valeur (UX-E13-L3, F06, F07) ;
 * nul pour une saisie par consigne.
 */
export const LigneSaisie = z.strictObject({
  champ: z.string().max(60), avant: ValeurAffichee, apres: ValeurAffichee, derive: z.boolean(), note: SignalSaisie.nullable().default(null),
  appui: AppuiSaisie.nullable().default(null),
})
export type LigneSaisie = z.infer<typeof LigneSaisie>

export const BilanEtape = z.strictObject({
  commande: z.union([CommandeSaisie, CommandePrealable]),
  statut: z.enum(['appliquee', 'inchangee', 'echec', 'non_tentee']),
  erreur: z.strictObject({ code: z.string().max(60), chemin: z.string().max(80).optional(), detail: z.string().max(200).optional() }).nullable(),
})
export type BilanEtape = z.infer<typeof BilanEtape>

/** Un changement **normalisé par le code** (codes, euros, trimestres) : ce que la confirmation rejoue. */
export const ChangementNormalise = z.strictObject({ champ: z.string().max(60), valeur: ValeurNormalisee })
export type ChangementNormalise = z.infer<typeof ChangementNormalise>

export const ModificationProposee = z.strictObject({
  cible: CibleSaisie,
  type: TypeSaisie,
  titre: z.string().max(500),
  /** Empreinte de l'objet (de l'initiative, pour un lot) lue à la proposition (RG-MOD-12). */
  empreinte: z.string().min(1).max(64),
  changements: z.array(ChangementNormalise).min(1).max(12),
  lignes: z.array(LigneSaisie).max(40),
  alertes: z.array(SignalSaisie).max(10),
  infos: z.array(SignalSaisie).max(10),
  /** Rempli à la confirmation, une entrée par commande, dans `ORDRE_COMMANDES`. */
  bilan: z.array(BilanEtape).max(12).default([]),
  /** Source de la modification (UX-E13-L3) ; nulle pour une saisie par consigne. Sa `lecture` existe dans `Conversation.lectures` (vérifié par l'outil). */
  source: SourceSaisie.nullable().default(null),
})
export type ModificationProposee = z.infer<typeof ModificationProposee>

// --- Propositions de création (F03) ---------------------------------------------------------------------------

const ValeurChamp = z.union([
  z.string().max(20_000), z.number(), z.boolean(), z.null(),
  z.array(z.union([z.string().max(2000), z.strictObject({ regle: RegId, action: z.enum(['cree', 'modifie']) })])).max(50),
])

export const ObjetPropose = z.strictObject({
  /** Clé interne `o1`, `o2`… : un champ ou un lien peut la citer (`#o2`) ; elle est résolue vers l'ID alloué à la création. */
  cle: z.string().regex(/^o\d{1,2}$/),
  type: TypeObjet,
  champs: z.record(z.string().max(64), ValeurChamp),
  liens: z.array(z.strictObject({
    type: z.enum(TYPES_LIEN),
    cible: z.string().max(40),
    attributs: z.record(z.string().max(32), z.union([z.string().max(200), z.number(), z.boolean(), z.null()])).default({}),
  })).max(20),
  /** Fichiers du chat à joindre à l'objet créé, à la confirmation seulement. */
  fichiers: z.array(FichierId).max(MAX_FICHIERS_CHAT),
})
export type ObjetPropose = z.infer<typeof ObjetPropose>

export const SyntheseObjet = z.strictObject({
  cle: z.string(),
  /** `portefeuille` et `lot` : lignes d'un classeur de collecte (UX-E11), qui ne sont pas des objets du référentiel. */
  type: z.union([TypeObjet, z.enum(['portefeuille', 'lot'])]),
  titre: z.string(),
  champs: z.array(z.strictObject({
    nom: z.string(), valeur: z.string(), genre: z.enum(['texte', 'texte_long', 'choix', 'nombre', 'liste']),
    choix: z.array(z.string()).optional(), obligatoire: z.boolean(),
  })),
  liens: z.array(z.strictObject({ type: z.string(), cible: z.string(), titre: z.string().nullable() })),
  /** Ce que le code pose lui-même : statut initial, étiquette, créateur, ID alloué à la création. */
  defauts: z.array(z.strictObject({ nom: z.string(), valeur: z.string() })),
  avertissements: z.array(z.strictObject({ code: z.string(), detail: z.string().optional() })),
})
export type SyntheseObjet = z.infer<typeof SyntheseObjet>

export const STATUTS_PROPOSITION_CHAT = ['en_attente', 'en_cours', 'executee', 'echec', 'annulee', 'remplacee', 'expiree'] as const

/** Pourquoi le **code** a annulé une proposition (statut `annulee`) ; nul quand l'utilisateur l'a annulée lui-même. `fichier_retire` : § 22. */
export const RAISONS_ANNULATION = ['fichier_retire'] as const
export const RaisonAnnulation = z.enum(RAISONS_ANNULATION)
export type RaisonAnnulation = z.infer<typeof RaisonAnnulation>

export const ISSUES_LIGNE_COLLECTE = ['cree', 'mis_a_jour', 'inchange', 'erreur'] as const

/**
 * Collecte en masse (UX-E11, décisions du porteur du 7 décembre 2026) : la proposition désigne le classeur déposé (relu à la confirmation)
 * et compte ses lignes par issue ; la synthèse en donne le détail ligne par ligne (les lignes inchangées sont seulement comptées).
 */
export const CollecteProposee = z.strictObject({
  fichier: FichierId,
  comptes: z.strictObject(Object.fromEntries(ISSUES_LIGNE_COLLECTE.map((i) => [i, z.number().int().min(0)])) as Record<(typeof ISSUES_LIGNE_COLLECTE)[number], z.ZodNumber>),
})
export type CollecteProposee = z.infer<typeof CollecteProposee>


/** Écriture faite **avant** les commandes de la saisie (RG-COR-05) : la création d'un portefeuille retenue par une correspondance. */
export const PrealableSaisie = z.strictObject({
  genre: z.literal('creer_portefeuille'),
  code: CodeParametre,
  libelle: z.string().trim().min(1).max(120),
  correspondance: IdCorrespondance,
})
export type PrealableSaisie = z.infer<typeof PrealableSaisie>

// --- Création alignée sur la modification (UX-E13-L2, F05) ---------------------------------------------------------

export const LienAffiche = z.strictObject({ type: z.string().max(40), cible: z.string().max(40), titre: z.string().max(500).nullable() })
export type LienAffiche = z.infer<typeof LienAffiche>

/** Un objet de la carte de création : ce que le code montre, typé comme la carte de modification (avant toujours `vide`). */
export const ObjetCree = z.strictObject({
  cle: z.string().regex(/^o\d{1,2}$/),
  type: TypeObjet,
  titre: z.string().max(500),
  /** Champs demandés ; puis les valeurs posées par le code (`derive: true` : statut, créateur, étiquette). */
  lignes: z.array(LigneSaisie).max(40),
  liens: z.array(LienAffiche).max(30),
  alertes: z.array(SignalSaisie).max(10),
  infos: z.array(SignalSaisie).max(10),
})
export type ObjetCree = z.infer<typeof ObjetCree>

export const CreationProposee = z.strictObject({
  objets: z.array(ObjetCree).min(1).max(10),
  /** Compléments normalisés par objet (`COMPLEMENTS_CREATION`) : rejoués après la création, jamais rendus au client. */
  complements: z.array(z.strictObject({ cle: z.string().regex(/^o\d{1,2}$/), changements: z.array(ChangementNormalise).min(1).max(12) })).max(10),
  /** Rempli à la confirmation : préalables, puis compléments, dans l'ordre d'exécution. */
  bilan: z.array(BilanEtape).max(30).default([]),
})
export type CreationProposee = z.infer<typeof CreationProposee>

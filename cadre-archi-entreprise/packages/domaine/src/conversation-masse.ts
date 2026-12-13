import { z } from 'zod'
import { ObjetId, typeDepuisId } from './id.ts'
import { TYPES_LIEN } from './liens.ts'
import { Instant } from './temps.ts'
import { CibleSaisie } from './catalogue-saisie.ts'
import { ConsigneChamp, TypeMasse } from './masse.ts'
import { RANG_SOURCE_MAX, ReferenceLocale, SEUIL_PROBLEMES_CHAT, TypeTableau } from './source-tableau.ts'
import { SignalSaisie, ValeurAffichee } from './conversation-valeur.ts'
import { BilanEtape, ChangementNormalise } from './conversation-saisie.ts'
import type { ComptesSourceType } from './conversation-source-masse.ts'
import { SourceMasse } from './conversation-source-masse.ts'

// --- Mise à jour en masse par segment (UX-E13-L4, F08) ---------------------------------------------------------------

/** Raison d'une ligne refusée à l'aperçu : celles de `obstacleSaisie` (L1), plus deux propres au calcul, plus deux réservées à une source (L5, D7). */
export const RAISONS_LIGNE_MASSE = [
  'non_autorise', 'pas_sur_cet_objet', 'statut_final', 'etat_incompatible', 'exercice_clos', 'champ_non_modifiable', 'transition_interdite',
  /** Ex. décalage d'un démarrage invalide, pourcentage qui rend un montant négatif. */
  'regle_inapplicable',
  /** D7 (L5) : jamais produites par une masse de segment ; une ligne de source dont la valeur est refusée par `normaliserValeur`, ou illisible au redépôt. */
  'valeur_refusee', 'valeur_illisible',
] as const
export const RaisonLigneMasse = z.enum(RAISONS_LIGNE_MASSE)
export type RaisonLigneMasse = z.infer<typeof RaisonLigneMasse>

/** `sans_valeur` n'est pas un refus : la ligne est `inchangee` (rien à calculer), avec ce motif. */
export const MotifInchange = z.enum(['deja_a_cette_valeur', 'sans_valeur'])
export type MotifInchange = z.infer<typeof MotifInchange>

/**
 * Ce que devient une ligne à la confirmation. `conflit` : modifié par un tiers depuis l'aperçu (empreinte) et pas déjà à la valeur cible ;
 * `non_tentee` : application interrompue avant elle ; `echec` : sa commande l'a refusée (le bilan de la ligne dit laquelle).
 */
export const BilanLigneMasse = z.strictObject({
  statut: z.enum(['appliquee', 'inchangee', 'conflit', 'echec', 'non_tentee']),
  etapes: z.array(BilanEtape).max(12),
  erreur: z.strictObject({ code: z.string().max(60), chemin: z.string().max(80).optional(), detail: z.string().max(200).optional() }).nullable(),
})
export type BilanLigneMasse = z.infer<typeof BilanLigneMasse>

/** D2 (L5) : 12 champs au plus par ligne (une source peut porter jusqu'à 12 colonnes). La consigne d'un segment reste à 3 champs (`CHAMPS_CONSIGNE_SEGMENT`). */
export const CHAMPS_LIGNE_MASSE = 12
export const CHAMPS_CONSIGNE_SEGMENT = 3
/** Lignes d'une masse (RG-SEG-08, EPIC Q7) et lignes rendues par page. */
export const LIGNES_MASSE_MAX = 2000
export const LIGNES_PAGE_MASSE = 100

export const LigneMasse = z.strictObject({
  cible: ObjetId,
  /** UX-E13-L6 : type de l'objet de la ligne (une source peut porter plusieurs types). Nul pour une ligne d'avant : `typeLigneMasse` le dérive de `cible`. */
  type: TypeTableau.nullable().default(null),
  /** D6 (L5) : rang de la ligne dans la source (pour la dire et pour le fichier d'arbitrage). Toujours nul pour un segment. */
  rang: z.number().int().min(1).max(5100).nullable().default(null),
  titre: z.string().max(200),
  /** Empreinte lue à l'aperçu (RG-SEG-11). Jamais rendue au client. */
  empreinte: z.string().min(1).max(64),
  issue: z.enum(['modifiee', 'inchangee', 'refusee']),
  raison: RaisonLigneMasse.nullable(),
  motif: MotifInchange.nullable(),
  /** Champ en cause d'un refus. */
  champ: z.string().max(60).nullable(),
  /**
   * Une entrée par champ changé : avant → après, typés comme la carte de L1 ; 3 au plus pour un segment (règle croisée de `MasseProposee`).
   * Pour une règle `pourcentage` sur des sous-enveloppes, `avant` et `apres` sont des `montant` : la somme des lignes de la nature visée (ou de toutes), calculée
   * par le serveur ; le front n'additionne rien (colonne « Capex » de la maquette, scénarios 20 et 22).
   */
  valeurs: z.array(z.strictObject({ champ: z.string().max(60), avant: ValeurAffichee, apres: ValeurAffichee })).max(CHAMPS_LIGNE_MASSE),
  /** Valeurs cibles normalisées, calculées à l'aperçu : **ce que la confirmation écrit** (réentrant). Jamais rendues au client. */
  cibles: z.array(ChangementNormalise).max(CHAMPS_LIGNE_MASSE),
  /** Rempli à la confirmation (ou à l'interruption) ; nul à l'aperçu. */
  bilan: BilanLigneMasse.nullable().default(null),
})
export type LigneMasse = z.infer<typeof LigneMasse>

/** Type d'une ligne de masse : celui qu'elle porte, sinon celui que dit le préfixe de son identifiant (une ligne d'avant L6). */
export const typeLigneMasse = (l: Pick<LigneMasse, 'cible' | 'type'>): TypeTableau => {
  const derive = TypeTableau.safeParse(typeDepuisId(l.cible))
  return l.type ?? (derive.success ? derive.data : 'initiative')
}

/** Le segment tel que le serveur l'a résolu (RG-SEG-01) : d'où il vient et ce qui le définit. Les IDs figés sont ceux des lignes. */
export const SegmentMasse = z.strictObject({
  origine: z.enum(['page', 'filtre', 'liste']),
  type: TypeMasse,
  statut: z.string().max(40).nullable(),
  filtres: z.record(z.string().max(40), z.string().max(80)),
})
export type SegmentMasse = z.infer<typeof SegmentMasse>

/** D1 (L5) : d'où vient la masse. L4 posait l'union avec le seul genre `segment` ; L5 ajoute `source` (un tableau lu par le code). */
export const OrigineMasse = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('segment'), segment: SegmentMasse, consigne: z.array(ConsigneChamp).min(1).max(CHAMPS_CONSIGNE_SEGMENT) }),
  z.strictObject({ genre: z.literal('source'), source: SourceMasse }),
])
export type OrigineMasse = z.infer<typeof OrigineMasse>

/**
 * Ce que le **client** reçoit d'une source : tout sauf `aProbleme` (les lignes à arbitrer ne servent qu'à produire le fichier d'arbitrage, à la demande,
 * et à relire un redépôt : ni libellé de source, ni valeur brute, ni candidat ne sort). Les colonnes sont des en-têtes et des codes, jamais un profil.
 */
export const SourceMasseVue = SourceMasse.omit({ aProbleme: true })
export type SourceMasseVue = z.infer<typeof SourceMasseVue>

/** L'origine telle que le client la lit : le segment tel quel, la source sans ses lignes à arbitrer. */
export const OrigineMasseVue = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('segment'), segment: SegmentMasse, consigne: z.array(ConsigneChamp).min(1).max(CHAMPS_CONSIGNE_SEGMENT) }),
  z.strictObject({ genre: z.literal('source'), source: SourceMasseVue }),
])
export type OrigineMasseVue = z.infer<typeof OrigineMasseVue>

/** Comptes de l'aperçu. D4 (L5) : `lignes` peut valoir 0 pour une source (tout est à problème ou non modifiable) ; pour un segment, 1 au moins (règle croisée). */
export const ComptesMasse = z.strictObject({
  lignes: z.number().int().min(0).max(LIGNES_MASSE_MAX), modifiees: z.number().int().min(0), inchangees: z.number().int().min(0), refusees: z.number().int().min(0),
  /** UX-E13-L6 : égal à `MasseProposee.creations.length` (règle croisée). */
  creations: z.number().int().min(0).max(LIGNES_MASSE_MAX).default(0),
})
export type ComptesMasse = z.infer<typeof ComptesMasse>

/** Bilan final : un compte par statut de ligne (les refusées sont celles de l'aperçu, jamais tentées). */
export const BilanMasse = z.strictObject({
  appliquees: z.number().int().min(0), inchangees: z.number().int().min(0), conflits: z.number().int().min(0),
  echecs: z.number().int().min(0), nonTentees: z.number().int().min(0), refusees: z.number().int().min(0),
  /** Servi par le code : conflits + échecs + non tentées (les refusées de l'aperçu n'en font pas partie) ; le client ne somme jamais lui-même. */
  nonAppliquees: z.number().int().min(0).default(0),
  /** UX-E13-L6 : objets créés et liens ajoutés à l'application. */
  creees: z.number().int().min(0).default(0),
  liensCrees: z.number().int().min(0).default(0),
})
export type BilanMasse = z.infer<typeof BilanMasse>

/**
 * UX-E13-L6 (§ 7.3) : une ligne **à créer** depuis une source. Champs : liste blanche de création et compléments (`COMPLEMENTS_CREATION`) ; statut, ID, auteur et date sont
 * posés par le code. `cibles` : valeurs normalisées **écrites à la confirmation**, jamais rendues au client (`vueLigneCreation`). `cree` : rempli à l'application.
 */
export const LigneCreation = z.strictObject({
  type: TypeTableau,
  feuille: z.string().max(31),
  rang: z.number().int().min(1).max(RANG_SOURCE_MAX),
  titre: z.string().max(200),
  valeurs: z.array(z.strictObject({ champ: z.string().max(60), apres: ValeurAffichee })).max(CHAMPS_LIGNE_MASSE),
  cibles: z.array(ChangementNormalise).max(CHAMPS_LIGNE_MASSE),
  alertes: z.array(SignalSaisie).max(10),
  /** ID de l'objet créé (un lot : son ID `INI-009-L1`) ; nul tant que la ligne n'est pas appliquée. Un portefeuille n'a pas d'ID d'objet : son code est dans `cibles`. */
  cree: CibleSaisie.nullable().default(null),
  bilan: BilanLigneMasse.nullable().default(null),
})
export type LigneCreation = z.infer<typeof LigneCreation>

/** Extrémité d'un lien : un objet de Cadre, ou un objet à créer par le même fichier (§ 6.3). */
export const ExtremiteLien = z.union([ObjetId, ReferenceLocale])
export type ExtremiteLien = z.infer<typeof ExtremiteLien>
/**
 * UX-E13-L6 (§ 6.4) : un lien à **ajouter** (jamais retiré), écrit par `gererLien` en dernier. `attributs` : ceux que le type de lien exige (`niveau`, `couverture`…),
 * relus de cellules prouvées, sinon le lien est écarté (`attribut_requis`).
 */
export const LigneLien = z.strictObject({
  source: ExtremiteLien,
  lien: z.enum(TYPES_LIEN),
  cible: ExtremiteLien,
  attributs: z.record(z.string().max(40), z.union([z.string().max(80), z.number(), z.null()])),
  rang: z.number().int().min(1).max(RANG_SOURCE_MAX),
  bilan: BilanLigneMasse.nullable().default(null),
})
export type LigneLien = z.infer<typeof LigneLien>

const MasseProposeeBase = z.strictObject({
  origine: OrigineMasse,
  lignes: z.array(LigneMasse).max(LIGNES_MASSE_MAX),
  /** UX-E13-L6 : objets à créer depuis une source, une section par type dans l'ordre des dépendances (§ 7.3) ; vide pour un segment et pour une source d'avant. */
  creations: z.array(LigneCreation).max(LIGNES_MASSE_MAX).default([]),
  /** UX-E13-L6 : liens à ajouter, en dernier (§ 6.4). */
  liens: z.array(LigneLien).max(LIGNES_MASSE_MAX).default([]),
  /** UX-E13-L6 : références locales résolues à l'application (`ReferenceLocale` → ID créé), rangées avec le bilan pour qu'une reprise retrouve les cibles des lots et des liens. */
  resolues: z.array(z.strictObject({ ref: ReferenceLocale, id: CibleSaisie })).max(LIGNES_MASSE_MAX).default([]),
  comptes: ComptesMasse,
  /** Alertes et infos **agrégées**, calculées sur l'état après application complète (RG-SEG-06). */
  alertes: z.array(SignalSaisie).max(10),
  infos: z.array(SignalSaisie).max(10),
  /** Lignes traitées pendant l'application (paquets de 100) : une relecture montre la progression. */
  traitees: z.number().int().min(0).max(LIGNES_MASSE_MAX).default(0),
  /** Rempli à la fin (ou à l'interruption). */
  bilan: BilanMasse.nullable().default(null),
  /** Dernier progrès de l'application (début, puis chaque paquet) : une masse `en_cours` sans progrès depuis `MASSE_SANS_PROGRES_MIN` minutes est orpheline et se reprend. */
  progresLe: Instant.nullable().default(null),
  /** L'utilisateur a demandé l'arrêt (`arreterMasse`) : l'application s'arrête à la fin du paquet en cours. */
  arretDemande: z.boolean().default(false),
})
type MasseBase = z.infer<typeof MasseProposeeBase>
type Signaler = (path: (string | number)[], message: string) => void

const comptesDe = (m: MasseBase, issue: LigneMasse['issue']): number => m.lignes.filter((l) => l.issue === issue).length

/** Invariants d'un segment : au moins une ligne, 3 champs au plus par ligne, aucun rang, jamais une raison propre à une source. */
const verifierMasseSegment = (m: MasseBase, mal: Signaler): void => {
  if (m.lignes.length === 0) mal(['lignes'], 'segment_vide')
  m.lignes.forEach((l, i) => {
    if (l.valeurs.length > CHAMPS_CONSIGNE_SEGMENT || l.cibles.length > CHAMPS_CONSIGNE_SEGMENT) mal(['lignes', i, 'valeurs'], 'trop_de_champs')
    if (l.rang !== null) mal(['lignes', i, 'rang'], 'rang_hors_source')
    if (l.raison === 'valeur_refusee' || l.raison === 'valeur_illisible') mal(['lignes', i, 'raison'], 'raison_hors_segment')
  })
}

type SourceMasseOrigine = Extract<MasseBase['origine'], { genre: 'source' }>['source']

/** Les comptes de la source sont ceux des lignes et des lignes à arbitrer (le client ne somme jamais). */
const verifierComptesSource = (m: MasseBase, source: SourceMasseOrigine, mal: Signaler): void => {
  const { comptes, aProbleme, arbitrage, depuisArbitrage } = source
  const sansObjet = aProbleme.filter((l) => l.probleme === null).length
  if (comptes.sures !== comptesDe(m, 'modifiee') || comptes.inchangees !== comptesDe(m, 'inchangee') || comptes.nonModifiables !== comptesDe(m, 'refusee')) mal(['origine', 'source', 'comptes'], 'comptes_source_incoherents')
  // Un fichier d'arbitrage redéposé : les lignes non arbitrées sont des `problemes` sans ligne rangée (rien à reproduire).
  if ((!depuisArbitrage && comptes.problemes !== aProbleme.length - sansObjet) || comptes.sansCorrespondance !== sansObjet) mal(['origine', 'source', 'comptes'], 'comptes_source_incoherents')
  if (comptes.lignesFichier !== (arbitrage === 'fichier' ? aProbleme.length : 0)) mal(['origine', 'source', 'comptes', 'lignesFichier'], 'comptes_source_incoherents')
  if (comptes.lues !== comptes.sures + comptes.aCreer + comptes.problemes + comptes.nonModifiables + comptes.inchangees + comptes.sansCorrespondance + comptes.ignorees) mal(['origine', 'source', 'comptes', 'lues'], 'comptes_source_incoherents')
  // UX-E13-L6 : les lignes à créer sont celles de `creations` ; les totaux sont les sommes des comptes par type ; le détail ne dépasse pas le compte.
  if (comptes.aCreer !== m.creations.length) mal(['origine', 'source', 'comptes', 'aCreer'], 'comptes_source_incoherents')
  if (comptes.parType.length > 0) {
    const somme = (cle: keyof ComptesSourceType): number => comptes.parType.reduce((n, t) => n + t.comptes[cle], 0)
    for (const cle of ['lues', 'sures', 'aCreer', 'problemes', 'nonModifiables', 'inchangees', 'sansCorrespondance', 'ignorees'] as const) {
      if (somme(cle) !== comptes[cle]) mal(['origine', 'source', 'comptes', 'parType'], 'comptes_par_type_incoherents')
    }
  }
  const nonReprises = source.nonReprises.reduce((n, p) => n + (p.a - p.de + 1), 0)
  if (nonReprises > comptes.nonReprises || source.ecartees.length > comptes.ecartees) mal(['origine', 'source', 'comptes'], 'comptes_source_incoherents')
}

/** Le fichier n'existe que pour un arbitrage trop gros pour le chat ; un fichier redéposé n'en produit pas un second (§ 3 étape 7). */
const verifierArbitrageSource = (source: SourceMasseOrigine, mal: Signaler): void => {
  const { comptes, arbitrage, depuisArbitrage } = source
  if (source.methode === 'cellules' && source.colonnes.length > 0) mal(['origine', 'source', 'colonnes'], 'colonnes_hors_cellules')
  if (arbitrage === 'fichier' && comptes.decisions <= SEUIL_PROBLEMES_CHAT) mal(['origine', 'source', 'arbitrage'], 'arbitrage_fichier_sous_le_seuil')
  if (arbitrage === 'chat' && comptes.decisions > SEUIL_PROBLEMES_CHAT) mal(['origine', 'source', 'arbitrage'], 'arbitrage_chat_au_dessus_du_seuil')
  if (arbitrage === 'fichier' && depuisArbitrage) mal(['origine', 'source', 'arbitrage'], 'second_fichier_interdit')
  if (arbitrage === 'fichier' && comptes.problemes + comptes.sansCorrespondance === 0) mal(['origine', 'source', 'arbitrage'], 'fichier_sans_ligne')
}

/** Invariants d'une source (L5) : un rang par ligne, comptes de la source, arbitrage. */
const verifierMasseSource = (m: MasseBase, source: SourceMasseOrigine, mal: Signaler): void => {
  m.lignes.forEach((l, i) => { if (l.rang === null) mal(['lignes', i, 'rang'], 'rang_requis_source') })
  verifierComptesSource(m, source, mal)
  verifierArbitrageSource(source, mal)
}

export const MasseProposee = MasseProposeeBase.superRefine((m, ctx) => {
  const mal: Signaler = (path, message) => ctx.addIssue({ code: 'custom', path, message })
  // Pour toute origine : les comptes sont ceux des lignes.
  if (m.comptes.lignes !== m.lignes.length) mal(['comptes', 'lignes'], 'comptes_incoherents')
  if (m.comptes.creations !== m.creations.length) mal(['comptes', 'creations'], 'comptes_incoherents')
  if (m.origine.genre === 'segment' && (m.creations.length > 0 || m.liens.length > 0)) mal(['creations'], 'creation_hors_source')
  if (m.comptes.modifiees !== comptesDe(m, 'modifiee') || m.comptes.inchangees !== comptesDe(m, 'inchangee') || m.comptes.refusees !== comptesDe(m, 'refusee')) mal(['comptes'], 'comptes_incoherents')
  if (m.origine.genre === 'segment') verifierMasseSegment(m, mal)
  if (m.origine.genre === 'source') verifierMasseSource(m, m.origine.source, mal)
})
export type MasseProposee = z.infer<typeof MasseProposee>

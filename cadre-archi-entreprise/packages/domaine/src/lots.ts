import { z } from 'zod'
import { AppId, LotIniId, type IniId } from './id.ts'
import { attributsDependance, CibleDependance, livrableAttenduManquant } from './dependances.ts'
import { err, ok, type Result } from './result.ts'
import { champsChargeLot } from './capacite.ts'
import { MontantEuros } from './montant.ts'
import type { ErreurMetier } from './erreur.ts'
import { DateIso, DureeTrimestres, Trimestre } from './temps.ts'

// Lot d'initiative : tranche livrable adressable (`INI-009-L1`, `LotIniId`), rangée dans le fichier de l'initiative (aucun fichier propre).
// Période calculée de l'initiative et de ses dates (`placementsDeInitiative`, `lots-dates.ts`, UX-E12-F02) : jamais stockée.

export const STATUTS_LOT = ['a_planifier', 'planifie', 'en_cours', 'livre', 'abandonne'] as const
export const StatutLot = z.enum(STATUTS_LOT)
export type StatutLot = z.infer<typeof StatutLot>

export const NATURES_TOUCHE_LOT = ['cree', 'modifie', 'decommissionne'] as const

/**
 * Liens portés par un lot. Le `depend_de` d'un lot partage ses attributs et sa cible avec celui de l'initiative (`dependances.ts`, ADR
 * projet « dépendances »). Valeurs par défaut : nature `fin_debut`, criticité `bloquante` (la plus visible).
 */
export const LienLot = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('touche'), cible: AppId, nature: z.enum(NATURES_TOUCHE_LOT) }),
  z.strictObject({ type: z.literal('depend_de'), cible: CibleDependance, ...attributsDependance }),
])
export type LienLot = z.infer<typeof LienLot>

/** Équipe d'un lot : texte libre court, sans référentiel d'équipes (UX-E12-F02, RG-LOT-05). */
export const EquipeLot = z.string().trim().min(1).max(60)
export type EquipeLot = z.infer<typeof EquipeLot>

export const LotInitiative = z.strictObject({
  id: LotIniId,
  titre: z.string().trim().min(1).max(200),
  statut: StatutLot,
  livrables: z.string().trim().min(1).max(2000).nullable().default(null),
  liens: z.array(LienLot).max(50).default([]),
  /** Taille en trimestres du lot ; nulle, il prend celle de l'initiative, à défaut un trimestre. */
  dureeTrimestres: DureeTrimestres.nullable().default(null),
  /** Trimestre de démarrage du lot (UX-E12-F02) ; nul : à la suite du lot précédent. Omis du fichier tant que nul. */
  demarrage: Trimestre.nullable().default(null),
  /** Équipe (texte court, facultatif) ; nulle : aucune. Omise du fichier tant que nulle. */
  equipe: EquipeLot.nullable().default(null),
  /** RG-LOT-01 : lot par défaut (« Réalisation »), un seul par initiative, posé à la création ou par la migration ; omis du fichier tant qu'il n'est pas posé. */
  parDefaut: z.literal(true).optional(),
  /** Budget du lot (UX-E40, RG-PB-04) : montant simple en euros, sans nature ni source ; nul = non budgété. Clé de l'extension Budget, omise du fichier tant que nulle. */
  budget: MontantEuros.nullable().default(null),
  /** Date de livraison (UX-E10-F03) : posée par le code au passage à `livre` ; omise du fichier tant que nulle. */
  livreLe: DateIso.nullable().default(null),
  /** Taille, charge et confiance (extension Capacité, L5-E01). */
  ...champsChargeLot,
})
export type LotInitiative = z.infer<typeof LotInitiative>

/**
 * Taille d'une initiative qui a des lots : la somme de leurs durées en trimestres (un lot sans taille compte un trimestre, un lot abandonné
 * ne compte plus). `null` sans lot : l'initiative garde alors sa propre taille (lot implicite).
 */
export const dureeDesLots = (lots: readonly Pick<LotInitiative, 'statut' | 'dureeTrimestres'>[]): number | null => {
  if (lots.length === 0) return null
  const actifs = lots.filter((l) => l.statut !== 'abandonne')
  return actifs.length === 0 ? null : actifs.reduce((somme, l) => somme + (l.dureeTrimestres ?? 1), 0)
}

/**
 * Taille de l'initiative après un changement de ses lots. Elle ne descend jamais sous la somme des lots, et peut la dépasser (le surplus est
 * un « reste à découper » que l'on remplira de lots complémentaires). Quand la somme grandit (lot ajouté ou allongé), le reste se consomme :
 * la taille ne bouge que si la somme la dépasse. Quand elle diminue, le reste est conservé : la taille suit les lots, pas davantage.
 * `null` : rien à recalculer (aucun lot actif, la taille reste celle de l'initiative).
 */
export const tailleApresChangementDeLots = (
  avant: { readonly lots: readonly Pick<LotInitiative, 'statut' | 'dureeTrimestres'>[]; readonly dureeTrimestres: number | null },
  apres: { readonly lots: readonly Pick<LotInitiative, 'statut' | 'dureeTrimestres'>[] },
): number | null => {
  const sommeAvant = dureeDesLots(avant.lots)
  const sommeApres = dureeDesLots(apres.lots)
  if (sommeApres === null) return null
  const tailleAvant = avant.dureeTrimestres ?? sommeAvant ?? sommeApres
  if (sommeAvant === null || sommeApres >= sommeAvant) return Math.max(tailleAvant, sommeApres)
  return sommeApres + Math.max(0, tailleAvant - sommeAvant)
}

/** Reste à découper : ce que la taille de l'initiative compte au-delà de la somme de ses lots (0 sans lot : le lot implicite fait toute la taille). */
export const resteADecouper = (taille: number | null, lots: readonly Pick<LotInitiative, 'statut' | 'dureeTrimestres'>[]): number => {
  const somme = dureeDesLots(lots)
  return somme === null || taille === null ? 0 : Math.max(0, taille - somme)
}

/** Initiative d'où l'on lit les lots : seuls ces champs comptent (type structurel : `Initiative` importe ce module). */
type PorteuseDeLots = { readonly id: IniId; readonly lots: readonly LotInitiative[]; readonly compteurLots: number }

// --- Cycle de vie (RG : a_planifier → planifie → en_cours → livre ; abandonne depuis tout sauf livre) ---

export const TRANSITIONS_LOT: Readonly<Record<StatutLot, readonly StatutLot[]>> = {
  a_planifier: ['planifie', 'abandonne'],
  planifie: ['en_cours', 'abandonne'],
  en_cours: ['livre', 'abandonne'],
  livre: [],
  abandonne: [],
}

export const verifierTransitionLot = (lot: Pick<LotInitiative, 'id' | 'statut'>, vers: StatutLot): Result<StatutLot, ErreurMetier> =>
  TRANSITIONS_LOT[lot.statut].includes(vers) ? ok(vers) : err({ code: 'transition_lot_interdite', lot: lot.id, de: lot.statut, vers })

/** Statuts atteignables depuis l'état actuel (le front n'affiche que ceux-là ; le serveur revalide). */
export const statutsLotAtteignables = (statut: StatutLot): readonly StatutLot[] => TRANSITIONS_LOT[statut]

/** Un lot ne se supprime qu'à `a_planifier` ou `abandonne` : sinon on l'abandonne (hypothèse prudente de l'epic). */
export const suppressionLotPermise = (lot: Pick<LotInitiative, 'statut'>): boolean => lot.statut === 'a_planifier' || lot.statut === 'abandonne'

// --- ID (RG-LOT-01) et lot implicite (RG-LOT-02) ---

/** ID du prochain lot : `<ID initiative>-L<n>`, `n` venant du compteur de l'initiative (jamais décrémenté). */
export const idLotSuivant = (initiative: Pick<PorteuseDeLots, 'id' | 'compteurLots'>): LotIniId =>
  LotIniId.parse(`${initiative.id}-L${initiative.compteurLots + 1}`)

export const numeroDeLot = (id: string): number => Number(/-L(\d+)$/.exec(id)?.[1] ?? 0)

/** Statut du lot implicite d'une initiative sans lot, dérivé de son étape (jamais stocké). */
export const statutLotImplicite = (statut: string): StatutLot => {
  switch (statut) {
    case 'en_realisation':
      return 'en_cours'
    case 'cloturee':
      return 'livre'
    case 'abandonnee':
      return 'abandonne'
    default:
      return 'a_planifier'
  }
}

/** Le premier lot transforme le lot implicite en L1 : il en reprend l'état d'exécution connu (`en_cours` si en réalisation). */
export const statutInitialLot = (initiative: { readonly statut: string; readonly lots: readonly unknown[] }): StatutLot =>
  initiative.lots.length === 0 && initiative.statut === 'en_realisation' ? 'en_cours' : 'a_planifier'

// --- Cohérence (à l'enregistrement de l'initiative) ---

const erreursLiens = (lot: PorteuseDeLots['lots'][number]): readonly ErreurMetier[] => {
  const erreurs: ErreurMetier[] = []
  const dependances = new Set<string>()
  for (const lien of lot.liens) {
    if (lien.type === 'depend_de' && lien.cible === lot.id) erreurs.push({ code: 'lien_vers_soi_meme', lien: 'depend_de', cible: lot.id })
    if (lien.type === 'depend_de' && livrableAttenduManquant(lien)) erreurs.push({ code: 'validation', chemin: 'lien.livrableAttendu', detail: 'requis' })
    const cle = `${lien.type}>${lien.cible}`
    if (dependances.has(cle)) erreurs.push({ code: 'lien_en_double', lien: lien.type, cible: lien.cible })
    dependances.add(cle)
  }
  return erreurs
}

export const erreursLots = (initiative: PorteuseDeLots): readonly ErreurMetier[] => {
  const erreurs: ErreurMetier[] = []
  const incoherent = (detail: string): void => {
    erreurs.push({ code: 'lot_incoherent', initiative: initiative.id, detail })
  }
  const vus = new Set<string>()
  let max = 0
  for (const lot of initiative.lots) {
    if (!lot.id.startsWith(`${initiative.id}-L`)) incoherent('id_hors_initiative')
    if (vus.has(lot.id)) incoherent('id_en_double')
    vus.add(lot.id)
    max = Math.max(max, numeroDeLot(lot.id))
    erreurs.push(...erreursLiens(lot))
  }
  if (initiative.compteurLots < max) incoherent('compteur_en_retard')
  return erreurs
}

// --- Alertes de lot (jamais bloquantes) ---

export const ALERTES_LOT = ['lot_hors_perimetre', 'lot_en_cours_suspendue', 'lot_avant_demarrage', 'lot_en_cours_futur'] as const
export type AlerteLot = (typeof ALERTES_LOT)[number]

/**
 * RG-REV-27 (remplace RG-LOT-03 `lot_en_cours_avant_porte_b`) : un lot passe `en_cours` hors des lots couverts par la porte B et les revues intermédiaires
 * (`horsPerimetre` vient de `lotsCouverts`, UX-E21 ; `null` : non évalué, l'alerte est inactive) ; UX-E12-F02 : un lot daté démarre avant son initiative
 * (`avantDemarrage`, `lotsAvantDemarrage`) ; LLD § 2.4 : un lot en cours d'une initiative suspendue (`lot_en_cours_suspendue`, orange). Jamais bloquantes : aucune commande ne les consulte.
 */
export const alertesLot = (
  lot: Pick<LotInitiative, 'statut'>,
  contexte: { readonly horsPerimetre: boolean | null; readonly suspendue?: boolean; readonly avantDemarrage?: boolean; readonly enCoursFutur?: boolean },
): readonly AlerteLot[] => [
  ...(lot.statut === 'en_cours' && contexte.horsPerimetre === true ? (['lot_hors_perimetre'] as const) : []),
  ...(lot.statut === 'en_cours' && contexte.suspendue === true ? (['lot_en_cours_suspendue'] as const) : []),
  ...(contexte.avantDemarrage === true ? (['lot_avant_demarrage'] as const) : []),
  // E21 : un lot `en_cours` dont la période commence dans le futur ; avertissement seulement, jamais bloquant.
  ...(lot.statut === 'en_cours' && contexte.enCoursFutur === true ? (['lot_en_cours_futur'] as const) : []),
]

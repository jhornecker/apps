import { z } from 'zod'
import { AppId, IniId } from './id.ts'
import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'

/**
 * Lot d'initiative : tranche livrable adressable (`INI-009-L1`), rangée dans le fichier de l'initiative (aucun fichier propre).
 * Distinct du `LotId` d'un lot d'import (`IMP-…`). Aucune période : elle vient du placement dans un scénario (L4-E08).
 */
export const LotIniId = z.string().regex(/^INI-\d{3,}-L[1-9]\d{0,3}$/).brand<'LOT'>()
export type LotIniId = z.infer<typeof LotIniId>

export const STATUTS_LOT = ['a_planifier', 'planifie', 'en_cours', 'livre', 'abandonne'] as const
export const StatutLot = z.enum(STATUTS_LOT)
export type StatutLot = z.infer<typeof StatutLot>

export const NATURES_DEPENDANCE = ['fin_debut', 'debut_debut', 'livrable'] as const
export const CRITICITES_DEPENDANCE = ['bloquante', 'souhaitable'] as const
export const NATURES_TOUCHE_LOT = ['cree', 'modifie', 'decommissionne'] as const

/** Cible d'une dépendance : une initiative (équivaut à son dernier lot, RG-DEP-02) ou un lot. Les décisions viendront avec L4-E07. */
export const CibleDependance = z.union([LotIniId, IniId])

/**
 * Liens portés par un lot. Schéma local au lot : L4-E02 le promouvra dans l'union `Lien` globale.
 * Valeurs par défaut : nature `fin_debut`, criticité `bloquante` (la plus visible).
 */
export const LienLot = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('touche'), cible: AppId, nature: z.enum(NATURES_TOUCHE_LOT) }),
  z.strictObject({
    type: z.literal('depend_de'),
    cible: CibleDependance,
    nature: z.enum(NATURES_DEPENDANCE).default('fin_debut'),
    criticite: z.enum(CRITICITES_DEPENDANCE).default('bloquante'),
    justification: z.string().trim().min(1).max(1000).nullable().default(null),
    livrableAttendu: z.string().trim().min(1).max(500).nullable().default(null),
  }),
])
export type LienLot = z.infer<typeof LienLot>

export const LotInitiative = z.strictObject({
  id: LotIniId,
  titre: z.string().trim().min(1).max(200),
  statut: StatutLot,
  livrables: z.string().trim().min(1).max(2000).nullable().default(null),
  liens: z.array(LienLot).max(50).default([]),
})
export type LotInitiative = z.infer<typeof LotInitiative>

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
    const dependances = new Set<string>()
    for (const lien of lot.liens) {
      if (lien.type === 'depend_de' && lien.cible === lot.id) erreurs.push({ code: 'lien_vers_soi_meme', lien: 'depend_de', cible: lot.id })
      const cle = `${lien.type}>${lien.cible}`
      if (dependances.has(cle)) erreurs.push({ code: 'lien_en_double', lien: lien.type, cible: lien.cible })
      dependances.add(cle)
    }
  }
  if (initiative.compteurLots < max) incoherent('compteur_en_retard')
  return erreurs
}

// --- Alerte RG-LOT-03 (jamais bloquante) ---

export const ALERTES_LOT = ['lot_en_cours_avant_porte_b'] as const
export type AlerteLot = (typeof ALERTES_LOT)[number]

/**
 * RG-LOT-03 : un lot passe `en_cours` alors que son initiative n'a pas franchi la porte B. `porteBFranchie` vient du cycle de validation
 * (L4-E10, `porteBAtteinte`) ; `null` : non évalué, l'alerte est inactive.
 */
export const alertesLot = (lot: Pick<LotInitiative, 'statut'>, contexte: { readonly porteBFranchie: boolean | null }): readonly AlerteLot[] =>
  lot.statut === 'en_cours' && contexte.porteBFranchie === false ? ['lot_en_cours_avant_porte_b'] : []

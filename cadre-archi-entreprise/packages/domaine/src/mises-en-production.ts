import { z } from 'zod'
import { InstanceId, LotIniId, NcId, RelIniId, type IniId } from './id.ts'
import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { DateIso } from './temps.ts'
import { Personne, personneDesignee, UrlHttps } from './objets/commun.ts'
import { ChecklistFigee, EntreeAjoutee, ligneFigeeCompacte, ReponsePoint } from './checklist-mep.ts'

// Mises en production et comité de mise en production (UX-E16, LLD `docs/lld/mises-en-production.md`) : le serveur calcule l'état des
// releases, le blocage et les gestes permis ; le front affiche tel quel. Aucune règle n'est écrite côté front.

// --- Documents de gouvernance (RG-MEP-011 à 014) ---

/**
 * `cadrage` : la note de cadrage (porte B). Elle ne concerne pas la mise en production : `TYPES_DOCUMENT_MEP` garde les trois documents du comité.
 * `pv_recette` et `retour_arriere` (UX-E37) ne comptent que par la checklist du comité, pour ne rien bloquer ni créer de NC automatique.
 * Les types vivent dans `objets/commun.ts` ; ré-export pour ne rien casser.
 */
export { TYPES_DOCUMENT_GOUVERNANCE, TypeDocumentGouvernance } from './objets/commun.ts'
export const TYPES_DOCUMENT_MEP = ['hld', 'securite', 'conformite'] as const

// `UrlHttps` vit dans `objets/commun.ts` (réutilisé par le document d'une décision, UX-E21) ; ré-export pour ne rien casser.
export { UrlHttps } from './objets/commun.ts'

/** Un document de gouvernance est un lien https OU un fichier déposé (UX-E40 : « un lien https ou un dépôt chacun »). */
export const DocumentLie = z.strictObject({
  url: UrlHttps.nullable().default(null),
  /** Fichier déposé sur la fiche (`documents/<ID>/…`), quand il n'y a pas de lien. */
  piece: z.strictObject({ nom: z.string().trim().min(1).max(255), chemin: z.string().min(1).max(512) }).optional(),
  libelle: z.string().trim().min(1).max(200),
  par: Personne,
  le: DateIso,
})
export type DocumentLie = z.infer<typeof DocumentLie>

export const DocumentsGouvernance = z.strictObject({
  cadrage: DocumentLie.nullable().default(null),
  hld: DocumentLie.nullable().default(null),
  securite: DocumentLie.nullable().default(null),
  conformite: DocumentLie.nullable().default(null),
  pv_recette: DocumentLie.nullable().default(null),
  retour_arriere: DocumentLie.nullable().default(null),
})
export type DocumentsGouvernance = z.infer<typeof DocumentsGouvernance>

/** Types de documents absents (dans l'ordre hld, sécurité, conformité) : alimente l'alerte `documents_gouvernance_manquants`, jamais bloquante. */
export const documentsManquants = (documents: DocumentsGouvernance): readonly (typeof TYPES_DOCUMENT_MEP)[number][] =>
  TYPES_DOCUMENT_MEP.filter((t) => documents[t] === null)

// --- Release (RG-MEP-021 à 024) ---

export const DECISIONS_COMITE = ['validee', 'validee_sous_reserve', 'reportee', 'rejetee'] as const
export const DecisionComite = z.enum(DECISIONS_COMITE)
export type DecisionComite = z.infer<typeof DecisionComite>

export const Passage = z.strictObject({
  seance: InstanceId,
  inscritPar: Personne,
  inscritLe: DateIso,
  decision: DecisionComite.nullable().default(null),
  decidePar: Personne.nullable().default(null),
  decideLe: DateIso.nullable().default(null),
  nc: NcId.nullable().default(null),
  /** Fiche de passage (UX-E37) : réponses point par point, entrées ajoutées en séance, lignes figées au verdict. Omis tant que vides. */
  reponses: z.array(ReponsePoint).max(60).default([]),
  ajouts: z.array(EntreeAjoutee).max(20).default([]),
  figee: ChecklistFigee.nullable().default(null),
})
export type Passage = z.infer<typeof Passage>

export const Release = z.strictObject({
  id: RelIniId,
  version: z.string().trim().min(1).max(40),
  /** Un lot de CETTE initiative ; nul : l'initiative entière. */
  lot: LotIniId.nullable().default(null),
  prevue: DateIso.nullable().default(null),
  reelle: DateIso.nullable().default(null),
  /** Heure de bascule prévue (HH:MM), facultative (même règle que l'heure d'une séance). */
  heureBascule: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().default(null),
  commentaire: z.string().trim().max(500).default(''),
  passages: z.array(Passage).max(100).default([]),
})
export type Release = z.infer<typeof Release>

/** Champs de l'initiative (UX-E16) : omis du fichier tant qu'ils sont vides (`sansMepVide`). */
export const champsMisesEnProduction = {
  documentsGouvernance: DocumentsGouvernance.prefault({}),
  releases: z.array(Release).max(200).default([]),
  /** Dernier numéro de release attribué : jamais décrémenté, un ID retiré n'est pas réutilisé. */
  compteurReleases: z.number().int().min(0).default(0),
} as const

export const ETATS_RELEASE = ['pas_inscrite', 'a_valider', ...DECISIONS_COMITE] as const
export type EtatRelease = (typeof ETATS_RELEASE)[number]

type PorteuseDePassages = { readonly passages: readonly Pick<Passage, 'seance' | 'decision'>[] }

export const dernierPassage = <P extends PorteuseDePassages['passages'][number]>(release: { readonly passages: readonly P[] }): P | undefined => release.passages.at(-1)

/** État calculé, jamais saisi (RG-MEP-023). */
export const etatRelease = (release: PorteuseDePassages): EtatRelease => {
  const p = dernierPassage(release)
  if (p === undefined) return 'pas_inscrite'
  return p.decision ?? 'a_valider'
}

/** Inscriptible (RG-MEP-032) : aucun passage, ou dernier passage reporté ; sans NC bloquante ouverte (RG-MEP-034). */
export const releaseInscriptible = (release: PorteuseDePassages, bloquee: boolean): boolean => {
  const e = etatRelease(release)
  return (e === 'pas_inscrite' || e === 'reportee') && !bloquee
}

/** Décidable : le dernier passage existe et n'est pas décidé. */
export const releaseDecidable = (release: PorteuseDePassages): boolean => etatRelease(release) === 'a_valider'

/** Le dernier passage d'une release non décidée peut être retiré (une inscription par erreur). */
export const inscriptionRetirable = releaseDecidable

/** `INI-001-R3` : le prochain numéro vient du compteur de l'initiative. */
export const idReleaseSuivant = (initiative: { readonly id: IniId; readonly compteurReleases: number }): RelIniId =>
  RelIniId.parse(`${initiative.id}-R${initiative.compteurReleases + 1}`)

export const numeroDeRelease = (id: string): number => Number(/-R(\d+)$/.exec(id)?.[1] ?? 0)

export const initiativeDeRelease = (id: RelIniId): IniId => id.slice(0, id.lastIndexOf('-R')) as IniId

/** La version est unique dans l'initiative, sans tenir compte de la casse. */
export const versionDejaUtilisee = (releases: readonly Pick<Release, 'id' | 'version'>[], version: string, sauf?: RelIniId): boolean =>
  releases.some((r) => r.id !== sauf && r.version.trim().toLowerCase() === version.trim().toLowerCase())

// --- NC du comité (RG-MEP-041 à 045) ---

type NcDuComite = { readonly id: NcId; readonly source: string; readonly bloquante: boolean; readonly statut: string }

/** Une NC du comité compte tant qu'elle n'est pas levée. */
export const ncComiteOuverte = (nc: Pick<NcDuComite, 'source' | 'statut'>): boolean => nc.source === 'comite_mep' && nc.statut !== 'levee'

/**
 * Blocage (RG-MEP-042) : la première NC `comite_mep`, bloquante et non levée, parmi celles qui concernent l'initiative (l'appelant les a
 * déjà filtrées par le lien `concerne`). `null` : rien ne bloque.
 */
export const bloqueePar = (ncsDeLInitiative: readonly NcDuComite[]): NcId | null => ncsDeLInitiative.find((n) => ncComiteOuverte(n) && n.bloquante)?.id ?? null

/** Gravité d'une NC du comité : elle suit `bloquante` (majeure) ; sinon moyenne. */
export const graviteNcComite = (bloquante: boolean): 'majeure' | 'moyenne' => (bloquante ? 'majeure' : 'moyenne')

export const NcDuRejet = z.strictObject({
  intitule: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).default(''),
  bloquante: z.boolean(),
})
export type NcDuRejet = z.infer<typeof NcDuRejet>

/** Une réserve d'une version acceptée sous réserve (UX-E37) : devient une action de la séance, suivie comme les autres. */
export const ReserveVerdict = z.strictObject({
  libelle: z.string().trim().min(1).max(300),
  responsable: personneDesignee(200),
  echeance: DateIso,
})
export type ReserveVerdict = z.infer<typeof ReserveVerdict>

export const MAX_RESERVES = 20

/**
 * Règles de la décision (RG-MEP-033) : la release est devant le comité (dernier passage non décidé) ou, `seance` donnée, son dernier passage est celui de cette séance
 * (le verdict se refait tant que la séance n'est pas close) ; le rejet exige une NC (`nc_obligatoire_au_rejet`). Une NC jointe à une autre décision est refusée.
 */
export const verifierDecision = (release: PorteuseDePassages, decision: DecisionComite, nc: unknown, seance?: InstanceId): Result<NcDuRejet | null, ErreurMetier> => {
  const refaisable = seance !== undefined && dernierPassage(release)?.seance === seance
  if (!releaseDecidable(release) && !refaisable) return err({ code: 'etat_incompatible', id: 'release', statut: etatRelease(release) })
  if (decision !== 'rejetee') return nc === undefined || nc === null ? ok(null) : err({ code: 'validation', chemin: 'nc', detail: 'inattendue' })
  if ((nc === undefined || nc === null) && refaisable && dernierPassage(release)?.decision === 'rejetee') return ok(null)
  const lue = NcDuRejet.safeParse(nc)
  return lue.success ? ok(lue.data) : err({ code: 'nc_obligatoire_au_rejet' })
}

/** Réserves du verdict : au moins une pour `validee_sous_reserve` (`reserve_obligatoire`), aucune pour les autres verdicts. */
export const verifierReserves = (decision: DecisionComite, reserves: unknown): Result<readonly ReserveVerdict[], ErreurMetier> => {
  const brutes = reserves === undefined || reserves === null ? [] : reserves
  if (decision !== 'validee_sous_reserve') return Array.isArray(brutes) && brutes.length === 0 ? ok([]) : err({ code: 'validation', chemin: 'reserves', detail: 'inattendues' })
  const lues = z.array(ReserveVerdict).max(MAX_RESERVES).safeParse(brutes)
  if (!lues.success) return err({ code: 'validation', chemin: ['reserves', ...(lues.error.issues[0]?.path ?? [])].join('.'), detail: 'valeur_invalide' })
  return lues.data.length === 0 ? err({ code: 'validation', chemin: 'reserves', detail: 'reserve_obligatoire' }) : ok(lues.data)
}

// --- Cohérence (à l'enregistrement de l'initiative) ---

export const erreursReleases = (initiative: { readonly id: IniId; readonly lots: readonly { readonly id: string }[]; readonly releases: readonly Release[]; readonly compteurReleases: number }): readonly ErreurMetier[] => {
  const erreurs: ErreurMetier[] = []
  const incoherent = (detail: string): void => {
    erreurs.push({ code: 'validation', chemin: 'releases', detail })
  }
  const vus = new Set<string>()
  const versions = new Set<string>()
  let max = 0
  for (const r of initiative.releases) {
    if (!r.id.startsWith(`${initiative.id}-R`)) incoherent('id_hors_initiative')
    if (vus.has(r.id)) incoherent('id_en_double')
    vus.add(r.id)
    max = Math.max(max, numeroDeRelease(r.id))
    const v = r.version.trim().toLowerCase()
    if (versions.has(v)) incoherent('version_en_double')
    versions.add(v)
    if (r.lot !== null && !initiative.lots.some((l) => l.id === r.lot)) incoherent('lot_inconnu')
    r.passages.forEach((p, i) => {
      if (p.decision === null && i < r.passages.length - 1) incoherent('passage_sans_decision')
      if (p.decision === null && (p.decidePar !== null || p.decideLe !== null)) incoherent('decision_incomplete')
    })
  }
  if (initiative.compteurReleases < max) incoherent('compteur_en_retard')
  return erreurs
}

// --- Écriture des fichiers (aucune migration) ---

/** Retire d'une initiative les champs MEP vides, et d'une NC `bloquante` fausse, `motif` et `release` nuls : un fichier d'avant se relit sans changement. */
export const sansMepVide = (entete: Record<string, unknown>): Record<string, unknown> => {
  const retire = (o: object, omettre: (k: string, v: unknown) => boolean): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([k, v]) => !omettre(k, v)))
  if (entete['type'] === 'nc') return retire(entete, (k, v) => (k === 'bloquante' && v === false) || ((k === 'motif' || k === 'release') && v === null))
  if (entete['type'] !== 'initiative') return entete
  const garde = retire(entete, (k, v) => (k === 'compteurReleases' && v === 0) || (k === 'releases' && Array.isArray(v) && v.length === 0))
  const docs = garde['documentsGouvernance']
  if (docs !== null && typeof docs === 'object') {
    const compact = retire(docs, (_k, v) => v === null)
    if (Object.keys(compact).length === 0) delete garde['documentsGouvernance']
    else garde['documentsGouvernance'] = compact
  }
  if (Array.isArray(garde['releases'])) {
    garde['releases'] = garde['releases'].map((r: unknown) => {
      if (r === null || typeof r !== 'object') return r
      const sansNuls = retire(r, (k, v) => (k === 'prevue' || k === 'reelle' || k === 'lot' || k === 'heureBascule') && v === null)
      if (sansNuls['commentaire'] === '') delete sansNuls['commentaire']
      if (Array.isArray(sansNuls['passages'])) {
        const passages: unknown[] = sansNuls['passages'].map((p: unknown) => {
          if (p === null || typeof p !== 'object') return p
          const compact = retire(p, (k, v) => v === null || ((k === 'reponses' || k === 'ajouts') && Array.isArray(v) && v.length === 0))
          const figee = compact['figee']
          if (figee !== null && typeof figee === 'object' && 'lignes' in figee && Array.isArray(figee.lignes)) {
            compact['figee'] = { ...figee, lignes: figee.lignes.map((l: unknown) => (l !== null && typeof l === 'object' ? ligneFigeeCompacte({ ...l }) : l)) }
          }
          return compact
        })
        if (passages.length === 0) delete sansNuls['passages']
        else sansNuls['passages'] = passages
      }
      return sansNuls
    })
  }
  return garde
}

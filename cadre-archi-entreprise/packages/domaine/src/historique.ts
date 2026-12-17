import { z } from 'zod'
import { ClicheId, ObjetId } from './id.ts'
import { CodeParametre } from './codes.ts'
import { Personne } from './objets/commun.ts'
import { Instant } from './temps.ts'
import { comparerIds } from './ordre-ids.ts'
import type { Objet } from './objets/index.ts'
import { comparerCodes } from './ordre-ids.ts'

// Historique par objet et de la campagne (UX-E04-F03). Pas de second journal : l'historique du dépôt reste la seule trace,
// « champ, avant → après » est calculé par différence de versions successives. Les règles (RG-HIS-01 à 05) suivent ces schémas.

/** Nom du use case qui a écrit (`definirSousEnveloppes`, `restaurerSnapshot`…) : code neutre, libellé dans `locales/fr`. */
export const ActionModification = z.string().regex(/^[a-z][A-Za-z]{2,60}$/)
export type ActionModification = z.infer<typeof ActionModification>

/** Use cases de l'extension Budget qui posent une note d'écriture (`acterReduction` reste pour lire les notes écrites avant L6, L6-1) : sans l'extension, la note qui les nomme n'existe pas. Chacun a son libellé dans `locales/fr` (un test l'exige). */
export const ACTIONS_BUDGET: readonly string[] = [
  'restaurerSnapshot', 'prendreSnapshot', 'acterSnapshot', 'definirSousEnveloppes', 'definirRunInitiative', 'definirDemarrage', 'definirStatutBudget', 'definirTransversesInitiative',
  'arbitrerInitiatives', 'retenirInitiative', 'definirEtalement', 'acterReduction', 'acterAjustement', 'definirAnnotationArbitrage',
  'appliquerLissageCampagne', 'ouvrirExerciceSuivant',
  // Campagnes de l'exercice et retenue par campagne (UX-E04-F11, F12). `restaurerSnapshot` reste pour lire l'historique écrit avant le retrait (RV33).
  'ouvrirCampagne', 'ajouterPortefeuilleACampagne', 'modifierCampagne', 'annulerOuvertureCampagne', 'rouvrirCampagne', 'retenirDansCampagne', 'retirerDeCampagne', 'reprendreEngagees',
  // Reste à faire (UX-E04-F14).
  'reviserResteAFaire',
  // Consommé réel et modulation (UX-E36).
  'releverConsomme', 'modulerTrimestres', 'retirerRallonge', 'retirerDemande', 'reporterPoint',
  // Clôture de campagne et de l'exercice (UX-E04-F15).
  'cloturerCampagne', 'cloturerExercice',
  // Libère un exercice figé par la conversion des TJM (UX-E34).
  'heriterTjmExercice',
]

/** Canal d'une saisie : l'assistant (UX-E13-L1) ou le serveur MCP (lot d'écriture) ; nul = saisie à la main. */
export const CanalSaisie = z.enum(['assistant', 'mcp'])
export type CanalSaisie = z.infer<typeof CanalSaisie>
/** Repère d'une saisie de l'assistant : la conversation et sa proposition. Plusieurs écritures d'une même saisie le partagent (RG-TRC-05). */
/** Repère d'une saisie : une proposition du chat (`CNV-….PRO-n`) ou un lot d'écriture (`LOT-n`, canal `mcp`). */
export const RepereSaisie = z.string().regex(/^(?:CNV-[0-9a-f]{12}\.PRO-\d{1,3}|LOT-\d{1,6})$/)
export type RepereSaisie = z.infer<typeof RepereSaisie>

/**
 * Genre de la source d'une saisie de l'assistant (UX-E13-L3, F06, F07) : texte collé dans le chat, document déposé, ou réponses de la
 * Qualification d'une initiative. Défini ici (l'historique ne dépend pas de la conversation) ; la conversation l'importe.
 */
export const GenreSource = z.enum(['texte_colle', 'document', 'qualification'])
export type GenreSource = z.infer<typeof GenreSource>

/**
 * RG-SRC-07, RG-SRC-10 : l'historique ne garde que le **nom** de la source, jamais son texte. Posée par le code (`tracerSaisie`) ; nul : l'écriture
 * ne vient pas d'une source. `nom` : nom assaini du fichier ; nul pour le texte collé et la Qualification.
 */
export const SourceNote = z.strictObject({ genre: GenreSource, nom: z.string().max(120).nullable() })
export type SourceNote = z.infer<typeof SourceNote>

/** Note d'une écriture, rangée avec la version archivée par l'écriture (jamais dans le fichier de l'objet, jamais fournie par le client). */
export const NoteModification = z.strictObject({
  action: ActionModification,
  /** Motif saisi (réduction F06, restauration…) ; rendu comme texte. */
  motif: z.string().trim().min(1).max(500).nullable().default(null),
  /** Snapshot restauré, quand l'écriture vient d'une restauration (F04). */
  snapshot: ClicheId.nullable().default(null),
  /** Posé par le code du chat seulement (`tracerSaisie`), jamais par le client ni par le modèle. Nul : saisie à la main. */
  canal: CanalSaisie.nullable().default(null),
  saisie: RepereSaisie.nullable().default(null),
  /** Source de la saisie (UX-E13-L3) : posée par le code seulement, omise du compagnon tant qu'elle est nulle ; une note d'avant se relit `null`. */
  source: SourceNote.nullable().default(null),
})
export type NoteModification = z.infer<typeof NoteModification>

/** Valeur affichable d'un champ : scalaire (RG-HIS-03). */
export const ValeurHistorique = z.union([z.number(), z.string(), z.boolean(), z.null()])
export type ValeurHistorique = z.infer<typeof ValeurHistorique>

export const ChangementChamp = z.strictObject({
  /** Clé camelCase du schéma (`coutTotalAlloue`, `enveloppe`…). */
  champ: z.string().min(1).max(60),
  /** Ligne d'un tableau à code : portefeuille ou fonction transverse ; nul pour un champ simple. */
  cle: CodeParametre.nullable(),
  avant: ValeurHistorique,
  apres: ValeurHistorique,
})
export type ChangementChamp = z.infer<typeof ChangementChamp>

export const TypeSuivi = z.enum(['initiative', 'exercice'])
export type TypeSuivi = z.infer<typeof TypeSuivi>

export const LigneHistorique = z.strictObject({
  instant: Instant,
  auteur: Personne,
  horsApplication: z.boolean(),
  objet: ObjetId,
  typeObjet: TypeSuivi,
  ...ChangementChamp.shape,
  note: NoteModification.nullable(),
})
export type LigneHistorique = z.infer<typeof LigneHistorique>

/** Champs suivis par l'historique de la campagne (V3-6). */
export const CHAMPS_SUIVIS = {
  initiative: ['priorite', 'statutBudget', 'sousEnveloppes', 'coutTotalAlloue', 'run', 'demarrage', 'dureeTrimestres', 'etalement', 'transversesPct', 'annotationArbitrage', 'campagneRetenue', 'resteAFaire', 'consomme', 'modulation'],
  exercice: [
    'statut', 'enveloppe', 'enveloppeLignes', 'ventilation', 'fraisStructure', 'runExistant', 'tjmFige', 'joursProductifsEtpAn', 'accompagnementExternePct',
    'plafondMonteeChargePct', 'coutIntegrationEtpJours', 'debutMois', 'portefeuilles', 'transverses', 'reprise', 'campagnes',
  ],
} as const

// --- Règles (RG-HIS-01 à 05) : fonctions pures, déterministes ---

/** Une écriture d'un objet : de la version `avant` (archivée) au contenu suivant `apres` (version suivante ou courante). */
export type TransitionObjet = {
  readonly instant: string
  readonly auteur: string
  readonly horsApplication: boolean
  readonly note: NoteModification | null
  readonly avant: Objet
  readonly apres: Objet
}

/** Version archivée telle que le dépôt la décrit (`Version` du port) : seuls les champs utiles à la transition. */
export type VersionTransition = {
  readonly date: string
  readonly auteur: string
  readonly horsApplication: boolean
  readonly note: NoteModification | null
}

/**
 * RG-HIS-01 : une version archivée `v_k` (nommée à l'instant et à l'auteur de l'écriture qui l'a remplacée) et le contenu suivant
 * forment **une transition** : instant, auteur et note de `v_k`. L'assemblage (lecture des versions) est fait par l'application.
 */
export const transitionDe = (version: VersionTransition, contenuK: Objet, contenuSuivant: Objet): TransitionObjet => ({
  instant: version.date,
  auteur: version.auteur,
  horsApplication: version.horsApplication,
  note: version.horsApplication ? null : version.note,
  avant: contenuK,
  apres: contenuSuivant,
})

const memeValeur = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
const lire = (o: object, cle: string): unknown => (o as Record<string, unknown>)[cle]
const estObjet = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)
const scalaire = (v: unknown): v is number | string | boolean => typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean'

const sommeMontants = (valeur: unknown): number =>
  Array.isArray(valeur) ? valeur.reduce((somme: number, s: unknown) => somme + (estObjet(s) && typeof s['montant'] === 'number' ? s['montant'] : 0), 0) : 0

/** UX-E04-F21 : des lignes d'enveloppe se résument par le montant de chaque nature (`capex:1000,opex:500`), nul sans ligne ; le total est suivi par `enveloppe`. */
const resumerEnveloppeLignes = (valeur: unknown): ValeurHistorique => {
  if (!Array.isArray(valeur) || valeur.length === 0) return null
  const parNature = (nature: string): number => valeur.reduce((t: number, l: unknown) => t + (estObjet(l) && l['nature'] === nature && typeof l['montant'] === 'number' ? l['montant'] : 0), 0)
  return (['capex', 'opex'] as const).filter((n) => valeur.some((l: unknown) => estObjet(l) && l['nature'] === n)).map((n) => `${n}:${String(parNature(n))}`).join(',')
}

/**
 * Champs composés résumés par **un** de leurs membres : `etalement` par `build`, `run` par `annuel`, une revue du reste à faire (UX-E04-F14) par son trimestre
 * d'arrêt, une clôture de campagne (UX-E04-F15) par la décision qui l'acte.
 */
const MEMBRE_RESUME: ReadonlyMap<string, readonly [string, 'number' | 'string']> = new Map([
  ['etalement', ['build', 'number']], ['resteAFaire', ['arrete', 'string']], ['cloture', ['decision', 'string']], ['run', ['annuel', 'number']],
  // UX-E34 : la photo des TJM d'un exercice est résumée par sa raison (`cloture` ou `conversion`), jamais en objet brut.
  ['tjmFige', ['raison', 'string']],
])

const membreResume = (valeur: unknown, cle: string, type: 'number' | 'string'): number | string | null => {
  const v = estObjet(valeur) ? valeur[cle] : undefined
  if (type === 'number') return typeof v === 'number' ? v : null
  return typeof v === 'string' ? v : null
}

/**
 * RG-HIS-03 : résumé scalaire d'un champ composé. `sousEnveloppes` → Σ `montant` (0 si vide) ; `etalement` → `build` ou `null` ;
 * `run` → `annuel` ou `null` ; liste de codes (portefeuilles d'une campagne) → codes triés, séparés par des virgules ; nombre, chaîne, booléen, `null` tels
 * quels ; tout autre objet ou tableau → `null` (jamais d'objet brut).
 */
export const resumerValeur = (champ: string, valeur: unknown): ValeurHistorique => {
  if (champ === 'sousEnveloppes') return sommeMontants(valeur)
  if (champ === 'enveloppeLignes') return resumerEnveloppeLignes(valeur)
  const membre = MEMBRE_RESUME.get(champ)
  if (membre !== undefined) return membreResume(valeur, membre[0], membre[1])
  // Liste de codes, de textes ou de personnes désignées (membres d'une instance : texte libre ou `{ annuaire: id }`, rendu par l'identifiant).
  if (Array.isArray(valeur) && valeur.every((v) => typeof v === 'string' || (estObjet(v) && Object.keys(v).length === 1 && typeof v['annuaire'] === 'string'))) {
    const refs = valeur.map((v) => (typeof v === 'string' ? v : String((v as Record<string, unknown>)['annuaire'])))
    return refs.length === 0 ? null : refs.toSorted(comparerCodes).join(',')
  }
  // Personne désignée par l'annuaire (`{ annuaire: id }`) : son identifiant, que l'écran remplace par le nom (LLD annuaire-partout-suite § 2.1).
  if (estObjet(valeur) && Object.keys(valeur).length === 1 && typeof valeur['annuaire'] === 'string') return valeur['annuaire']
  return scalaire(valeur) ? valeur : null
}

/** Sous-champs dépliés par code, dans l'ordre d'affichage. */
const SOUS_CHAMPS_PAR_CODE = {
  portefeuilles: { cle: 'portefeuille', sous: ['enveloppe', 'enveloppeLignes', 'tj'] },
  transverses: { cle: 'code', sous: ['libelle', 'pourcentage', 'capaciteEtp', 'active'] },
  /** UX-E04-F11 : une campagne par période ; ouverte : `avant: null`, annulée : `apres: null`. */
  campagnes: { cle: 'periode', sous: ['etat', 'portefeuilles', 'cloture'] },
} as const

const parCode = (valeur: unknown, cle: string): Map<string, Record<string, unknown>> => {
  const m = new Map<string, Record<string, unknown>>()
  if (!Array.isArray(valeur)) return m
  for (const ligne of valeur) if (estObjet(ligne) && typeof ligne[cle] === 'string') m.set(ligne[cle], ligne)
  return m
}
const triCodes = (codes: Iterable<string>): string[] => [...new Set(codes)].toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0))

/** Changements d'un champ déplié par code (`portefeuilles`, `transverses`, `campagnes`) : une ligne par code et par sous-champ qui diffère. */
const changementsParCode = (champ: keyof typeof SOUS_CHAMPS_PAR_CODE, avant: unknown, apres: unknown): ChangementChamp[] => {
  const { cle, sous } = SOUS_CHAMPS_PAR_CODE[champ]
  const a = parCode(avant, cle)
  const b = parCode(apres, cle)
  const lignes: ChangementChamp[] = []
  for (const code of triCodes([...a.keys(), ...b.keys()])) {
    for (const champSous of sous) {
      const va = resumerValeur(champSous, a.get(code)?.[champSous] ?? null)
      const vb = resumerValeur(champSous, b.get(code)?.[champSous] ?? null)
      if (va !== vb) lignes.push({ champ: champSous, cle: code, avant: va, apres: vb })
    }
  }
  return lignes
}

/** Changements de `transversesPct` : une ligne par code dont le pourcentage diffère. */
const changementsTransversesPct = (champ: string, avant: unknown, apres: unknown): ChangementChamp[] => {
  const a = estObjet(avant) ? avant : {}
  const b = estObjet(apres) ? apres : {}
  return triCodes([...Object.keys(a), ...Object.keys(b)]).flatMap((code) => {
    const va = resumerValeur(champ, a[code] ?? null)
    const vb = resumerValeur(champ, b[code] ?? null)
    return va === vb ? [] : [{ champ, cle: code, avant: va, apres: vb }]
  })
}

/** Changements d'**un** champ : déplié par code pour `portefeuilles`, `transverses` et `transversesPct`, résumé sinon (RG-HIS-02, RG-HIS-03). */
const changementsChamp = (champ: string, avant: unknown, apres: unknown, tableaux: boolean): ChangementChamp[] => {
  if (memeValeur(avant, apres)) return []
  if (champ === 'portefeuilles' || champ === 'transverses' || champ === 'campagnes') return changementsParCode(champ, avant, apres)
  if (champ === 'transversesPct') return changementsTransversesPct(champ, avant, apres)
  const resume = (v: unknown): ValeurHistorique => (tableaux && Array.isArray(v) && champ !== 'sousEnveloppes' && champ !== 'enveloppeLignes' ? v.length : resumerValeur(champ, v))
  return [{ champ, cle: null, avant: resume(avant), apres: resume(apres) }]
}

/**
 * RG-HIS-02 : pour `initiative` et `exercice`, les champs de `CHAMPS_SUIVIS` dont la valeur diffère (égalité JSON) ; `portefeuilles`,
 * `transverses` et `transversesPct` sont **dépliés par code** (une ligne par code et par sous-champ ; ligne ajoutée : `avant: null`,
 * retirée : `apres: null` ; les sous-champs nuls des deux côtés ne font pas de ligne). Ordre : celui de `CHAMPS_SUIVIS`, puis code.
 */
export const changementsSuivis = (type: TypeSuivi, avant: object, apres: object): ChangementChamp[] =>
  CHAMPS_SUIVIS[type].flatMap((champ) => changementsChamp(champ, lire(avant, champ), lire(apres, champ), false))

export type FiltreHistorique = {
  /** Instant exclu : seules les lignes postérieures. */
  readonly depuis?: string | undefined
  readonly objet?: string | undefined
  readonly auteur?: string | undefined
}

/**
 * RG-HIS-04 : RG-HIS-02 sur chaque transition d'un objet suivi (initiative, exercice). Filtre facultatif (`depuis` exclu, `objet`,
 * `auteur`). Tri : instant décroissant, puis ID d'objet, puis transition la plus récente d'abord, puis ordre des champs.
 */
export const lignesHistorique = (transitions: readonly TransitionObjet[], filtre: FiltreHistorique = {}): LigneHistorique[] => {
  const lignes: { ligne: LigneHistorique; rang: number; ordre: number }[] = []
  transitions.forEach((t, rang) => {
    const type = t.apres.type
    if (type !== 'initiative' && type !== 'exercice') return
    if (filtre.objet !== undefined && t.apres.id !== filtre.objet) return
    if (filtre.auteur !== undefined && t.auteur !== filtre.auteur) return
    if (filtre.depuis !== undefined && !(t.instant > filtre.depuis)) return
    changementsSuivis(type, t.avant, t.apres).forEach((c, ordre) => {
      lignes.push({ ligne: { instant: t.instant, auteur: t.auteur, horsApplication: t.horsApplication, objet: t.apres.id, typeObjet: type, ...c, note: t.note }, rang, ordre })
    })
  })
  return lignes
    .toSorted((x, y) => {
      if (x.ligne.instant !== y.ligne.instant) return x.ligne.instant < y.ligne.instant ? 1 : -1
      const id = comparerIds(x.ligne.objet, y.ligne.objet)
      if (id !== 0) return id
      return x.rang !== y.rang ? y.rang - x.rang : x.ordre - y.ordre
    })
    .map((l) => l.ligne)
}

/** Clés de l'en-tête qui ne sont jamais des modifications (RG-HIS-05). */
const CLES_IGNOREES = ['modifieLe', 'modifiePar', 'corps']

/**
 * RG-HIS-05 : pour l'onglet Historique de **toute** fiche, les champs de l'en-tête qui diffèrent (sans `modifieLe`, `modifiePar`,
 * `corps`), valeurs par RG-HIS-03 ; les tableaux non dépliés (liens, commentaires…) sont résumés par leur nombre d'éléments ;
 * `corpsModifie` à part. Ordre : celui des clés de la version `apres`, puis celles qui n'y sont plus.
 */
export const changementsEntete = (avant: Objet, apres: Objet): { readonly changements: ChangementChamp[]; readonly corpsModifie: boolean } => {
  const cles = [...new Set([...Object.keys(apres), ...Object.keys(avant)])].filter((c) => !CLES_IGNOREES.includes(c))
  return {
    changements: cles.flatMap((champ) => changementsChamp(champ, lire(avant, champ), lire(apres, champ), true)),
    corpsModifie: avant.corps !== apres.corps,
  }
}

import { z } from 'zod'
import { LotIniId, ObjetId, type TypeObjet } from './id.ts'
import { CHAMPS_CAPACITE, CHAMPS_MODIFIABLES } from './modifiable.ts'
import { NatureValeur, schemaJsonDuType } from './objets/index.ts'
import { PRIORITES } from './priorisation.ts'
import { StatutBudget } from './budget.ts'
import { STATUTS_LOT } from './lots.ts'

/**
 * Catalogue des champs que l'assistant saisit (UX-E13-L1, RG-MOD-01) : la **seule** description de ce que le chat peut modifier, par type.
 * Donnée partagée par le chat, l'API et les fixtures du front. Les champs de `modifierObjet` sont dérivés de `CHAMPS_MODIFIABLES` et des
 * schémas zod des types : aucune liste n'est recopiée.
 */

/** Types que l'assistant saisit en L1 (EPIC : objets concernés) ; `lot` = lot d'une initiative. Exercice, technologie, évaluation : hors périmètre. */
export const TYPES_SAISIE = ['initiative', 'lot', 'application', 'decision', 'nc', 'capacite', 'regle', 'enjeu', 'gap', 'instance'] as const
export const TypeSaisie = z.enum(TYPES_SAISIE)
export type TypeSaisie = z.infer<typeof TypeSaisie>

/** Un objet du référentiel ou un lot d'initiative (`INI-009-L1`). */
export const CibleSaisie = z.union([ObjetId, LotIniId])
export type CibleSaisie = z.infer<typeof CibleSaisie>

/** Commandes existantes par lesquelles passe toute saisie de l'assistant : code = nom de l'action de la matrice et du use case. */
export const COMMANDES_SAISIE = [
  'modifierObjet', 'modifierRegle', 'mettreAJourApplication',
  'definirPriorite', 'noterValeur',
  'definirSousEnveloppes', 'definirRunInitiative', 'definirDemarrage', 'definirStatutBudget',
  'chiffrerInitiative', 'enregistrerLots',
  'changerStatut', 'modifierLot', 'changerStatutLot',
  'definirTransversesInitiative', 'modulerTrimestres',
] as const
export const CommandeSaisie = z.enum(COMMANDES_SAISIE)
export type CommandeSaisie = z.infer<typeof CommandeSaisie>

/** Ordre d'application d'une consigne à plusieurs commandes (RG-MOD-09) : statut en dernier, budget avant le statut budget. */
export const ORDRE_COMMANDES: readonly CommandeSaisie[] = [
  'modifierObjet', 'modifierRegle', 'mettreAJourApplication', 'modifierLot', 'definirDemarrage', 'definirPriorite', 'noterValeur',
  'definirSousEnveloppes', 'definirRunInitiative', 'chiffrerInitiative', 'enregistrerLots', 'definirTransversesInitiative', 'modulerTrimestres', 'definirStatutBudget', 'changerStatutLot', 'changerStatut',
]

/** Forme de la valeur attendue : décide de la normalisation et de l'affichage (`ValeurAffichee`). */
export const GenreSaisie = z.enum([
  'texte', 'texte_long', 'code', 'code_parametre', 'nombre', 'montant', 'trimestre', 'date', 'liste_textes',
  'sous_enveloppes', 'run', 'lots', 'note_valeur', 'note_taille', 'statut', 'reference', 'pourcentages', 'repartition',
])
export type GenreSaisie = z.infer<typeof GenreSaisie>

/** Ambiguïtés connues (RG-MOD-05) : le code refuse la proposition tant qu'elles ne sont pas levées (`precision_requise`). */
export const AMBIGUITES_SAISIE = [
  'source_sous_enveloppe', // capex ou opex de projet : interne (régie) ou externe (forfait, centre de services) ?
  'nature_sous_enveloppe', // capex ou opex ?
  'ajout_ou_remplacement', // l'initiative a déjà des sous-enveloppes : ajouter cette ligne ou remplacer le chiffrage ?
  'opex_projet_ou_run', // « opex » : sous-enveloppe opex du projet, ou run annuel après livraison ? (portée par les deux champs)
  'note_faible', // « faible » sur une échelle de notes 1-5 : 1 ou 2 ? (H2 : faible = 1-2, moyenne = 3, forte = 4-5)
  'note_forte', // « forte » : 4 ou 5 ?
  'perimetre_budget', // UX-E13-L4 : « les budgets » = sous-enveloppes capex, sous-enveloppes opex, ou run annuel ? (RG-SEG-09, masse seulement)
] as const
export const AmbiguiteSaisie = z.enum(AMBIGUITES_SAISIE)
export type AmbiguiteSaisie = z.infer<typeof AmbiguiteSaisie>

export const ChampSaisie = z.strictObject({
  champ: z.string().regex(/^[a-z][A-Za-z]{1,40}$/),
  commande: CommandeSaisie,
  genre: GenreSaisie,
  /** Codes permis d'un genre `code` ; `null` pour les autres genres. */
  valeurs: z.array(z.string()).nullable(),
  /** Liste paramétrable (`code_parametre`) : lue au paramétrage, jamais figée ici. */
  parametre: z.enum(['portefeuilles', 'origines']).nullable(),
  /** Extension qui fait exister le champ ; sans elle, le champ n'existe pas pour le modèle (« aucune trace »). */
  extension: z.enum(['budget', 'capacite']).nullable(),
  ambiguites: z.array(AmbiguiteSaisie),
})
export type ChampSaisie = z.infer<typeof ChampSaisie>

// --- Construction ------------------------------------------------------------------------------------------------

const champ = (c: Pick<ChampSaisie, 'champ' | 'commande' | 'genre'> & Partial<Omit<ChampSaisie, 'champ' | 'commande' | 'genre'>>): ChampSaisie => ({
  valeurs: null, parametre: null, extension: null, ambiguites: [], ...c,
})

const TEXTES_LONGS: ReadonlySet<string> = new Set(['corps', 'critere', 'etatActuel', 'etatCible', 'timeJustification'])
const LISTES_TEXTES: ReadonlySet<string> = new Set(['tags', 'membres', 'stack', 'applicabilite'])
const CHAMPS_CAPACITE_SET: ReadonlySet<string> = new Set(CHAMPS_CAPACITE)

type PropJson = { type?: string; enum?: string[]; pattern?: string; anyOf?: PropJson[]; items?: unknown }

/** Propriété du schéma JSON sans son `null` (`anyOf: [x, null]`). */
const sansNull = (p: PropJson): PropJson => (p.anyOf === undefined ? p : (p.anyOf.find((x) => x.type !== 'null') ?? p))

/** Genre, valeurs et paramètre d'un champ de `modifierObjet`, lus dans le schéma zod du type (comme `decrireType`). */
const depuisSchema = (type: TypeObjet, nom: string, commande: CommandeSaisie): ChampSaisie => {
  const proprietes = (schemaJsonDuType(type) as { properties?: Record<string, PropJson> }).properties ?? {}
  const p = sansNull(proprietes[nom] ?? {})
  const extension = CHAMPS_CAPACITE_SET.has(nom) ? 'capacite' : null
  if (TEXTES_LONGS.has(nom)) return champ({ champ: nom, commande, genre: 'texte_long', extension })
  if (LISTES_TEXTES.has(nom) || p.type === 'array') return champ({ champ: nom, commande, genre: 'liste_textes', extension })
  if (p.enum !== undefined) return champ({ champ: nom, commande, genre: 'code', valeurs: [...p.enum], extension })
  if (p.type === 'integer' || p.type === 'number') return champ({ champ: nom, commande, genre: 'nombre', extension })
  if (p.pattern === '^\\d{4}-T[1-4]$') return champ({ champ: nom, commande, genre: 'trimestre', extension })
  if (p.pattern === '^\\d{4}-\\d{2}-\\d{2}$') return champ({ champ: nom, commande, genre: 'date', extension })
  if (p.pattern === '^[a-z][a-z0-9_]{0,39}$' && (nom === 'portefeuille' || nom === 'origine')) {
    return champ({ champ: nom, commande, genre: 'code_parametre', parametre: nom === 'portefeuille' ? 'portefeuilles' : 'origines', extension })
  }
  return champ({ champ: nom, commande, genre: 'texte', extension })
}

const COMMANDE_PAR_TYPE: Readonly<Record<Exclude<TypeSaisie, 'lot'>, CommandeSaisie>> = {
  initiative: 'modifierObjet', decision: 'modifierObjet', gap: 'modifierObjet', enjeu: 'modifierObjet', capacite: 'modifierObjet', nc: 'modifierObjet', instance: 'modifierObjet',
  regle: 'modifierRegle', application: 'mettreAJourApplication',
}

const statut = champ({ champ: 'statut', commande: 'changerStatut', genre: 'statut' })

/** Champs dédiés de l'initiative : priorité, valeur, budget, démarrage, statut budget. */
const CHAMPS_DEDIES_INITIATIVE: readonly ChampSaisie[] = [
  champ({ champ: 'priorite', commande: 'definirPriorite', genre: 'code', valeurs: [...PRIORITES] }),
  champ({ champ: 'valeurMetier', commande: 'noterValeur', genre: 'note_valeur', ambiguites: ['note_faible', 'note_forte'] }),
  champ({ champ: 'urgence', commande: 'noterValeur', genre: 'note_valeur', ambiguites: ['note_faible', 'note_forte'] }),
  champ({ champ: 'reductionRisque', commande: 'noterValeur', genre: 'note_valeur', ambiguites: ['note_faible', 'note_forte'] }),
  champ({ champ: 'effetLevier', commande: 'noterValeur', genre: 'note_valeur', ambiguites: ['note_faible', 'note_forte'] }),
  champ({ champ: 'taille', commande: 'noterValeur', genre: 'note_taille' }),
  champ({ champ: 'natureValeur', commande: 'noterValeur', genre: 'code', valeurs: [...NatureValeur.options] }),
  champ({ champ: 'valeurAttendue', commande: 'noterValeur', genre: 'texte_long' }),
  champ({
    champ: 'sousEnveloppes', commande: 'definirSousEnveloppes', genre: 'sous_enveloppes', extension: 'budget',
    ambiguites: ['source_sous_enveloppe', 'nature_sous_enveloppe', 'ajout_ou_remplacement', 'opex_projet_ou_run'],
  }),
  champ({ champ: 'run', commande: 'definirRunInitiative', genre: 'run', extension: 'budget', ambiguites: ['opex_projet_ou_run'] }),
  champ({ champ: 'demarrage', commande: 'definirDemarrage', genre: 'trimestre' }),
  // Création par l'assistant (18 déc.) : le build en une somme (chiffrage de la porte A) et les lots du planning, par les commandes des wizards.
  champ({ champ: 'build', commande: 'chiffrerInitiative', genre: 'montant', extension: 'budget' }),
  champ({ champ: 'lots', commande: 'enregistrerLots', genre: 'lots' }),
  champ({ champ: 'statutBudget', commande: 'definirStatutBudget', genre: 'code', valeurs: [...StatutBudget.options], extension: 'budget' }),
  // Excel libre (porteur, 17 déc.) : pourcentages transverses propres à l'initiative et répartition du prévu par trimestre.
  champ({ champ: 'transversesPct', commande: 'definirTransversesInitiative', genre: 'pourcentages', extension: 'budget' }),
  champ({ champ: 'modulation', commande: 'modulerTrimestres', genre: 'repartition', extension: 'budget' }),
]

const CHAMPS_LOT: readonly ChampSaisie[] = [
  champ({ champ: 'titre', commande: 'modifierLot', genre: 'texte' }),
  champ({ champ: 'livrables', commande: 'modifierLot', genre: 'texte_long' }),
  champ({ champ: 'dureeTrimestres', commande: 'modifierLot', genre: 'nombre' }),
  champ({ champ: 'demarrage', commande: 'modifierLot', genre: 'trimestre' }),
  champ({ champ: 'equipe', commande: 'modifierLot', genre: 'texte' }),
  champ({ champ: 'statut', commande: 'changerStatutLot', genre: 'code', valeurs: [...STATUTS_LOT] }),
]

const champsObjet = (type: Exclude<TypeSaisie, 'lot'>): readonly ChampSaisie[] => {
  const commande = COMMANDE_PAR_TYPE[type]
  // `valeur` de l'initiative est routée par `noterValeur` (champs dédiés) : elle n'est pas saisissable telle quelle.
  const noms = CHAMPS_MODIFIABLES[type].filter((n) => !(type === 'initiative' && n === 'valeur'))
  const tires = noms.map((n) => depuisSchema(type, n, commande))
  // UX-E20 : la `taille` de l'extension Capacité n'est plus modifiable sur l'initiative (calculée) ; seule celle de la valeur (noterValeur) reste. Le calendrier passe par `definirCalendrier`.
  const dedies = type === 'initiative' ? CHAMPS_DEDIES_INITIATIVE : []
  const noms_dedies = new Set(dedies.map((c) => c.champ))
  return [...tires.filter((c) => !noms_dedies.has(c.champ)), ...dedies, statut]
}

/** La seule description des champs que l'assistant peut saisir, par type. */
export const CATALOGUE_SAISIE: Readonly<Record<TypeSaisie, readonly ChampSaisie[]>> = {
  initiative: champsObjet('initiative'),
  lot: CHAMPS_LOT,
  application: champsObjet('application'),
  decision: champsObjet('decision'),
  nc: champsObjet('nc'),
  capacite: champsObjet('capacite'),
  regle: champsObjet('regle'),
  enjeu: champsObjet('enjeu'),
  gap: champsObjet('gap'),
  instance: champsObjet('instance'),
}

export const champSaisie = (type: TypeSaisie, nom: string): ChampSaisie | undefined => CATALOGUE_SAISIE[type].find((c) => c.champ === nom)

// --- Valeurs sans correspondance et création alignée (UX-E13-L2, F04, F05) -------------------------------------------

/** RG-COR-01 : famille d'une liste de valeurs. `null` : le champ n'est pas une liste (texte, montant, trimestre…). */
export const FamilleListe = z.enum(['parametrable', 'fixe'])
export type FamilleListe = z.infer<typeof FamilleListe>

/** Dérivée du catalogue, jamais stockée par champ : `code_parametre` → paramétrable ; `code`, `statut` → fixe. */
export const familleListe = (champ: Pick<ChampSaisie, 'genre'>): FamilleListe | null => {
  if (champ.genre === 'code_parametre') return 'parametrable'
  return champ.genre === 'code' || champ.genre === 'statut' ? 'fixe' : null
}

/** Commande qui crée une valeur d'une liste paramétrable ; `null` : aucune commande (origines, question 6 de l'EPIC). */
export const COMMANDE_CREATION_PARAMETRE: Readonly<Record<'portefeuilles' | 'origines', 'creerPortefeuille' | null>> = { portefeuilles: 'creerPortefeuille', origines: null }

/** Commandes appelées **avant** celles de la saisie, à la confirmation (création d'une valeur paramétrée). */
export const COMMANDES_PREALABLES = ['creerPortefeuille'] as const
export const CommandePrealable = z.enum(COMMANDES_PREALABLES)
export type CommandePrealable = z.infer<typeof CommandePrealable>

/**
 * Champs du catalogue qu'une création accepte **en plus** de la liste blanche de sa commande : ils sont écrits juste après la création, par
 * la commande du catalogue (même plan, mêmes gardes, même trace que la modification). L2 : la priorité et le démarrage d'une initiative.
 */
export const COMPLEMENTS_CREATION: Readonly<Partial<Record<TypeSaisie, readonly string[]>>> = { initiative: ['priorite', 'demarrage', 'build', 'run', 'lots'] }

const LONGUEUR_CODE = 40

/**
 * Code neutre proposé pour une valeur créée (RG-COR-05, question 2 de F04) : libellé sans accents, en minuscules, mots joints par `_`,
 * 40 caractères au plus, commençant par une lettre (« Dépôts & crédits » → `depots_credits`) ; suffixe `_2`, `_3`… s'il est pris.
 * `null` si le libellé ne donne aucun code valide (que des chiffres ou des signes).
 */
export const codeDepuisLibelle = (libelle: string, pris: ReadonlySet<string>): string | null => {
  const base = libelle.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase().replaceAll(/[^a-z0-9]+/g, '_').replaceAll(/(?:^_+)|(?:_+$)/g, '')
  if (!/^[a-z]/.test(base)) return null
  const coupe = (b: string, n: number): string => b.slice(0, n).replace(/_+$/, '')
  const premier = coupe(base, LONGUEUR_CODE)
  if (!pris.has(premier)) return premier
  for (let n = 2; n < 1000; n++) {
    const suffixe = `_${String(n)}`
    const code = `${coupe(base, LONGUEUR_CODE - suffixe.length)}${suffixe}`
    if (!pris.has(code)) return code
  }
  return null
}

// --- Remplir depuis une source (UX-E13-L3, F06, F07) ---------------------------------------------------------------------

/**
 * Champs jamais remplis depuis une source (A2) : gestes d'arbitrage et cycles de vie. Ils restent modifiables par consigne (F02).
 * Neutralise par construction une consigne cachée dans la source (« passe tout en P1 »).
 */
export const CHAMPS_HORS_SOURCE: readonly string[] = ['statut', 'priorite', 'statutBudget']

/** F07 (RG-Q2V-02) : les champs de l'onglet Valeur que la Qualification peut remplir. Ni la priorité ni le score (calculé). */
export const CHAMPS_VALEUR_QUALIFICATION = ['valeurMetier', 'urgence', 'reductionRisque', 'effetLevier', 'taille', 'natureValeur', 'valeurAttendue'] as const

/**
 * Champs du catalogue qu'une source peut remplir pour ce type : tout le catalogue moins `CHAMPS_HORS_SOURCE` ; la Qualification : les
 * `CHAMPS_VALEUR_QUALIFICATION` (de l'initiative seulement). Le code retire ensuite ce que l'utilisateur ne voit pas ou ne peut pas modifier.
 */
export const champsRemplissables = (type: TypeSaisie, genre: 'texte_colle' | 'document' | 'qualification'): readonly ChampSaisie[] => {
  if (genre === 'qualification') return CATALOGUE_SAISIE[type].filter((c) => (CHAMPS_VALEUR_QUALIFICATION as readonly string[]).includes(c.champ))
  return CATALOGUE_SAISIE[type].filter((c) => !CHAMPS_HORS_SOURCE.includes(c.champ))
}

// --- Mise à jour en masse par segment (UX-E13-L4, F08) -----------------------------------------------------------------------

/**
 * Mots génériques admis par `proposer_masse` **seulement pour poser la question** : jamais une écriture (RG-SEG-09). `budget` d'une initiative :
 * « les budgets » ne dit ni les sous-enveloppes capex, ni les opex, ni le run annuel.
 */
export const CHAMPS_GENERIQUES: Readonly<Partial<Record<TypeSaisie, Readonly<Record<string, AmbiguiteSaisie>>>>> = { initiative: { budget: 'perimetre_budget' } }

/** Champs jamais modifiés en masse (A4) : l'identité d'un objet. */
export const CHAMPS_HORS_MASSE: readonly string[] = ['titre']

/** Règles de calcul d'une masse (`RegleMasse.genre`), reprises ici sans importer `masse.ts` (qui dépend de ce module). */
export type GenreRegleMasse = 'valeur' | 'pourcentage' | 'decalage'

/**
 * Un champ du catalogue est-il saisissable en masse, et avec quelles règles : `[]` hors masse (`CHAMPS_HORS_MASSE`) ; sinon `valeur` toujours, plus
 * `pourcentage` pour les genres `montant`, `run` et `sous_enveloppes`, `decalage` pour le genre `trimestre`.
 */
export const champMassable = (champ: ChampSaisie): readonly GenreRegleMasse[] => {
  if (CHAMPS_HORS_MASSE.includes(champ.champ)) return []
  if (champ.genre === 'montant' || champ.genre === 'run' || champ.genre === 'sous_enveloppes') return ['valeur', 'pourcentage']
  return champ.genre === 'trimestre' ? ['valeur', 'decalage'] : ['valeur']
}

import { AmbiguiteSaisie, CATALOGUE_SAISIE, GenreSaisie, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, TYPES_SAISIE, TypeSaisie, type ChampSaisie } from '@cadre/domaine'
import { z } from 'zod'
import { budgetActif, capaciteActive, type DepsExtensions } from '../../extensions.ts'
import type { Utilisateur } from '../../ports/identite.ts'
import type { LecteurParametragePortefeuilles } from '../../ports/parametrage-portefeuilles.ts'
import { ACTION_CREATION, decrireType as decrireTypeCreation, type ChampDecrit as ChampCreationDecrit } from '../creation.ts'
import { AMBIGUITES, libelleChamp, libelleValeur, synonymesDe, TYPES_LIBELLES, UNITES } from './libelles-modele.ts'

/**
 * Exposition du modèle de données à l'assistant (UX-E13-L1, RG-MOD-02). `decrireModele` est le **seul chemin** par lequel le modèle découvre
 * le modèle de données : la carte du bloc de contexte et l'outil `decrire_type` en dérivent. Il ne rend aucune donnée d'objet, seulement des
 * types, des champs, des codes et des libellés métier (jamais un nom de fichier, une clé YAML, un nom de colonne d'index ou un schéma zod brut).
 */

/**
 * Point d'extension des droits sur le modèle (décision du 8 décembre 2026 : « on ne connaît que les données auxquelles on a accès »).
 * L1 : tout est visible, sauf ce qu'une extension inactive fait disparaître. Les droits viendront ici, sans toucher à `decrireModele`.
 * Un champ invisible est `champ_inconnu` pour `proposer_modification` (même visibilité).
 */
export type VisibiliteModele = {
  readonly typeVisible: (type: TypeSaisie) => boolean
  readonly champVisible: (type: TypeSaisie, champ: ChampSaisie) => boolean
}

/** L1 : `utilisateur` reçu, non utilisé ; seules les extensions inactives masquent un champ (« extension inactive, aucune trace »). */
export const visibiliteModele = (deps: DepsExtensions, utilisateur: Utilisateur): VisibiliteModele => {
  void utilisateur
  return {
    typeVisible: () => true,
    champVisible: (_type, champ) => champ.extension === null || (champ.extension === 'budget' ? budgetActif(deps) : capaciteActive(deps)),
  }
}

export const DemandeModele = z.discriminatedUnion('niveau', [
  z.strictObject({ niveau: z.literal('carte') }),
  z.strictObject({ niveau: z.literal('type'), type: TypeSaisie }),
])
export type DemandeModele = z.infer<typeof DemandeModele>

export const DescriptionChampModele = z.strictObject({
  champ: z.string(),
  libelle: z.string(),
  genre: GenreSaisie,
  valeurs: z.array(z.strictObject({ code: z.string(), libelle: z.string(), synonymes: z.array(z.string()) })).nullable(),
  unite: z.enum(['euros', 'euros_par_an', 'trimestre', 'trimestres', 'note_1_5', 'note_fibonacci']).nullable(),
  ambiguites: z.array(z.strictObject({ code: AmbiguiteSaisie, question: z.string(), choix: z.array(z.strictObject({ code: z.string(), libelle: z.string() })) })),
  /** Champ obligatoire à la création, ou `null` s'il ne s'écrit pas à la création par le chat. */
  creation: z.strictObject({ obligatoire: z.boolean() }).nullable(),
})
export type DescriptionChampModele = z.infer<typeof DescriptionChampModele>

export const DescriptionTypeModele = z.strictObject({
  type: TypeSaisie,
  libelle: z.string(),
  /** Forme de l'identifiant, ex. « INI-nnn », « INI-nnn-Ln ». */
  identifiant: z.string(),
  creable: z.boolean(),
  modifiable: z.array(DescriptionChampModele),
  creation: z.array(DescriptionChampModele),
})
export type DescriptionTypeModele = z.infer<typeof DescriptionTypeModele>

export const DescriptionModele = z.strictObject({ types: z.array(DescriptionTypeModele) })
export type DescriptionModele = z.infer<typeof DescriptionModele>

export type DepsDescriptionModele = DepsExtensions & { portefeuilles?: LecteurParametragePortefeuilles | undefined; visibilite: VisibiliteModele }

type ParametreListe = { readonly code: string; readonly libelle: string }

/** Valeurs d'une liste paramétrable (portefeuilles, origines), lues au paramétrage (lecture ouverte à tout rôle) ; vides sans lecteur. */
export const lireParametre = async (deps: DepsDescriptionModele, nom: 'portefeuilles' | 'origines'): Promise<readonly ParametreListe[]> => {
  const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
  return nom === 'portefeuilles' ? etat.parametrage.portefeuilles.map((p) => ({ code: p.code, libelle: p.libelle })) : etat.parametrage.origines.map((o) => ({ code: o, libelle: libelleValeur(o) }))
}

const valeursDe = (champ: ChampSaisie, parametre: readonly ParametreListe[]): DescriptionChampModele['valeurs'] => {
  if (champ.genre === 'code_parametre') return parametre.map((v) => ({ code: v.code, libelle: v.libelle, synonymes: [] }))
  if (champ.genre !== 'code' || champ.valeurs === null) return null
  return champ.valeurs.map((code) => ({ code, libelle: libelleValeur(code), synonymes: synonymesDe(champ.champ, code).filter((x) => x !== code) }))
}

const GENRE_CREATION: Record<ChampCreationDecrit['genre'], GenreSaisie> = { texte: 'texte', texte_long: 'texte_long', choix: 'code', nombre: 'nombre', liste: 'liste_textes' }

/** Champ d'un type tel que `decrire_type` le dit : les ambiguïtés connues sont posées au modèle avec leur question et leurs choix. */
const champModele = (c: ChampSaisie, parametre: readonly ParametreListe[], creation: ChampCreationDecrit | undefined): DescriptionChampModele => ({
  champ: c.champ, libelle: libelleChamp(c.champ), genre: c.genre, valeurs: valeursDe(c, parametre), unite: UNITES[c.champ] ?? null,
  ambiguites: c.ambiguites.map((a) => ({ code: a, question: AMBIGUITES[a].question, choix: AMBIGUITES[a].choix.map((x) => ({ ...x })) })),
  creation: creation === undefined ? null : { obligatoire: creation.obligatoire },
})

/** Champ de création qui n'est pas saisissable après coup (ou pas au catalogue) : décrit à partir de la liste blanche de la création. */
const champCreation = (c: ChampCreationDecrit): DescriptionChampModele => ({
  champ: c.nom, libelle: libelleChamp(c.nom), genre: GENRE_CREATION[c.genre],
  valeurs: c.choix === undefined ? null : c.choix.map((code) => ({ code, libelle: libelleValeur(code), synonymes: synonymesDe(c.nom, code).filter((x) => x !== code) })),
  unite: UNITES[c.nom] ?? null, ambiguites: [], creation: { obligatoire: c.obligatoire },
})

const decrireType = async (deps: DepsDescriptionModele, type: TypeSaisie): Promise<DescriptionTypeModele> => {
  const { libelle, identifiant } = TYPES_LIBELLES[type]
  const creable = type !== 'lot' && ACTION_CREATION[type] !== null
  const creation = type === 'lot' || !creable ? [] : decrireTypeCreation(type)
  const parametres = new Map<'portefeuilles' | 'origines', readonly ParametreListe[]>()
  const catalogue = CATALOGUE_SAISIE[type].filter((c) => deps.visibilite.champVisible(type, c))
  for (const c of catalogue) {
    if (c.parametre !== null && !parametres.has(c.parametre)) parametres.set(c.parametre, await lireParametre(deps, c.parametre))
  }
  const liste = (c: ChampSaisie): readonly ParametreListe[] => (c.parametre === null ? [] : (parametres.get(c.parametre) ?? []))
  const parNom = new Map(creation.map((c) => [c.nom, c]))
  const dejaDits = new Set(catalogue.map((c) => c.champ))
  return {
    type, libelle, identifiant, creable,
    modifiable: catalogue.map((c) => champModele(c, liste(c), parNom.get(c.champ))),
    // Les champs de création qui ne sont pas aussi saisissables après coup (ex. `corps` d'une règle, champs d'une collecte) : la liste de la création.
    creation: creation.filter((c) => {
      const cat = CATALOGUE_SAISIE[type].find((x) => x.champ === c.nom)
      return cat === undefined ? !dejaDits.has(c.nom) : deps.visibilite.champVisible(type, cat)
    }).map((c) => {
      const cat = catalogue.find((x) => x.champ === c.nom)
      return cat === undefined ? champCreation(c) : champModele(cat, liste(cat), c)
    }),
  }
}

/**
 * Rend la description du modèle visible pour l'utilisateur : niveau `carte` (une entrée par type visible, sans champs) ou `type` (champs
 * modifiables et de création, avec valeurs permises, ambiguïtés connues et unités). Aucune donnée d'objet, jamais un nom de fichier ni
 * une clé YAML. Un type ou un champ invisible n'existe pas pour le modèle (`VisibiliteModele`).
 */
export const decrireModele = async (deps: DepsDescriptionModele, demande: DemandeModele): Promise<DescriptionModele> => {
  if (demande.niveau === 'type') {
    return DescriptionModele.parse({ types: deps.visibilite.typeVisible(demande.type) ? [await decrireType(deps, demande.type)] : [] })
  }
  const types: DescriptionTypeModele[] = TYPES_SAISIE.filter((t) => deps.visibilite.typeVisible(t)).map((type) => {
    const { libelle, identifiant } = TYPES_LIBELLES[type]
    return { type, libelle, identifiant, creable: type !== 'lot' && ACTION_CREATION[type] !== null, modifiable: [], creation: [] }
  })
  return { types }
}

/** Carte courte du modèle (RG-MOD-02) : une ligne par type, dérivée de `decrireModele({ niveau: 'carte' })` ; le détail se demande par `decrire_type`. */
export const carteModele = (description: DescriptionModele): string =>
  description.types.length === 0
    ? ''
    : [
        "Types d'objets que tu peux modifier (appelle decrire_type pour les champs, les valeurs permises et les ambiguïtés) :",
        ...description.types.map((t) => `- ${t.type} : ${t.libelle}, identifiant ${t.identifiant}${t.creable ? '' : ' (modification seulement)'}`),
      ].join('\n')

import {
  ClassementInitiative, ClassementTime, CategorieInitiative, Criticite, ECHELLE_TAILLE, ECHELLE_VALEUR, FamilleRegle, ForceRegle, HebergementApplication,
  NatureApplication, NatureValeur, NiveauCapacite, NiveauCompletude, NiveauContournements, NiveauDette, NiveauRegle, NiveauSatisfaction, NiveauStabilite,
  NiveauEnjeu, OrigineEnjeu, PrioriteGap, StatutApplication, StatutAvantDepreciation, StatutGap, StatutInitiative, StatutLot, VerificationRegle,
  type Lien, type TypeObjet, type TypePrepare,
} from '@cadre/domaine'

/**
 * Description unique des gabarits : elle produit les fichiers, lit les fichiers déposés et valide leurs cellules.
 * Les clés de colonne sont les noms de champs des schémas du domaine ; les codes autorisés viennent de leurs énumérations.
 */
export type Genre = 'texte' | 'entier' | 'montant' | 'code' | 'codes' | 'textes' | 'echeance' | 'trimestre' | 'param' | 'id' | 'ids' | 'ref'
// `entier` : 4 chiffres au plus (années, notes) ; `montant` (UX-E11-F02) : entier signé en euros, borné par `MontantSigne` (aussi le
// nombre d'utilisateurs, borné ensuite par son schéma). Une décimale ou un séparateur est une erreur de cellule (`nombre_invalide`).
// `ref` : ID d'un objet du même type porté par un champ (non par un lien), p. ex. le parent d'une capacité ;
// un objet de l'assistant peut aussi y mettre une référence interne `#ia:N` (voir `interpreter`).

export type Colonne = {
  readonly cle: string
  readonly genre: Genre
  readonly obligatoire: boolean
  /** Codes neutres autorisés (genre `code`) ; absent pour `codes` : motif `snake_case`. */
  readonly valeurs?: readonly string[]
  /** La colonne porte un lien (genre `id` ou `ids`) et non un champ de l'objet. */
  readonly lien?: { readonly type: Lien['type']; readonly cible: TypeObjet; readonly attributs: Readonly<Record<string, string>> }
  /** Genre `param` : code du paramétrage (portefeuille ou origine), à confronter au paramétrage ; un code inconnu est signalé à la revue. */
  readonly parametre?: 'portefeuilles' | 'origines'
  /** Genre `id` ou `ids` qui ne porte pas un lien : type des objets désignés (la feuille `lots` désigne des initiatives et des applications). */
  readonly cible?: TypeObjet
  /** Colonne écrite à l'export pour la lecture, ignorée à l'import (UX-E10-F14). */
  readonly lectureSeule?: boolean
  /** Colonne de la collecte en masse (UX-E11) : jamais proposée à l'assistant (RG-COL-17). */
  readonly horsAssistant?: boolean
  /** Colonne d'une extension : lue mais ignorée, avec un avertissement, quand l'extension est inactive (RG-COL-12). */
  readonly extension?: 'budget'
  /** Liste déroulante du gabarit tirée d'une autre feuille du classeur (première colonne de ses données) : RG-COL-07. */
  readonly listeDepuis?: string
}

/**
 * Type d'une feuille : un type préparé par l'écran Import, ou `portefeuille` (UX-E11-F01) : la feuille `portefeuilles` n'est lue que par
 * la collecte par l'assistant ; l'écran Import l'ignore, comme toute feuille qu'il ne connaît pas.
 */
export type TypeFeuille = TypePrepare | 'portefeuille'
export type FeuilleGabarit = { readonly nom: string; readonly type: TypeFeuille; readonly colonnes: readonly Colonne[] }

const col = (cle: string, genre: Genre, obligatoire = false, extra: Partial<Colonne> = {}): Colonne => ({ cle, genre, obligatoire, ...extra })
const code = (cle: string, valeurs: readonly string[], obligatoire = false): Colonne => col(cle, 'code', obligatoire, { valeurs })
/** Colonne de la collecte en masse (UX-E11) : facultative, jamais proposée à l'assistant. */
const collecte = (cle: string, genre: Genre, extra: Partial<Colonne> = {}): Colonne => col(cle, genre, false, { horsAssistant: true, ...extra })
const NOTES = ECHELLE_VALEUR.map(String)

/**
 * Portefeuilles (UX-E11-F01, RG-COL-01) : clés = champs de `Portefeuille`. Pas de colonne `id` : le code en tient lieu. Contrôlés par le
 * schéma `Portefeuille` (voir `interpreter`) ; intégrés par `creerPortefeuille`, jamais modifiés par l'import.
 */
const portefeuilles: FeuilleGabarit = {
  nom: 'portefeuilles',
  type: 'portefeuille',
  colonnes: [
    collecte('code', 'texte', { obligatoire: true }), collecte('libelle', 'texte', { obligatoire: true }), collecte('proprietaire', 'texte'),
    collecte('instance', 'texte'), collecte('plafondP1', 'entier'),
  ],
}

const regles: FeuilleGabarit = {
  nom: 'regles',
  type: 'regle',
  colonnes: [
    col('id', 'id', true), col('titre', 'texte', true), code('famille', FamilleRegle.options, true), code('niveau', NiveauRegle.options, true),
    code('force', ForceRegle.options, true), code('verification', VerificationRegle.options, true), col('critere', 'texte', true),
    col('applicabilite', 'codes'), col('source', 'texte'), code('statut', ['brouillon', 'active']), col('corps', 'texte'),
  ],
}
const enjeux: FeuilleGabarit = {
  nom: 'enjeux',
  type: 'enjeu',
  colonnes: [
    col('id', 'id', true), col('titre', 'texte', true), code('origine', OrigineEnjeu.options, true), /* UX-E42-F06 : un enjeu ne s'importe pas déprécié (il lui faudrait les données de l'état). */ code('statut', StatutAvantDepreciation.options),
    code('niveau', NiveauEnjeu.options),
    col('strategique', 'id', false, { lien: { type: 'repond_a', cible: 'enjeu', attributs: {} } }),
    col('porteur', 'texte'), col('horizon', 'entier'), col('corps', 'texte'),
  ],
}
const gaps: FeuilleGabarit = {
  nom: 'gaps',
  type: 'gap',
  colonnes: [
    col('id', 'id', true), col('titre', 'texte', true), code('priorite', PrioriteGap.options, true), col('etatActuel', 'texte', true),
    col('etatCible', 'texte', true), code('statut', StatutGap.options),
    col('enjeu', 'id', false, { lien: { type: 'sert', cible: 'enjeu', attributs: {} } }),
    col('applications', 'ids', false, { lien: { type: 'porte_sur', cible: 'application', attributs: {} } }), col('corps', 'texte'),
  ],
}
const initiatives: FeuilleGabarit = {
  nom: 'initiatives',
  type: 'initiative',
  colonnes: [
    col('id', 'id', true), col('titre', 'texte', true), code('categorie', CategorieInitiative.options, true), code('statut', StatutInitiative.options),
    code('classement', ClassementInitiative.options), col('classementEcheance', 'echeance'), col('sponsor', 'texte'), col('porteur', 'texte'),
    // UX-E20-F06 : plus de colonne `echeance` pour l'initiative (la fin est calculée depuis `dateSouhaitee` et `dureeTrimestres`).
    col('portefeuille', 'param', false, { parametre: 'portefeuilles', listeDepuis: 'portefeuilles' }), col('origine', 'param', false, { parametre: 'origines' }),
    col('dateSouhaitee', 'trimestre'),
    // UX-E11-F02 (RG-COL-10) : durée, coût (extension Budget), valeur. Chaque colonne écrit un champ qui existe déjà (voir `collecte.ts`).
    collecte('dureeTrimestres', 'entier'), collecte('coutBuild', 'montant', { extension: 'budget' }), collecte('runAnnuel', 'montant', { extension: 'budget' }),
    collecte('valeurMetier', 'code', { valeurs: NOTES }), collecte('urgence', 'code', { valeurs: NOTES }), collecte('reductionRisque', 'code', { valeurs: NOTES }),
    collecte('effetLevier', 'code', { valeurs: NOTES }), collecte('taille', 'code', { valeurs: ECHELLE_TAILLE.map(String) }),
    collecte('natureValeur', 'codes', { valeurs: NatureValeur.options }), collecte('valeurAttendue', 'texte'),
    col('gapsVises', 'ids', false, { lien: { type: 'vise', cible: 'gap', attributs: { niveau: 'contribue' } } }),
    col('applicationsTouchees', 'ids', false, { lien: { type: 'touche', cible: 'application', attributs: { nature: 'modifie' } } }),
    collecte('applicationsDecommissionnees', 'ids', { lien: { type: 'touche', cible: 'application', attributs: { nature: 'decommissionne' } } }),
    // LLD initiative-enjeu-tags § 4 : lien direct `sert` vers un enjeu (RG-IEJ-01 à 04 à la revue) et tags « Famille : valeur » (RG-TAG-03 à la revue). Jamais proposés à l'assistant.
    collecte('enjeux', 'ids', { lien: { type: 'sert', cible: 'enjeu', attributs: {} } }),
    collecte('tags', 'textes'),
    col('corps', 'texte'),
  ],
}
/**
 * Lots d'initiative (L4-E01-F04) : une ligne par lot, rattachée à son initiative (de la feuille `initiatives` ou déjà dans Cadre).
 * Aucune colonne `id` : l'ID `INI-NNN-Ln` est attribué par l'outil à l'intégration. Les dépendances visent des initiatives entières.
 */
const lots: FeuilleGabarit = {
  nom: 'lots',
  type: 'lot',
  colonnes: [
    col('initiative', 'id', true, { cible: 'initiative' }), col('titre', 'texte', true), code('statut', StatutLot.options), col('livrables', 'texte'),
    col('dependDe', 'ids', false, { cible: 'initiative' }), col('applications', 'ids', false, { cible: 'application' }),
  ],
}
const applications: FeuilleGabarit = {
  nom: 'applications',
  type: 'application',
  colonnes: [
    col('id', 'id', true), col('titre', 'texte', true), code('nature', NatureApplication.options, true),
    code('hebergement', HebergementApplication.options, true), code('criticite', Criticite.options, true), code('statut', StatutApplication.options),
    col('domaine', 'texte'), col('responsableMetier', 'texte'), col('responsableIt', 'texte'), col('editeur', 'texte'), col('version', 'texte'),
    col('stack', 'textes'), col('finSupport', 'entier'), code('time', ClassementTime.options), col('timeJustification', 'texte'),
    col('adequationFonctionnelle', 'entier'), col('santeTechnique', 'entier'),
    // UX-E11-F02 (RG-COL-13) : mêmes clés et codes que la feuille `notation` du classeur du parc (UX-E10-F14).
    collecte('utilisateurs', 'montant'), collecte('dette', 'code', { valeurs: NiveauDette.options }), collecte('stabilite', 'code', { valeurs: NiveauStabilite.options }),
    collecte('completude', 'code', { valeurs: NiveauCompletude.options }), collecte('satisfaction', 'code', { valeurs: NiveauSatisfaction.options }),
    collecte('contournements', 'code', { valeurs: NiveauContournements.options }),
    col('corps', 'texte'),
  ],
}

const capacites: FeuilleGabarit = {
  nom: 'capacites',
  type: 'capacite',
  colonnes: [
    col('id', 'id', true), col('titre', 'texte', true), code('niveau', NiveauCapacite.options, true), col('parent', 'ref'),
    col('responsableMetier', 'texte'), col('maturiteActuelle', 'entier'), col('maturiteCible', 'entier'), code('criticite', Criticite.options),
    col('corps', 'texte'),
  ],
}

/** Feuilles de l'écran Import (types préparés). */
export type FeuillePreparee = FeuilleGabarit & { readonly type: TypePrepare }
const estPreparee = (f: FeuilleGabarit): f is FeuillePreparee => f.type !== 'portefeuille'
export const FEUILLES: readonly FeuillePreparee[] = [regles, enjeux, gaps, initiatives, applications, capacites, lots].filter(estPreparee)
/**
 * Feuilles d'un classeur xlsx lues par l'écran Import : les capacités n'y figurent pas (elles s'importent depuis un document par
 * l'assistant, L2-E01-F02 ; pas de gabarit xlsx à télécharger), ni les portefeuilles (collecte par l'assistant seulement).
 */
export const FEUILLES_XLSX: readonly FeuillePreparee[] = FEUILLES.filter((f) => f.type !== 'capacite')
/** Feuilles de la collecte en masse par l'assistant (UX-E11-F01), dans l'ordre d'intégration. */
export const FEUILLES_COLLECTE: readonly FeuilleGabarit[] = [portefeuilles, applications, initiatives, lots]
export const feuilleDeType = (type: TypeFeuille): FeuilleGabarit => (type === 'portefeuille' ? portefeuilles : FEUILLES.find((f) => f.type === type) ?? regles)

/** Un fichier de gabarit : ses feuilles de données (la feuille d'aide est ajoutée par l'adaptateur de format). */
export const GABARITS = {
  regles: [regles],
  'gaps-enjeux': [enjeux, gaps],
  initiatives: [initiatives, lots],
  applications: [applications],
  /** Collecte en masse (UX-E11-F01, RG-COL-07) : portefeuilles, applications, initiatives, lots, dans cet ordre. */
  collecte: [portefeuilles, applications, initiatives, lots],
} as const satisfies Record<string, readonly FeuilleGabarit[]>
export type NomGabarit = keyof typeof GABARITS

/** Options de production d'un gabarit : `budget` faux (extension inactive) retire les colonnes de l'extension Budget. */
export type OptionsGabarit = { readonly budget?: boolean | undefined }

/** Feuilles d'un gabarit, sans les colonnes d'une extension inactive (UX-E11-F01, RG-COL-07). */
export const feuillesDuGabarit = (nom: NomGabarit, options: OptionsGabarit = {}): readonly FeuilleGabarit[] =>
  (GABARITS[nom] as readonly FeuilleGabarit[]).map((f) => (options.budget === false ? { ...f, colonnes: f.colonnes.filter((c) => c.extension !== 'budget') } : f))
export const NOMS_GABARITS = Object.keys(GABARITS) as NomGabarit[]

export const LANGUES = ['fr'] as const
export type Langue = (typeof LANGUES)[number]

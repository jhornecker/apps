import {
  ClassementInitiative, ClassementTime, CategorieInitiative, Criticite, FamilleRegle, ForceRegle, HebergementApplication, NatureApplication,
  NiveauCapacite, NiveauRegle, OrigineEnjeu, PrioriteGap, StatutApplication, StatutEnjeu, StatutGap, StatutInitiative, StatutLot, VerificationRegle,
  type Lien, type TypeObjet, type TypePrepare,
} from '@cadre/domaine'

/**
 * Description unique des gabarits : elle produit les fichiers, lit les fichiers déposés et valide leurs cellules.
 * Les clés de colonne sont les noms de champs des schémas du domaine ; les codes autorisés viennent de leurs énumérations.
 */
export type Genre = 'texte' | 'entier' | 'code' | 'codes' | 'textes' | 'echeance' | 'trimestre' | 'param' | 'id' | 'ids' | 'ref'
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
}

export type FeuilleGabarit = { readonly nom: string; readonly type: TypePrepare; readonly colonnes: readonly Colonne[] }

const col = (cle: string, genre: Genre, obligatoire = false, extra: Partial<Colonne> = {}): Colonne => ({ cle, genre, obligatoire, ...extra })
const code = (cle: string, valeurs: readonly string[], obligatoire = false): Colonne => col(cle, 'code', obligatoire, { valeurs })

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
    col('id', 'id', true), col('titre', 'texte', true), code('origine', OrigineEnjeu.options, true), code('statut', StatutEnjeu.options),
    col('porteur', 'texte'), col('indicateur', 'texte'), col('horizon', 'entier'), col('corps', 'texte'),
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
    col('echeance', 'echeance'),
    col('portefeuille', 'param', false, { parametre: 'portefeuilles' }), col('origine', 'param', false, { parametre: 'origines' }), col('dateSouhaitee', 'trimestre'),
    col('gapsVises', 'ids', false, { lien: { type: 'vise', cible: 'gap', attributs: { niveau: 'contribue' } } }),
    col('applicationsTouchees', 'ids', false, { lien: { type: 'touche', cible: 'application', attributs: { nature: 'modifie' } } }),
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
    col('adequationFonctionnelle', 'entier'), col('santeTechnique', 'entier'), col('corps', 'texte'),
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

export const FEUILLES: readonly FeuilleGabarit[] = [regles, enjeux, gaps, initiatives, applications, capacites, lots]
/**
 * Feuilles d'un classeur xlsx : les capacités n'y figurent pas (elles s'importent depuis un document par l'assistant,
 * L2-E01-F02 ; pas de gabarit xlsx à télécharger).
 */
export const FEUILLES_XLSX: readonly FeuilleGabarit[] = FEUILLES.filter((f) => f.type !== 'capacite')
export const feuilleDeType = (type: TypePrepare): FeuilleGabarit => FEUILLES.find((f) => f.type === type) ?? regles

/** Un fichier de gabarit : ses feuilles de données (la feuille d'aide est ajoutée par l'adaptateur de format). */
export const GABARITS = {
  regles: [regles],
  'gaps-enjeux': [enjeux, gaps],
  initiatives: [initiatives, lots],
  applications: [applications],
} as const satisfies Record<string, readonly FeuilleGabarit[]>
export type NomGabarit = keyof typeof GABARITS
export const NOMS_GABARITS = Object.keys(GABARITS) as NomGabarit[]

export const LANGUES = ['fr'] as const
export type Langue = (typeof LANGUES)[number]

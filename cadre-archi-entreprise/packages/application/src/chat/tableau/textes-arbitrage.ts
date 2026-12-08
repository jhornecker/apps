import { CODES_PROBLEME, DECISIONS_ARBITRAGE, type CodeProbleme, type DecisionArbitrage } from '@cadre/domaine'

/**
 * Textes du **fichier d'arbitrage** (UX-E13-L5, LLD § 7) : le classeur est produit par le serveur, il porte donc ses propres textes (le front n'y touche pas).
 * Le français est la seule langue livrée ; l'ajout d'une langue = un second objet de ce type. Un code sans texte ne compile pas.
 * Contenu d'utilisateur (valeurs brutes, titres) : jamais ici, jamais interprété comme une formule (le back préfixe toute cellule texte qui commence par `=`, `+`, `-`, `@`).
 */
export type TextesArbitrage = {
  readonly feuilleLignes: string
  readonly feuilleLisezMoi: string
  readonly entetes: { readonly ligne: string; readonly objet: string; readonly champ: string; readonly valeur: string; readonly probleme: string; readonly decision: string; readonly creerAvec: string }
  readonly problemes: Readonly<Record<CodeProbleme, string>>
  readonly decisions: Readonly<Record<DecisionArbitrage, string>>
  /** Phrases du « lisez-moi » : à quoi sert le fichier, quoi remplir, comment le redéposer. */
  readonly lisezMoi: readonly string[]
  readonly nomFichier: string
}

export const TEXTES_ARBITRAGE_FR: TextesArbitrage = {
  feuilleLignes: 'Lignes à arbitrer',
  feuilleLisezMoi: 'Lisez-moi',
  entetes: { ligne: 'Ligne', objet: 'Objet', champ: 'Champ', valeur: 'Valeur du tableau', probleme: 'Problème', decision: 'Votre décision', creerAvec: 'Créer avec le nom' },
  problemes: {
    valeur_inconnue: 'Cette valeur n’existe pas dans Cadre.',
    nom_ambigu: 'Plusieurs objets portent ce nom.',
    nom_proche: 'Aucun objet ne porte ce nom exact ; un nom proche existe.',
    id_nom_incoherents: 'L’identifiant et le nom ne désignent pas le même objet.',
    valeur_illisible: 'Cette valeur n’est pas lisible pour ce champ.',
    double_dans_source: 'Cet objet figure deux fois dans le tableau.',
  },
  decisions: { appliquer: 'Appliquer', ignorer: 'Ignorer la ligne', creer_valeur: 'Créer la valeur' },
  lisezMoi: [
    'Ce fichier ne contient que les lignes de votre tableau qui demandent une décision. Les autres lignes ont été traitées sans vous.',
    'Choisissez une décision dans la dernière colonne de chaque ligne, puis redéposez ce fichier dans le chat.',
    'Ne changez ni l’ordre des lignes ni les colonnes grisées.',
  ],
  nomFichier: 'arbitrage',
}

/** Garde de couverture : tous les codes du domaine ont un texte (vérifié par test, pas à l'exécution). */
export const CODES_ARBITRAGE_COUVERTS = { problemes: CODES_PROBLEME, decisions: DECISIONS_ARBITRAGE } as const

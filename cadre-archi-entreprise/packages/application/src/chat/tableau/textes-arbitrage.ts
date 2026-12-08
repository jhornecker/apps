import { CODES_PROBLEME, DECISIONS_ARBITRAGE, type CodeProbleme, type DecisionArbitrage } from '@cadre/domaine'

/**
 * Textes du **fichier d'arbitrage** (UX-E13-L5, LLD § 6.1) : le classeur est produit par le serveur, il porte donc ses propres textes (le front n'y touche pas).
 * Le français est la seule langue livrée ; l'ajout d'une langue = un second objet de ce type. Un code sans texte ne compile pas.
 * Contenu d'utilisateur (valeurs brutes, noms) : jamais ici ; il entre dans un gabarit par ses jetons `{brut}`, `{n}`, `{candidats}`, `{lignes}`, `{champ}` et n'est jamais interprété.
 * Aucune cellule texte n'est une formule : l'écrivain xlsx pose le style `quotePrefix` sur celles qui commencent par `=`, `+`, `-` ou `@`.
 */
export type TextesArbitrage = {
  readonly feuilleListes: string
  readonly feuilleLisezMoi: string
  /** Ligne 2 de la feuille d'arbitrage : le libellé de chaque clé fixe (les champs prennent le libellé de Cadre). */
  readonly entetes: { readonly ligne: string; readonly id: string; readonly titre: string; readonly probleme: string; readonly decision: string }
  readonly problemes: Readonly<Record<CodeProbleme, string>>
  /** Ligne sans correspondance (`probleme` nul) : aucun objet de cet identifiant ou de ce nom que l'utilisateur voit. */
  readonly sansCorrespondance: string
  readonly decisions: Readonly<Record<DecisionArbitrage, string>>
  readonly listes: { readonly decision: string; readonly candidats: string }
  readonly lisezMoi: {
    readonly titre: string
    readonly source: string
    readonly prepare: string
    readonly sures: string
    readonly aArbitrer: string
    readonly nonModifiables: string
    readonly sansObjet: string
    readonly modeEmploi: string
    readonly etapes: readonly string[]
    /** Rappel des formats des valeurs du fichier. */
    readonly formats: string
  }
  readonly mois: readonly string[]
  readonly nomFichier: string
}

export const TEXTES_ARBITRAGE_FR: TextesArbitrage = {
  feuilleListes: 'listes',
  feuilleLisezMoi: 'lisez-moi',
  entetes: { ligne: 'Ligne du fichier', id: 'Identifiant', titre: 'Titre', probleme: 'Problème', decision: 'Décision' },
  problemes: {
    valeur_inconnue: 'Valeur inconnue « {brut} » ({n} lignes)',
    nom_ambigu: 'Plusieurs objets de ce nom : {candidats}',
    nom_proche: 'Nom proche : « {brut} » donne {candidats}',
    id_nom_incoherents: 'L’identifiant et le nom ne désignent pas le même objet : {candidats}',
    valeur_illisible: 'Valeur illisible : « {brut} »',
    double_dans_source: 'Deux fois dans le tableau, valeurs différentes (lignes {lignes})',
  },
  sansCorrespondance: 'Aucun objet de cet ID ou de ce nom dans Cadre',
  decisions: { appliquer: 'Appliquer', ignorer: 'Ignorer la ligne', creer_valeur: 'Créer la valeur' },
  listes: { decision: 'decision', candidats: 'Candidats' },
  lisezMoi: {
    titre: 'Fichier d’arbitrage Cadre',
    source: 'Source',
    prepare: 'Préparé le',
    sures: 'Lignes sûres (appliquées quand vous direz « oui » dans l’assistant)',
    aArbitrer: 'Lignes à arbitrer',
    nonModifiables: 'Non modifiables (rien à décider, elles ne sont pas dans ce fichier)',
    sansObjet: 'Sans objet dans Cadre (en fin de feuille, décision « ignorer » par défaut)',
    modeEmploi: 'Mode d’emploi',
    etapes: [
      '1. Dans la feuille d’arbitrage, repérez les cellules surlignées : c’est là qu’il y a un problème, décrit dans la colonne « probleme ».',
      '2. Pour chaque ligne, choisissez dans la colonne « decision » : appliquer (avec la valeur ou l’identifiant corrigé dans la ligne), ignorer, ou creer_valeur (créer la valeur inconnue, si vous en avez le droit).',
      '3. Une ligne sans décision n’est pas appliquée. Une ligne sans objet peut être reprise : saisissez un identifiant dans la colonne « id » et choisissez appliquer.',
      '4. N’ajoutez pas de colonne et ne changez pas les clés de la ligne 1. Enregistrez.',
      '5. Dans l’assistant, dites d’abord « oui » pour appliquer les lignes sûres, puis redéposez ce fichier : il vous montre ce qui sera modifié avant d’écrire quoi que ce soit. Les lignes sûres ne sont pas dans ce fichier : elles ne sont pas reprises au redépôt.',
    ],
    formats: 'Les valeurs sont au format Cadre : codes (p1, p2, p3), montants en euros entiers, dates AAAA-MM-JJ, trimestres AAAA-Tn. Les feuilles « listes » donnent les valeurs permises et les candidats.',
  },
  mois: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  nomFichier: 'arbitrage',
}

/** Garde de couverture : tous les codes du domaine ont un texte (vérifié par test, pas à l'exécution). */
export const CODES_ARBITRAGE_COUVERTS = { problemes: CODES_PROBLEME, decisions: DECISIONS_ARBITRAGE } as const

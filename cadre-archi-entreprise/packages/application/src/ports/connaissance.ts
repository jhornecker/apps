/** Un extrait de la documentation de l'application, avec sa provenance pour être cité. */
export type ExtraitConnaissance = { readonly source: string; readonly section: string; readonly texte: string }

/** Base de connaissance « comment fonctionne l'application » : extraits de la spécification et du métamodèle, empaquetés à la construction. */
export interface BaseConnaissance {
  /** Extraits les plus pertinents pour la question (au plus `limite`) ; liste vide quand rien ne correspond. */
  rechercher(question: string, limite: number): readonly ExtraitConnaissance[]
}

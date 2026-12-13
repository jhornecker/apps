/** Cache dérivé du référentiel (par exemple « dernier paramétrage valide ») : vidé après un chargement. */
export interface CacheReferentiel {
  vider(): void
}

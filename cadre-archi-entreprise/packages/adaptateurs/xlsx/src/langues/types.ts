/** Textes d'une langue de gabarit. Les clés de codes sont `<colonne>.<code>`, celles de colonnes `<feuille>.<colonne>`. */
export type LangueGabarit = {
  readonly aide: {
    readonly feuille: string
    readonly titre: string
    readonly instructions: readonly string[]
    readonly entetes: readonly [string, string, string, string, string]
    readonly oui: string
    readonly non: string
  }
  readonly feuilles: Readonly<Record<string, string>>
  /** Libellé et aide de chaque colonne. */
  readonly colonnes: Readonly<Record<string, readonly [string, string]>>
  readonly codes: Readonly<Record<string, string>>
}

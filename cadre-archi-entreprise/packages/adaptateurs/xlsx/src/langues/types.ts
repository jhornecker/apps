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
  /** Gabarits à télécharger qui ont leur propre feuille d'aide (UX-E11 : collecte), par nom de gabarit. */
  readonly gabarits: Readonly<Record<string, { readonly titre: string; readonly instructions: readonly string[] }>>
  /** Classeurs remplis par un export (UX-E10-F14) : titre et instructions de la feuille d'aide, par feuille de données. */
  readonly remplis: Readonly<Record<string, { readonly titre: string; readonly instructions: readonly string[] }>>
}

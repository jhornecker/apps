/** Export d'un tableau affiché (CSV lisible par Excel : séparateur « ; », UTF-8 avec BOM). Le contenu est celui que le serveur a rendu visible à l'utilisateur. */
export type ColonneExport = { cle: string; libelle: string }
const echapper = (v: string): string => {
  // Une cellule qui commence par = + - @ serait lue comme une formule par un tableur : on la neutralise.
  const sur = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return /[";\n\r]/.test(sur) ? `"${sur.replaceAll('"', '""')}"` : sur
}
export const versCsv = (colonnes: readonly ColonneExport[], lignes: readonly Readonly<Record<string, string>>[]): string =>
  `\uFEFF${[colonnes.map((c) => echapper(c.libelle)).join(';'), ...lignes.map((l) => colonnes.map((c) => echapper(l[c.cle] ?? '')).join(';'))].join('\r\n')}\r\n`

export const telechargerTexte = (nom: string, contenu: string, mime: string): void => {
  const url = URL.createObjectURL(new Blob([contenu], { type: `${mime};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

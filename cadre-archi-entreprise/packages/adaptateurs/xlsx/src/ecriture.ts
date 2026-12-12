import { strToU8, zipSync } from 'fflate'
import { feuillesDuGabarit, type Cellule, type Classeur, type Colonne, type EcrivainClasseur, type FabriqueGabarits, type FeuilleGabarit, type Langue, type MiseEnForme, type NomGabarit, type OptionsGabarit } from '@cadre/application'
import { fr } from './langues/fr.ts'
import type { LangueGabarit } from './langues/types.ts'
import { echapper, lettres } from './xml.ts'

const LANGUES: Readonly<Record<Langue, LangueGabarit>> = { fr }
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
const LIGNES_VALIDEES = 1002

const S_ENTETE = 1
const S_LIBELLE = 2
const S_TEXTE = 3
const S_DONNEES = 4
const S_TITRE = 5
/** Le seul style de surlignage (fichier d'arbitrage) : fond jaune, texte. */
const S_SURLIGNE = 6
const S_DONNEES_PREFIXE = 7
const S_SURLIGNE_PREFIXE = 8

const cellule = (col: number, ligne: number, texte: string, style = 0): string =>
  `<c r="${lettres(col)}${String(ligne)}" t="inlineStr" s="${String(style)}"><is><t xml:space="preserve">${echapper(texte)}</t></is></c>`

const lignesXml = (lignes: ReadonlyArray<ReadonlyArray<readonly [string, number]>>): string =>
  lignes.map((cells, i) => `<row r="${String(i + 1)}">${cells.map(([t, s], j) => (t === '' ? '' : cellule(j, i + 1, t, s))).join('')}</row>`).join('')

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet ${NS}><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF666666"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDE6F3"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE699"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="49" fontId="0" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" quotePrefix="1"/><xf numFmtId="49" fontId="0" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1" quotePrefix="1"/></cellXfs></styleSheet>`

const libelleDe = (l: LangueGabarit, f: FeuilleGabarit, c: Colonne): readonly [string, string] => l.colonnes[`${f.nom}.${c.cle}`] ?? [c.cle, '']
const codesDe = (l: LangueGabarit, c: Colonne): string =>
  (c.valeurs ?? []).map((v) => {
    const libelle = l.codes[`${c.cle}.${v}`] ?? v
    return `${v} : ${libelle}`
  }).join(' ; ')

/** Cellule de données (ligne 3 et suivantes) : nombre en valeur, texte en chaîne en ligne ; jamais de formule. */
const celluleDonnee = (col: number, ligne: number, v: Cellule): string => {
  if (v === null || v === '') return ''
  if (typeof v === 'number') return `<c r="${lettres(col)}${String(ligne)}"><v>${String(v)}</v></c>`
  const t = String(v)
  return cellule(col, ligne, t, injectable(t) ? S_DONNEES_PREFIXE : S_DONNEES)
}

/** `presentes` : feuilles du classeur ; une liste tirée d'une autre feuille (`listeDepuis`, UX-E11) n'est posée que si elle y figure. */
const feuilleDonnees = (l: LangueGabarit, f: FeuilleGabarit, donnees: ReadonlyArray<readonly Cellule[]> = [], presentes: ReadonlySet<string> = new Set()): string => {
  const cles = f.colonnes.map((c) => [c.cle, S_ENTETE] as const)
  const libelles = f.colonnes.map((c) => [`${libelleDe(l, f, c)[0]}${c.obligatoire ? ' *' : ''}`, S_LIBELLE] as const)
  const cols = f.colonnes
    .map((c, i) => `<col min="${String(i + 1)}" max="${String(i + 1)}" width="${c.genre === 'texte' && c.cle === 'corps' ? 40 : 22}" style="${String(S_DONNEES)}" customWidth="1"/>`)
    .join('')
  const validations = f.colonnes.flatMap((c, i) => {
    const plage = `${lettres(i)}3:${lettres(i)}${String(LIGNES_VALIDEES)}`
    if (c.listeDepuis !== undefined && presentes.has(c.listeDepuis)) {
      const source = `'${c.listeDepuis}'!$A$3:$A$${String(LIGNES_VALIDEES)}`
      return [`<dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="${plage}"><formula1>${echapper(source)}</formula1></dataValidation>`]
    }
    const liste = c.genre === 'code' ? (c.valeurs ?? []).join(',') : ''
    return liste !== '' && liste.length <= 250
      ? [`<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${lettres(i)}3:${lettres(i)}${String(LIGNES_VALIDEES)}"><formula1>"${echapper(liste)}"</formula1></dataValidation>`]
      : []
  })
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet ${NS}><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${lignesXml([cles, libelles])}${donnees
    .map((cells, i) => `<row r="${String(i + 3)}">${cells.map((v, j) => celluleDonnee(j, i + 3, v)).join('')}</row>`)
    .join('')}</sheetData>${
    validations.length === 0 ? '' : `<dataValidations count="${String(validations.length)}">${validations.join('')}</dataValidations>`
  }</worksheet>`
}

const feuilleAide = (l: LangueGabarit, feuilles: readonly FeuilleGabarit[]): string => {
  const lignes: Array<Array<readonly [string, number]>> = [[[l.aide.titre, S_TITRE]], ...l.aide.instructions.map((t) => [[t, S_TEXTE]] as Array<readonly [string, number]>), []]
  for (const f of feuilles) {
    lignes.push([[`${f.nom} — ${l.feuilles[f.nom] ?? f.nom}`, S_ENTETE]], l.aide.entetes.map((t) => [t, S_ENTETE] as const))
    for (const c of f.colonnes) {
      const [libelle, aide] = libelleDe(l, f, c)
      lignes.push([[c.cle, 0], [libelle, S_TEXTE], [c.obligatoire ? l.aide.oui : l.aide.non, 0], [aide, S_TEXTE], [codesDe(l, c), S_TEXTE]])
    }
    lignes.push([])
  }
  const largeurs = [24, 28, 12, 60, 70].map((w, i) => `<col min="${String(i + 1)}" max="${String(i + 1)}" width="${String(w)}" customWidth="1"/>`).join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet ${NS}><cols>${largeurs}</cols><sheetData>${lignesXml(lignes)}</sheetData></worksheet>`
}

/** Assemble un classeur à partir du XML de ses feuilles (la première est la feuille d'aide ou la première feuille). */
const empaqueter = (feuilles: ReadonlyArray<{ nom: string; xml: string }>): Uint8Array => {
  const parties: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${feuilles
        .map((_, i) => `<Override PartName="/xl/worksheets/sheet${String(i + 1)}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
        .join('')}</Types>`,
    ),
    '_rels/.rels': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ),
    'xl/workbook.xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${feuilles
        .map((f, i) => `<sheet name="${echapper(f.nom)}" sheetId="${String(i + 1)}" r:id="rId${String(i + 1)}"/>`)
        .join('')}</sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${feuilles
        .map((_, i) => `<Relationship Id="rId${String(i + 1)}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${String(i + 1)}.xml"/>`)
        .join('')}<Relationship Id="rId${String(feuilles.length + 1)}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    'xl/styles.xml': strToU8(STYLES),
  }
  feuilles.forEach((f, i) => {
    parties[`xl/worksheets/sheet${String(i + 1)}.xml`] = strToU8(f.xml)
  })
  return zipSync(parties)
}

/** Écrit les gabarits xlsx : une feuille d'aide puis les feuilles de données (clés en ligne 1, libellés en ligne 2). */
export class FabriqueGabaritsXlsx implements FabriqueGabarits {
  produire(nom: NomGabarit, langue: Langue, options: OptionsGabarit = {}): Uint8Array {
    const l = LANGUES[langue]
    const feuilles = feuillesDuGabarit(nom, options)
    const aide = { ...l, aide: { ...l.aide, ...(l.gabarits[nom] ?? {}) } }
    const presentes = new Set(feuilles.map((f) => f.nom))
    return empaqueter([{ nom: l.aide.feuille, xml: feuilleAide(aide, feuilles) }, ...feuilles.map((f) => ({ nom: f.nom, xml: feuilleDonnees(l, f, [], presentes) }))])
  }

  /** Classeur rempli (UX-E10-F14) : feuille d'aide propre à l'export, puis la feuille de données (clés, libellés, valeurs dès la ligne 3). */
  remplir(feuille: FeuilleGabarit, lignes: ReadonlyArray<readonly Cellule[]>, langue: Langue): Uint8Array {
    const l = LANGUES[langue]
    const aide = { ...l, aide: { ...l.aide, ...(l.remplis[feuille.nom] ?? {}) } }
    return empaqueter([{ nom: l.aide.feuille, xml: feuilleAide(aide, [feuille]) }, { nom: feuille.nom, xml: feuilleDonnees(l, feuille, lignes) }])
  }
}

/**
 * Protège contre l'injection de formule : une cellule **texte** qui commence par `=`, `+`, `-` ou `@` (ou par une tabulation ou un retour chariot, que certains tableurs
 * ignorent avant d'interpréter) reçoit le style `quotePrefix` : Excel la traite comme du texte, **sans que le texte change** (aucune apostrophe n'est écrite dans la cellule).
 */
export const injectable = (texte: string): boolean => /^[=+\-@\t\r]/.test(texte)

const PLAGE = /^[A-Z]{1,3}[1-9]\d{0,5}(:[A-Z]{1,3}[1-9]\d{0,5})?$/
const SOURCE_LISTE = /^('[^'\r\n]{1,31}'|\w{1,31})!\$[A-Z]{1,3}\$[1-9]\d{0,5}:\$[A-Z]{1,3}\$[1-9]\d{0,5}$/

const validerMise = (mise: MiseEnForme): void => {
  for (const l of mise.listes) if (!PLAGE.test(l.plage) || !SOURCE_LISTE.test(l.source)) throw new Error('mise_en_forme_invalide')
  for (const h of mise.surlignees) if (h.ligne < 1 || h.colonne < 1 || h.ligne > 5100 || h.colonne > 100) throw new Error('mise_en_forme_invalide')
}

/** Cellule d'une feuille : vide (écrite seulement si surlignée), nombre, booléen ou texte (préfixé contre l'injection de formule). */
const celluleClasseur = (v: string | number | boolean | null, j: number, n: number, st: number | undefined): string => {
  const ref = `${lettres(j)}${String(n)}`
  if (v === null || v === '') return st === undefined ? '' : `<c r="${ref}" s="${String(st)}"/>`
  const attrStyle = st === undefined ? '' : ` s="${String(st)}"`
  if (typeof v === 'number') return `<c r="${ref}"${attrStyle}><v>${String(v)}</v></c>`
  if (typeof v === 'boolean') return `<c r="${ref}" t="b"${attrStyle}><v>${v ? '1' : '0'}</v></c>`
  // Texte : format texte (`@`) pour qu'Excel ne transforme ni « P1 » ni « 2027-T3 », et préfixe contre l'injection de formule.
  return cellule(j, n, v, styleTexte(st, injectable(v)))
}

const styleTexte = (surligne: number | undefined, prefixe: boolean): number => {
  if (surligne === undefined) return prefixe ? S_DONNEES_PREFIXE : S_DONNEES
  return prefixe ? S_SURLIGNE_PREFIXE : surligne
}

const colonnesXml = (largeurs: readonly { colonne: number; largeur: number }[]): string =>
  largeurs.length === 0 ? '' : `<cols>${[...largeurs].sort((a, b) => a.colonne - b.colonne).map((w) => `<col min="${String(w.colonne)}" max="${String(w.colonne)}" width="${String(Math.min(w.largeur, 255))}" customWidth="1"/>`).join('')}</cols>`

const clesSurlignees = (f: Classeur['feuilles'][number], mise: MiseEnForme | undefined): ReadonlySet<string> =>
  new Set((mise?.surlignees ?? []).filter((h) => h.feuille === f.nom).map((h) => `${String(h.ligne)}:${String(h.colonne)}`))

const ligneClasseur = (cells: Classeur['feuilles'][number]['lignes'][number], n: number, surlignees: ReadonlySet<string>): string => {
  const style = (col: number): number | undefined => (surlignees.has(`${String(n)}:${String(col + 1)}`) ? S_SURLIGNE : undefined)
  // Une cellule surlignée vide reste écrite (vide, avec son style) : l'utilisateur la voit et la remplit.
  const longueur = Math.max(cells.length, ...[...surlignees].filter((k) => k.startsWith(`${String(n)}:`)).map((k) => Number(k.split(':')[1])))
  const xml = Array.from({ length: longueur }, (_, j) => celluleClasseur(cells[j] ?? null, j, n, style(j))).join('')
  return `<row r="${String(n)}">${xml}</row>`
}

const feuilleClasseur = (f: Classeur['feuilles'][number], mise: MiseEnForme | undefined): string => {
  const surlignees = clesSurlignees(f, mise)
  const largeurs = (mise?.largeurs ?? []).filter((w) => w.feuille === f.nom && w.colonne >= 1 && w.largeur > 0)
  const listes = (mise?.listes ?? []).filter((l) => l.feuille === f.nom)
  const lignes = f.lignes.map((cells, i) => ligneClasseur(cells, i + 1, surlignees))
  const cols = colonnesXml(largeurs)
  const validations = listes.map((l) => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${l.plage}"><formula1>${echapper(l.source)}</formula1></dataValidation>`)
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet ${NS}>${cols}<sheetData>${lignes.join('')}</sheetData>${
    validations.length === 0 ? '' : `<dataValidations count="${String(validations.length)}">${validations.join('')}</dataValidations>`
  }</worksheet>`
}

/** Écrit un classeur quelconque (cellules texte, nombre ou booléen) : sert aux tests et aux exports futurs. Jamais de formule de cellule. */
export const classeurVersXlsx = (classeur: Classeur, mise?: MiseEnForme): Uint8Array => {
  if (mise !== undefined) validerMise(mise)
  return empaqueter(classeur.feuilles.map((f) => ({ nom: f.nom, xml: feuilleClasseur(f, mise) })))
}

/**
 * Écrivain de classeurs xlsx (exports de lecture, fichier d'arbitrage) : valeurs seulement, jamais de formule de cellule ni de macro. Le texte commençant par `=`, `+`,
 * `-` ou `@` est préfixé. `mise` (UX-E13-L5) : cellules surlignées (un seul style), listes de validation par plage (la seule formule du fichier), largeurs.
 */
export class EcrivainXlsx implements EcrivainClasseur {
  ecrire(classeur: Classeur, mise?: MiseEnForme): Uint8Array {
    return classeurVersXlsx(classeur, mise)
  }
}

import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { Classeur } from '@cadre/application'
import { describe, expect, it } from 'vitest'
import { classeurVersXlsx, EcrivainXlsx, LecteurCsv, LecteurXlsx } from '../src/index.ts'

// UX-E13-L5 : lecture d'une source libre (valeur en cache, feuilles et colonnes masquées), csv, écriture du fichier d'arbitrage. Fichiers générés en mémoire, données fictives.

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
const xlsx = (feuille: string, options: { cols?: string; etat?: string; extra?: Record<string, string> } = {}): Uint8Array =>
  zipSync({
    '[Content_Types].xml': strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>'),
    'xl/workbook.xml': strToU8(
      `<workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Suivi" sheetId="1" r:id="rId1"${options.etat === undefined ? '' : ` state="${options.etat}"`}/></sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/></Relationships>'),
    'xl/worksheets/sheet1.xml': strToU8(`<worksheet ${NS}>${options.cols ?? ''}<sheetData>${feuille}</sheetData></worksheet>`),
    ...Object.fromEntries(Object.entries(options.extra ?? {}).map(([k, v]) => [k, strToU8(v)])),
  })

const dezipper = (octets: Uint8Array): Record<string, string> => Object.fromEntries(Object.entries(unzipSync(octets)).map(([k, v]) => [k, strFromU8(v)]))
const lecteur = new LecteurXlsx()
const enCache = { formules: 'valeur_en_cache' } as const

describe('LecteurXlsx, valeur en cache', () => {
  const avecFormules = '<row r="1"><c r="A1" t="inlineStr"><is><t>Montant</t></is></c></row><row r="2"><c r="A2"><f>B2*2</f><v>200</v></c><c r="B2"><v>100</v></c></row><row r="3"><c r="A3"><f>SUM(B2:B3)</f></c></row><row r="4"><c r="A4" t="e"><f>1/0</f><v>#DIV/0!</v></c></row><row r="5"><c r="A5" t="str"><f>"a"&amp;"b"</f><v>ab</v></c></row>'

  it('lit la valeur calculée par Excel, jamais la formule ; sans valeur ou en erreur : null, comptée', () => {
    const lu = lecteur.lire(xlsx(avecFormules), enCache)
    expect(lu.ok).toBe(true)
    if (!lu.ok) return
    const f = lu.valeur.feuilles[0]
    expect(f?.lignes).toEqual([['Montant'], [200, 100], [], [], ['ab']])
    expect(f?.formulesSansValeur).toBe(2)
    expect(JSON.stringify(lu.valeur)).not.toContain('B2*2')
  })

  it('une formule qui contient du texte « malveillant » reste une valeur : rien n\'est évalué', () => {
    const lu = lecteur.lire(xlsx('<row r="1"><c r="A1" t="str"><f>cmd|\' /C calc\'!A0</f><v>résultat</v></c></row>'), enCache)
    expect(lu).toMatchObject({ ok: true, valeur: { feuilles: [{ lignes: [['résultat']] }] } })
  })

  it('par défaut, une formule est toujours refusée (la collecte ne change pas)', () => {
    expect(lecteur.lire(xlsx(avecFormules))).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison: 'formule' } })
    expect(lecteur.lire(xlsx(avecFormules), { formules: 'refuser' })).toMatchObject({ ok: false, erreur: { raison: 'formule' } })
  })

  it('refuse macros, liens externes et archive démesurée dans les deux modes', () => {
    expect(lecteur.lire(xlsx('<row r="1"/>', { extra: { 'xl/vbaProject.bin': 'x' } }), enCache)).toMatchObject({ ok: false, erreur: { raison: 'macros' } })
    expect(lecteur.lire(xlsx('<row r="1"/>', { extra: { 'xl/externalLinks/externalLink1.xml': '<x/>' } }), enCache)).toMatchObject({ ok: false, erreur: { raison: 'liens_externes' } })
    const bombe = zipSync({ 'xl/sharedStrings.xml': new Uint8Array(45 * 1024 * 1024).fill(97) })
    expect(lecteur.lire(bombe, enCache)).toMatchObject({ ok: false, erreur: { code: 'import_refuse' } })
  })

  it('signale une feuille masquée et les colonnes masquées (rang à partir de 1)', () => {
    const lu = lecteur.lire(xlsx('<row r="1"><c r="A1"><v>1</v></c><c r="B1"><v>2</v></c></row>', { etat: 'hidden', cols: '<cols><col min="2" max="3" hidden="1"/><col min="1" max="1" width="9"/></cols>' }), enCache)
    expect(lu).toMatchObject({ ok: true, valeur: { feuilles: [{ nom: 'Suivi', masquee: true, colonnesMasquees: [2, 3], formulesSansValeur: 0 }] } })
    const visible = lecteur.lire(xlsx('<row r="1"/>'), enCache)
    expect(visible).toMatchObject({ ok: true, valeur: { feuilles: [{ masquee: false, colonnesMasquees: [] }] } })
  })
})

describe('LecteurCsv', () => {
  const csv = new LecteurCsv()
  const lire = (texte: string | Uint8Array): Classeur | undefined => {
    const r = csv.lire(typeof texte === 'string' ? strToU8(texte) : texte)
    return r.ok ? r.valeur : undefined
  }

  it.each([[';'], [','], ['\t'], ['|']])('devine le séparateur « %s »', (sep) => {
    expect(lire(`id${sep}montant${sep}titre\nINI-001${sep}120${sep}Socle\nINI-002${sep}80${sep}Passerelle\n`)?.feuilles[0]?.lignes).toEqual([['id', 'montant', 'titre'], ['INI-001', '120', 'Socle'], ['INI-002', '80', 'Passerelle']])
  })

  it('tout est texte : une formule reste une formule écrite, jamais évaluée', () => {
    expect(lire('a;b\n=1+1;@SUM(A1)\n')?.feuilles[0]?.lignes[1]).toEqual(['=1+1', '@SUM(A1)'])
  })

  it('gère les guillemets, les séparateurs et retours à la ligne dans un champ, et les cellules vides', () => {
    expect(lire('a,b,c\n"x, y","il dit ""oui""\nsuite",\n')?.feuilles[0]?.lignes).toEqual([['a', 'b', 'c'], ['x, y', 'il dit "oui"\nsuite', null]])
  })

  it('lit de l\'UTF-8 (avec BOM) puis, sinon, du Windows-1252', () => {
    expect(lire(new Uint8Array([0xef, 0xbb, 0xbf, ...strToU8('titre;n\nÉtat;1')]))?.feuilles[0]?.lignes[1]).toEqual(['État', '1'])
    // « É » en Windows-1252 : 0xC9, invalide en UTF-8.
    expect(lire(new Uint8Array([0x74, 0x3b, 0x6e, 0x0a, 0xc9, 0x74, 0x61, 0x74, 0x3b, 0x31]))?.feuilles[0]?.lignes[1]).toEqual(['État', '1'])
  })

  it('refuse un fichier vide, binaire, de plus de 5 002 lignes ou de plus de 150 colonnes', () => {
    expect(csv.lire(strToU8('  \n '))).toMatchObject({ ok: false, erreur: { raison: 'illisible' } })
    expect(csv.lire(new Uint8Array([1, 0, 2]))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(csv.lire(strToU8(Array.from({ length: 5100 }, (_, i) => `x;${String(i)}`).join('\n')))).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
    expect(csv.lire(strToU8(Array.from({ length: 151 }, (_, i) => `c${String(i)}`).join(';') + '\n' + Array.from({ length: 151 }, () => '1').join(';')))).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
  })
})

describe('EcrivainXlsx : mise en forme et injection de formule', () => {
  const classeur: Classeur = { feuilles: [{ nom: 'arbitrage_initiatives', lignes: [['ligne', 'id', 'priorite'], [3, 'INI-001', 'P9'], [4, null, '=cmd|\' /C calc\'!A0'], [5, '+33 6', '@SUM(1)'], [6, '-1', 'ok']] }, { nom: 'listes', lignes: [['P1'], ['P2']] }] }
  const mise = { surlignees: [{ feuille: 'arbitrage_initiatives', ligne: 2, colonne: 3 }, { feuille: 'arbitrage_initiatives', ligne: 3, colonne: 2 }], listes: [{ feuille: 'arbitrage_initiatives', plage: 'C2:C5', source: "'listes'!$A$1:$A$2" }], largeurs: [{ feuille: 'arbitrage_initiatives', colonne: 3, largeur: 30 }] }
  const octets = new EcrivainXlsx().ecrire(classeur, mise)
  const xml = (nom: string): string => {
    const parties = dezipper(octets)
    return parties[nom] ?? ''
  }

  it('marque tout texte qui commence par =, +, - ou @ en quotePrefix, sans changer le texte : aucune cellule ne devient une formule', () => {
    const f = xml('xl/worksheets/sheet1.xml')
    expect(f).not.toMatch(/<f[ >]/)
    const lu = new LecteurXlsx().lire(octets)
    expect(lu).toMatchObject({ ok: true })
    if (!lu.ok) return
    const lignes = lu.valeur.feuilles[0]?.lignes ?? []
    expect(lignes[2]).toEqual([4, null, "=cmd|' /C calc'!A0"])
    expect(lignes[3]).toEqual([5, '+33 6', '@SUM(1)'])
    expect(lignes[4]).toEqual([6, '-1', 'ok'])
    expect(xml('xl/styles.xml')).toContain('quotePrefix="1"')
    expect((f.match(/ s="[78]"/g) ?? []).length).toBe(4)
  })

  it('surligne les cellules demandées (un seul style), même vides, pose la liste de validation et la largeur', () => {
    const f = xml('xl/worksheets/sheet1.xml')
    expect(f).toContain('<c r="C2" t="inlineStr" s="6">')
    expect(f).toContain('<c r="B3" s="6"/>')
    expect(f.match(/s="6"/g)).toHaveLength(2)
    expect(f).toContain('<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="C2:C5"><formula1>\'listes\'!$A$1:$A$2</formula1></dataValidation>')
    expect(f).toContain('<col min="3" max="3" width="30" customWidth="1"/>')
  })

  it('les textes sont en format texte (« P1 », « 2027-T3 » ne sont pas transformés par Excel) et le fichier se relit en mode `refuser`', () => {
    expect(xml('xl/worksheets/sheet1.xml')).toContain('s="4"')
    expect(new LecteurXlsx().lire(octets, { formules: 'refuser' })).toMatchObject({ ok: true })
  })

  it('la seule formule du fichier est celle d\'une liste de validation', () => {
    const toutes = Object.values(dezipper(octets)).join('')
    expect([...toutes.matchAll(/<f[ >]/g)]).toHaveLength(0)
    expect([...toutes.matchAll(/<formula1>/g)]).toHaveLength(1)
  })

  it('refuse une plage ou une source de liste mal formée (jamais de formule libre)', () => {
    const ecrire = (source: string, plage = 'C2:C5'): Uint8Array => new EcrivainXlsx().ecrire(classeur, { surlignees: [], listes: [{ feuille: 'listes', plage, source }] })
    expect(() => ecrire('1+1')).toThrow('mise_en_forme_invalide')
    expect(() => ecrire("'listes'!$A$1:$A$2", 'C2:C5"/><x')).toThrow('mise_en_forme_invalide')
    expect(() => ecrire("'listes'!$A$1:$A$2")).not.toThrow()
  })

  it('sans mise en forme, un classeur reste lisible par le lecteur et sans formule', () => {
    expect(new LecteurXlsx().lire(classeurVersXlsx(classeur))).toMatchObject({ ok: true })
  })
})

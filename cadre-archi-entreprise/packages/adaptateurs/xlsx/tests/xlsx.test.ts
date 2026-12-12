import { strToU8, zipSync } from 'fflate'
import { FEUILLE_NOTATION, FEUILLES_COLLECTE, FEUILLES_XLSX, GABARITS, NOMS_GABARITS, LANGUES, type Classeur } from '@cadre/application'
import { describe, expect, it } from 'vitest'
import { classeurVersXlsx, FabriqueGabaritsXlsx, gabaritFr, LecteurXlsx } from '../src/index.ts'

const lecteur = new LecteurXlsx()
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'

/** xlsx minimal écrit à la main, comme le ferait un autre tableur : parties et feuille au choix. */
const fichier = (
  feuille: string,
  options: { partages?: string; styles?: string; types?: string; extra?: Record<string, string | Uint8Array>; classeur?: string } = {},
): Uint8Array =>
  zipSync({
    '[Content_Types].xml': strToU8(`<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${options.types ?? ''}</Types>`),
    'xl/workbook.xml': strToU8(
      options.classeur ?? `<workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="regles" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/></Relationships>'),
    'xl/worksheets/sheet1.xml': strToU8(`<worksheet ${NS}><sheetData>${feuille}</sheetData></worksheet>`),
    ...(options.partages === undefined ? {} : { 'xl/sharedStrings.xml': strToU8(`<sst ${NS}>${options.partages}</sst>`) }),
    ...(options.styles === undefined ? {} : { 'xl/styles.xml': strToU8(`<styleSheet ${NS}>${options.styles}</styleSheet>`) }),
    ...Object.fromEntries(Object.entries(options.extra ?? {}).map(([k, v]) => [k, typeof v === 'string' ? strToU8(v) : v])),
  })

describe('lecture : aller-retour avec l\'écriture', () => {
  it('relit sans perte textes, nombres, booléens, accents et caractères spéciaux', () => {
    const classeur: Classeur = {
      feuilles: [{ nom: 'regles', lignes: [['id', 'titre'], ['REG-DON-01', 'Données <chiffrées> & "sûres"'], [null, 2027, true, 'a;b']] }],
    }
    const lu = lecteur.lire(classeurVersXlsx(classeur))
    expect(lu).toEqual({ ok: true, valeur: { feuilles: [{ nom: 'regles', lignes: [['id', 'titre'], ['REG-DON-01', 'Données <chiffrées> & "sûres"'], [null, 2027, true, 'a;b']] }] } })
  })

  it.each(NOMS_GABARITS)('le gabarit %s se relit : clés en ligne 1, libellés en ligne 2, feuille d\'aide en tête', (nom) => {
    const lu = lecteur.lire(new FabriqueGabaritsXlsx().produire(nom, 'fr'))
    expect(lu.ok).toBe(true)
    if (!lu.ok) return
    expect(lu.valeur.feuilles[0]?.nom).toBe(gabaritFr.aide.feuille)
    const donnees = lu.valeur.feuilles.slice(1)
    expect(donnees.map((f) => f.nom)).toEqual(GABARITS[nom].map((f) => f.nom))
    for (const [i, feuille] of donnees.entries()) {
      const attendu = GABARITS[nom][i]?.colonnes ?? []
      expect(feuille.lignes[0]).toEqual(attendu.map((c) => c.cle))
      expect(feuille.lignes[1]?.length).toBe(attendu.length)
      expect(feuille.lignes).toHaveLength(2)
    }
  })
})

describe('gabarits : colonnes et libellés alignés sur les schémas', () => {
  it('chaque colonne et chaque code a son libellé, et aucun libellé n\'est orphelin', () => {
    // La feuille de notation (UX-E10-F14) n'est pas un gabarit d'import du référentiel, mais ses libellés sont dans la même langue.
    const feuilles = [...new Set([...FEUILLES_XLSX, ...FEUILLES_COLLECTE, FEUILLE_NOTATION])]
    const colonnes = feuilles.flatMap((f) => f.colonnes.map((c) => `${f.nom}.${c.cle}`))
    expect(Object.keys(gabaritFr.colonnes).sort()).toEqual(colonnes.sort())
    const codes = new Set(feuilles.flatMap((f) => f.colonnes.flatMap((c) => ('valeurs' in c ? c.valeurs ?? [] : []).map((v) => `${c.cle}.${v}`))))
    expect(Object.keys(gabaritFr.codes).sort()).toEqual([...codes].sort())
    for (const f of feuilles) expect(gabaritFr.feuilles[f.nom], f.nom).toMatch(/\S/)
  })

  it('il y a une langue par code de langue déclaré', () => {
    expect(LANGUES).toEqual(['fr'])
  })
})

describe('lecture sûre : données seules', () => {
  const ligne = '<row r="1"><c r="A1" t="inlineStr"><is><t>ok</t></is></c></row>'

  it('refuse une cellule à formule, avec sa position', () => {
    const r = lecteur.lire(fichier('<row r="1"><c r="A1"><v>1</v></c></row><row r="2"><c r="C2"><f>SUM(A1:A1)</f><v>1</v></c></row>'))
    expect(r).toEqual({ ok: false, erreur: { code: 'import_refuse', raison: 'formule', feuille: 'regles', ligne: 2, colonne: 'C' } })
  })

  it('refuse une cellule en erreur (#REF!) comme une formule', () => {
    const r = lecteur.lire(fichier('<row r="1"><c r="A1" t="e"><v>#REF!</v></c></row>'))
    expect(r).toMatchObject({ ok: false, erreur: { raison: 'formule' } })
  })

  it('refuse les macros : projet VBA ou type de contenu macro', () => {
    expect(lecteur.lire(fichier(ligne, { extra: { 'xl/vbaProject.bin': new Uint8Array([1, 2, 3]) } }))).toMatchObject({ ok: false, erreur: { raison: 'macros' } })
    expect(lecteur.lire(fichier(ligne, { types: '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.ms-excel.sheet.macroEnabled.main+xml"/>' }))).toMatchObject({
      ok: false, erreur: { raison: 'macros' },
    })
  })

  it('refuse les liens externes', () => {
    expect(lecteur.lire(fichier(ligne, { extra: { 'xl/externalLinks/externalLink1.xml': '<externalLink/>' } }))).toMatchObject({ ok: false, erreur: { raison: 'liens_externes' } })
  })

  it('refuse une entité ou un DOCTYPE XML sans jamais les développer (pas d\'XXE)', () => {
    const xxe = `<?xml version="1.0"?><!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><worksheet ${NS}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>&e;</t></is></c></row></sheetData></worksheet>`
    const r = lecteur.lire(fichier('', { extra: { 'xl/worksheets/sheet1.xml': xxe } }))
    expect(r).toMatchObject({ ok: false, erreur: { raison: 'format' } })
  })

  it('refuse ce qui n\'est pas un xlsx : texte, zip sans classeur, zip tronqué', () => {
    expect(lecteur.lire(strToU8('a;b\n1;2'))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lecteur.lire(zipSync({ 'a.txt': strToU8('x') }))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    const entier = fichier(ligne)
    expect(lecteur.lire(entier.subarray(0, Math.floor(entier.length / 2)))).toMatchObject({ ok: false })
  })

  it('refuse une bombe de décompression avant de la décompresser entièrement', () => {
    const gros = new Uint8Array(60 * 1024 * 1024)
    const bombe = zipSync({ 'xl/worksheets/sheet1.xml': gros }, { level: 9 })
    expect(bombe.length).toBeLessThan(200_000)
    const debut = Date.now()
    expect(lecteur.lire(bombe)).toMatchObject({ ok: false })
    expect(Date.now() - debut).toBeLessThan(5000)
  })

  it('refuse plus de lignes ou de colonnes que la limite', () => {
    expect(lecteur.lire(fichier('<row r="6000"><c r="A6000" t="inlineStr"><is><t>x</t></is></c></row>'))).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
    expect(lecteur.lire(fichier('<row r="1"><c r="ZZ1" t="inlineStr"><is><t>x</t></is></c></row>'))).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
  })

  it('tolère les parties binaires légitimes (réglages d\'imprimante)', () => {
    const r = lecteur.lire(fichier(ligne, { extra: { 'xl/printerSettings/printerSettings1.bin': new Uint8Array([1]) } }))
    expect(r.ok).toBe(true)
  })

  it('lit chaînes partagées, texte riche, booléens et dates de cellule (série Excel), pas les nombres ordinaires', () => {
    const r = lecteur.lire(
      fichier(
        '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="b"><v>1</v></c><c r="D1" s="1"><v>46295</v></c><c r="E1"><v>2027</v></c><c r="F1" s="2"><v>2027</v></c></row>',
        {
          partages: '<si><t>Données</t></si><si><r><t>Riche </t></r><r><t>texte</t></r></si>',
          styles: '<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/></cellXfs>',
        },
      ),
    )
    expect(r).toEqual({ ok: true, valeur: { feuilles: [{ nom: 'regles', lignes: [['Données', 'Riche texte', true, '2026-09-30', 2027, '1905-07-19']] }] } })
  })

  it('une chaîne partagée inexistante est une erreur de structure, pas un plantage', () => {
    expect(lecteur.lire(fichier('<row r="1"><c r="A1" t="s"><v>9</v></c></row>'))).toMatchObject({ ok: false, erreur: { raison: 'structure' } })
  })
})

describe('durcissement (audit)', () => {
  it('un code de format hostile de 8 000 « [ » (le plus long que l’analyseur XML laisse passer) est traité vite et ne rend pas la cellule date', () => {
    const hostile = '['.repeat(8000)
    const debut = Date.now()
    const r = lecteur.lire(fichier('<row r="1"><c r="A1" s="1"><v>2027</v></c></row>', { styles: `<numFmts count="1"><numFmt numFmtId="164" formatCode="${hostile}"/></numFmts><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs>` }))
    expect(Date.now() - debut).toBeLessThan(2000)
    expect(r).toEqual({ ok: true, valeur: { feuilles: [{ nom: 'regles', lignes: [[2027]] }] } })
  })
  it('une bombe de décompression est arrêtée au plafond avec la raison « taille » et une mémoire bornée', () => {
    const avant = process.memoryUsage().rss
    const bombe = zipSync({ 'xl/worksheets/sheet1.xml': new Uint8Array(300 * 1024 * 1024) }, { level: 9 })
    const base = process.memoryUsage().rss
    const debut = Date.now()
    expect(lecteur.lire(bombe)).toEqual({ ok: false, erreur: { code: 'import_refuse', raison: 'taille' } })
    expect(Date.now() - debut).toBeLessThan(5000)
    // Sans plafond en flux, 300 Mo décompressés d'un coup : on exige bien moins.
    expect(process.memoryUsage().rss - base).toBeLessThan(250 * 1024 * 1024)
    expect(avant).toBeGreaterThan(0)
  }, 120_000)

  it('un mot d\'attribut démesuré ne bloque pas la boucle d\'événements (pas de ReDoS)', () => {
    const piege = `<worksheet ${NS}><sheetData><row r="1"><c r="A1" ${'a'.repeat(7000)}/></row></sheetData></worksheet>`
    const debut = Date.now()
    lecteur.lire(fichier('', { extra: { 'xl/worksheets/sheet1.xml': piege } }))
    expect(Date.now() - debut).toBeLessThan(500)
    const gros = `<worksheet ${NS}><sheetData><row r="1"><c r="A1" ${'a'.repeat(200_000)}/></row></sheetData></worksheet>`
    const t = Date.now()
    expect(lecteur.lire(fichier('', { extra: { 'xl/worksheets/sheet1.xml': gros } }))).toMatchObject({ ok: false })
    expect(Date.now() - t).toBeLessThan(500)
  })

  it('refuse un arbre XML aux éléments démesurés', () => {
    const cellules = '<c/>'.repeat(700_000)
    expect(lecteur.lire(fichier(`<row r="1">${cellules}</row>`))).toMatchObject({ ok: false })
  })

  it('un nom de feuille démesuré est tronqué dans l\'erreur', () => {
    const nom = 'x'.repeat(5000)
    const classeur = `<workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${nom}" sheetId="1" r:id="rId9"/></sheets></workbook>`
    const r = lecteur.lire(fichier('', { classeur }))
    expect(r).toMatchObject({ ok: false, erreur: { raison: 'structure' } })
    expect(JSON.stringify(r).length).toBeLessThan(300)
  })

  it('décode les séquences _xHHHH_ d\'Excel dans les chaînes', () => {
    const r = lecteur.lire(fichier('<row r="1"><c r="A1" t="s"><v>0</v></c></row>', { partages: '<si><t>ligne1_x000D_\nligne2</t></si>' }))
    expect(r).toMatchObject({ ok: true, valeur: { feuilles: [{ lignes: [['ligne1\r\nligne2']] }] } })
  })
})

describe('gabarit des initiatives (L4-E01-F04)', () => {
  const lu = lecteur.lire(new FabriqueGabaritsXlsx().produire('initiatives', 'fr'))
  const feuilles = lu.ok ? lu.valeur.feuilles : []

  it('porte portefeuille, origine et date souhaitée, et une feuille « lots » sans colonne d\'ID (attribué par l\'outil)', () => {
    const initiatives = feuilles.find((f) => f.nom === 'initiatives')
    expect(initiatives?.lignes[0]).toEqual(expect.arrayContaining(['portefeuille', 'origine', 'dateSouhaitee']))
    const lots = feuilles.find((f) => f.nom === 'lots')
    expect(lots?.lignes[0]).toEqual(['initiative', 'titre', 'statut', 'livrables', 'dependDe', 'applications'])
    expect(lots?.lignes[0]).not.toContain('id')
  })

  it('la feuille d\'aide décrit les nouvelles colonnes et dit qu\'un code inconnu est signalé', () => {
    const aide = JSON.stringify(feuilles[0]?.lignes)
    expect(aide).toContain('Portefeuille')
    expect(aide).toContain('signalé à la revue')
    expect(aide).toContain('2027-T3')
    expect(aide).toContain('attribué par l’outil')
  })
})

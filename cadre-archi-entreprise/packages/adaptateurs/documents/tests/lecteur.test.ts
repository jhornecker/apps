import { strToU8, zipSync, zlibSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { LecteurDocumentsFichiers } from '../src/index.ts'

const lecteur = new LecteurDocumentsFichiers()
const lire = (nom: string, octets: Uint8Array) => lecteur.lire({ nom, octets })

const TYPES = '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/x" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>'
const paragraphe = (...runs: string[]) => `<a:p>${runs.map((r) => `<a:r><a:t>${r}</a:t></a:r>`).join('')}</a:p>`
const diapo = (...paragraphes: string[]) => `<p:sld xmlns:a="a" xmlns:p="p"><p:cSld><p:spTree>${paragraphes.join('')}</p:spTree></p:cSld></p:sld>`
const pptx = (parties: Record<string, string> = {}) =>
  zipSync(Object.fromEntries(Object.entries({
    '[Content_Types].xml': TYPES,
    'ppt/presentation.xml': '<p:presentation xmlns:p="p"/>',
    'ppt/slides/slide1.xml': diapo(paragraphe('Les échanges ', 'passent par une API'), paragraphe('Vision &amp; cible')),
    'ppt/slides/slide10.xml': diapo(paragraphe('Dixième')),
    'ppt/slides/slide2.xml': diapo(paragraphe('Deuxième')),
    'ppt/notesSlides/notesSlide1.xml': diapo(paragraphe('Notes privées')),
    ...parties,
  }).map(([k, v]) => [k, strToU8(v)])))

const para = (texte: string, style?: string) => `<w:p>${style === undefined ? '' : `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>`}<w:r><w:t>${texte}</w:t></w:r></w:p>`
const docx = (corps: string, parties: Record<string, string> = {}) =>
  zipSync(Object.fromEntries(Object.entries({ '[Content_Types].xml': TYPES, 'word/document.xml': `<w:document xmlns:w="w"><w:body>${corps}</w:body></w:document>`, ...parties }).map(([k, v]) => [k, strToU8(v)])))

describe('txt (UX-E13-L3)', () => {
  it('un passage par paragraphe non vide, repère « § n », texte nettoyé', () => {
    const r = lire('courriel.txt', strToU8('Bonjour,\n\nLe projet démarrera au T3 2027.\r\n\n\n\nBudget : 300 k.\nPorteur : m.martin\n'))
    expect(r).toEqual({ ok: true, valeur: { format: 'txt', passages: [
      { repere: '§ 1', texte: 'Bonjour,' },
      { repere: '§ 2', texte: 'Le projet démarrera au T3 2027.' },
      { repere: '§ 3', texte: 'Budget : 300 k.\nPorteur : m.martin' },
    ] } })
  })

  it('retire les caractères de direction et de largeur nulle qui cachent du texte', () => {
    const r = lire('piege.txt', strToU8('Démarrage\u202e au T3\u200b 2027\u0007'))
    expect(r).toMatchObject({ ok: true, valeur: { passages: [{ repere: '§ 1', texte: 'Démarrage au T3 2027' }] } })
  })

  it('refuse un octet nul, du latin-1, un fichier vide, et déclare illisible un fichier blanc', () => {
    expect(lire('a.txt', new Uint8Array([0x61, 0, 0x62]))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('a.txt', new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('a.txt', new Uint8Array())).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('a.txt', strToU8(' \n\n \n'))).toMatchObject({ ok: false, erreur: { raison: 'illisible' } })
  })

  it('un paragraphe très long est coupé en passages du même repère ; un document d\'un million de caractères est refusé', () => {
    const r = lire('long.txt', strToU8('mot '.repeat(10_000)))
    expect(r.ok && r.valeur.passages.length).toBe(2)
    expect(r.ok && r.valeur.passages.every((p) => p.repere === '§ 1' && p.texte.length <= 20_000)).toBe(true)
    expect(lire('enorme.txt', strToU8(`${'a'.repeat(900)}\n\n`.repeat(1200)))).toMatchObject({ ok: false, erreur: { raison: 'trop_long' } })
  })

  it('l\'extension est insensible à la casse et ne se laisse pas contourner', () => {
    expect(lire('NOTES.TXT', strToU8('un mot'))).toMatchObject({ ok: true, valeur: { format: 'txt' } })
    expect(lire('x.txt.exe', strToU8('un mot'))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
  })
})

describe('pptx', () => {
  it('extrait le texte par diapositive, dans l\'ordre numérique, entités décodées, notes ignorées', () => {
    const r = lire('plan.pptx', pptx())
    expect(r).toEqual({ ok: true, valeur: { format: 'pptx', passages: [
      { repere: 'diapositive 1', texte: 'Les échanges passent par une API\nVision & cible' },
      { repere: 'diapositive 2', texte: 'Deuxième' },
      { repere: 'diapositive 10', texte: 'Dixième' },
    ] } })
    expect(JSON.stringify(r)).not.toContain('Notes privées')
  })

  it.each([
    ['macros (vbaProject)', pptx({ 'ppt/vbaProject.bin': 'x' }), 'macros'],
    ['types de contenu macroEnabled', pptx({ '[Content_Types].xml': `${TYPES}<!-- macroEnabled -->` }), 'macros'],
    ['DOCTYPE', pptx({ 'ppt/slides/slide1.xml': '<!DOCTYPE x [<!ENTITY a "b">]><p:sld/>' }), 'structure'],
    ['sans presentation.xml', zipSync({ '[Content_Types].xml': strToU8(TYPES) }), 'format'],
    ['sans texte', pptx({ 'ppt/slides/slide1.xml': diapo(), 'ppt/slides/slide10.xml': diapo(), 'ppt/slides/slide2.xml': diapo() }), 'illisible'],
  ])('refuse : %s', (_nom, octets, raison) => {
    expect(lire('x.pptx', octets)).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison } })
  })

  it('refuse une bombe de décompression au plafond', () => {
    const bombe = zipSync({ '[Content_Types].xml': strToU8(TYPES), 'ppt/presentation.xml': strToU8('<p/>'), 'ppt/slides/slide1.xml': new Uint8Array(45 * 1024 * 1024).fill(32) })
    expect(bombe.length).toBeLessThan(200_000)
    expect(lire('x.pptx', bombe)).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
  })

  it('refuse une archive tronquée et un faux zip', () => {
    const bon = pptx()
    expect(lire('x.pptx', bon.subarray(0, 60))).toMatchObject({ ok: false, erreur: { code: 'import_refuse' } })
    expect(lire('x.pptx', strToU8('pas un zip'))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
  })

  it('ne lit pas un texte caché par des caractères de contrôle ou de sens d\'écriture', () => {
    const r = lire('x.pptx', pptx({ 'ppt/slides/slide1.xml': diapo(paragraphe('a\u202eb​c\u0007d')) }))
    expect(r.ok && r.valeur.passages[0]?.texte).toBe('abcd')
  })
})

describe('docx', () => {
  it('regroupe les paragraphes sous le dernier titre', () => {
    const r = lire('note.docx', docx(para('Intro') + para('Cible', 'Heading1') + para('Le SI cible') + para('Détails', 'Titre2') + para('Suite')))
    expect(r).toEqual({ ok: true, valeur: { format: 'docx', passages: [
      { repere: 'début', texte: 'Intro' },
      { repere: '§ Cible', texte: 'Cible\nLe SI cible' },
      { repere: '§ Détails', texte: 'Détails\nSuite' },
    ] } })
  })

  it('refuse macros, DOCTYPE et document sans corps', () => {
    expect(lire('x.docx', docx(para('a'), { 'word/vbaProject.bin': 'x' }))).toMatchObject({ ok: false, erreur: { raison: 'macros' } })
    expect(lire('x.docx', docx(para('a'), { 'word/document.xml': '<!DOCTYPE x><w:document/>' }))).toMatchObject({ ok: false, erreur: { raison: 'structure' } })
    expect(lire('x.docx', zipSync({ '[Content_Types].xml': strToU8(TYPES) }))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
  })

  it('un lien externe ou un objet intégré n\'est ni suivi ni lu', () => {
    const r = lire('x.docx', docx(para('Texte') + '<w:hyperlink r:id="r1"><w:r><w:t>lien</w:t></w:r></w:hyperlink>', { 'word/embeddings/oleObject1.bin': 'secret', 'word/_rels/document.xml.rels': '<Relationship Target="http://exemple.invalid/x" TargetMode="External"/>' }))
    expect(r.ok && r.valeur.passages[0]?.texte).toContain('Texte')
    expect(JSON.stringify(r)).not.toContain('secret')
  })
})

describe('markdown', () => {
  it('découpe par titres et garde le texte tel quel (non interprété)', () => {
    const r = lire('regles.md', strToU8('Préambule\n\n# Cible\nUne <script>alert(1)</script> ligne\n## Détail ##\nsuite\n'))
    expect(r).toMatchObject({ ok: true, valeur: { format: 'md', passages: [
      { repere: 'début', texte: 'Préambule' },
      { repere: '§ Cible', texte: '# Cible\nUne <script>alert(1)</script> ligne' },
      { repere: '§ Détail', texte: '## Détail ##\nsuite' },
    ] } })
  })

  it('reconnaît les titres de 1 à 6 dièses, avec ou sans dièses de fermeture et espaces de fin', () => {
    const r = lire('t.md', strToU8('# Un  \n###### Six ###\n####### Sept\n#Collé\nLigne\n## Fin #'))
    expect(r).toMatchObject({ ok: true, valeur: { passages: [
      { repere: '§ Un', texte: '# Un' },
      { repere: '§ Six', texte: '###### Six ###\n####### Sept\n#Collé\nLigne' },
      { repere: '§ Fin', texte: '## Fin #' },
    ] } })
  })

  it('une ligne de titre pathologique reste en temps linéaire (non-régression ReDoS)', () => {
    for (const piege of [`# a${' '.repeat(100_000)}b`, `# a${'# '.repeat(50_000)}b`, `#${' #'.repeat(50_000)}`, `# ${'a '.repeat(50_000)}\t`]) {
      const debut = Date.now()
      expect(lire('piege.md', strToU8(piege)).ok).toBe(true)
      expect(Date.now() - debut).toBeLessThan(1000)
    }
  })

  it('refuse un octet nul, un UTF-8 invalide, un fichier vide ou blanc', () => {
    expect(lire('a.md', new Uint8Array([0x61, 0, 0x62]))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('a.md', new Uint8Array([0xff, 0xfe, 0x41]))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('a.md', new Uint8Array())).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('a.md', strToU8('  \n \n'))).toMatchObject({ ok: false, erreur: { raison: 'illisible' } })
  })

  it('un texte très long est coupé en passages du même repère', () => {
    const r = lire('a.md', strToU8(`# T\n${'mot '.repeat(10_000)}`))
    expect(r.ok && r.valeur.passages.length).toBe(3)
    expect(r.ok && r.valeur.passages.every((p) => p.texte.length <= 20_000)).toBe(true)
  })
})

/** PDF minimal : objets, flux de contenu (compressé ou non) et pied de page ; suffisant pour le lecteur. */
const pdf = (flux: Array<{ contenu: string; compresse?: boolean; extra?: string }>, entete = '%PDF-1.4\n', fin = 'trailer\n<< /Root 1 0 R >>\n%%EOF') => {
  const morceaux: Uint8Array[] = [strToU8(entete)]
  flux.forEach((f, i) => {
    const donnees = f.compresse === false ? strToU8(f.contenu) : zlibSync(strToU8(f.contenu))
    morceaux.push(strToU8(`${i + 1} 0 obj\n<< /Length ${donnees.length} ${f.compresse === false ? '' : '/Filter /FlateDecode'} ${f.extra ?? ''} >>\nstream\n`), donnees, strToU8('\nendstream\nendobj\n'))
  })
  morceaux.push(strToU8(fin))
  const sortie = new Uint8Array(morceaux.reduce((n, m) => n + m.length, 0))
  let p = 0
  for (const m of morceaux) {
    sortie.set(m, p)
    p += m.length
  }
  return sortie
}
const PAGE1 = 'BT /F1 12 Tf 72 700 Td (Les \\351changes passent par une API \\(publi\\351e\\)) Tj 0 -14 Td [(Chiffrement) -300 (au repos)] TJ ET'
const PAGE2 = 'BT /F1 12 Tf 1 0 0 1 72 700 Tm (Deuxi\\350me page avec du texte lisible) Tj ET'

describe('pdf', () => {
  it('extrait le texte des flux compressés et non compressés, un passage par page', () => {
    const r = lire('s.pdf', pdf([{ contenu: PAGE1 }, { contenu: PAGE2, compresse: false }]))
    expect(r).toEqual({ ok: true, valeur: { format: 'pdf', passages: [
      { repere: 'p. 1', texte: 'Les échanges passent par une API (publiée) \nChiffrement au repos'.replace(') \n', ')\n') },
      { repere: 'p. 2', texte: 'Deuxième page avec du texte lisible' },
    ] } })
  })

  it('ignore les images, les polices et les flux sans texte', () => {
    const r = lire('s.pdf', pdf([{ contenu: 'BT (image) Tj ET', extra: '/Subtype /Image' }, { contenu: 'q 1 0 0 1 0 0 cm Q' }, { contenu: PAGE2 }]))
    expect(r.ok && r.valeur.passages.map((p) => p.texte)).toEqual(['Deuxième page avec du texte lisible'])
  })

  it('refuse un PDF chiffré, scanné (sans texte), à codes de glyphes, tronqué ou qui n\'en est pas un', () => {
    expect(lire('s.pdf', pdf([{ contenu: PAGE1 }], '%PDF-1.4\n', 'trailer << /Encrypt 5 0 R >>'))).toMatchObject({ ok: false, erreur: { raison: 'illisible' } })
    expect(lire('s.pdf', pdf([{ contenu: 'q Q' }]))).toMatchObject({ ok: false, erreur: { raison: 'illisible' } })
    expect(lire('s.pdf', pdf([{ contenu: 'BT <00240025002600270028> Tj ET' }]))).toMatchObject({ ok: false, erreur: { raison: 'illisible' } })
    expect(lire('s.pdf', pdf([{ contenu: PAGE1 }]).subarray(0, 40))).toMatchObject({ ok: false })
    expect(lire('s.pdf', strToU8('PK pas un pdf'))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('s.pdf', zipSync({ a: strToU8('x') }))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
  })

  it('refuse une bombe de décompression (flux démesuré)', () => {
    const bombe = pdf([{ contenu: 'BT (' + ' '.repeat(6 * 1024 * 1024) + ') Tj ET' }])
    expect(bombe.length).toBeLessThan(100_000)
    expect(lire('s.pdf', bombe)).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
  })

  it('arrête une bombe très compressée au plafond, sans tout décompresser', () => {
    const bombe = pdf([{ contenu: 'BT (' + ' '.repeat(300 * 1024 * 1024) + ') Tj ET' }])
    expect(bombe.length).toBeLessThan(1_000_000)
    const debut = Date.now()
    expect(lire('s.pdf', bombe)).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
    expect(Date.now() - debut).toBeLessThan(3000)
  }, 120_000)

  it('lit une chaîne hexadécimale UTF-16 à marque d\'ordre', () => {
    const hex = 'FEFF' + [...'Bonjour le monde entier'].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')
    const r = lire('s.pdf', pdf([{ contenu: `BT <${hex}> Tj ET` }]))
    expect(r.ok && r.valeur.passages[0]?.texte).toBe('Bonjour le monde entier')
  })
})

describe('liste blanche', () => {
  it('refuse les extensions hors liste et les signatures qui ne correspondent pas', () => {
    expect(lire('x.exe', strToU8('x'))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('x.xlsx', pptx())).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('x.pptx', strToU8('# titre'))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('x.docx', pdf([{ contenu: PAGE1 }]))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('x.pdf', pptx())).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(lire('x.md.exe', strToU8('# titre'))).toMatchObject({ ok: false, erreur: { raison: 'format' } })
  })

  it('l\'extension est insensible à la casse', () => {
    expect(lire('PLAN.MD', strToU8('# a\ntexte'))).toMatchObject({ ok: true, valeur: { format: 'md' } })
  })
})

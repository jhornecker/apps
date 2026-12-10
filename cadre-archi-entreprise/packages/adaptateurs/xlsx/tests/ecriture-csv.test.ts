import { describe, expect, it } from 'vitest'
import { EcrivainCsv, LecteurCsv } from '../src/index.ts'

const texte = (o: Uint8Array): string => new TextDecoder('utf-8', { ignoreBOM: true }).decode(o)

describe('EcrivainCsv', () => {
  it('écrit en UTF-8 avec BOM, séparateur « ; », fins de ligne CRLF, cellules vides pour null', () => {
    const o = new EcrivainCsv().ecrire([['Identifiant', 'Titre', 'Note'], ['INI-001', 'Évolution', 4], ['INI-002', null, -3]])
    expect([...o.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(texte(o)).toBe('﻿Identifiant;Titre;Note\r\nINI-001;Évolution;4\r\nINI-002;;-3\r\n')
  })

  it('met entre guillemets le texte qui porte « ; », un guillemet ou un saut de ligne', () => {
    expect(texte(new EcrivainCsv().ecrire([['a;b', 'dit "oui"', 'l1\nl2']]))).toBe('﻿"a;b";"dit ""oui""";"l1\nl2"\r\n')
  })

  it.each(['=1+1', '+SUM(A1)', '-2+3', '@cmd', '\tx', '\rx'])('neutralise le texte injectable %j (jamais une formule)', (v) => {
    const sortie = texte(new EcrivainCsv().ecrire([[v]]))
    expect(sortie.startsWith("﻿'") || sortie.startsWith('﻿"\'')).toBe(true)
  })

  it('se relit tel quel par le lecteur csv, le texte injectable restant du texte', () => {
    const lu = new LecteurCsv().lire(new EcrivainCsv().ecrire([['Titre', 'Tags'], ['=HYPERLINK("x")', 'Impact : finance, ops']]))
    expect(lu.ok && lu.valeur.feuilles[0]?.lignes).toEqual([['Titre', 'Tags'], ["'=HYPERLINK(\"x\")", 'Impact : finance, ops']])
  })
})

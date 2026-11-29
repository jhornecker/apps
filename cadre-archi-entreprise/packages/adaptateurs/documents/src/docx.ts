import type { PassageDocument } from '@cadre/application'
import { verifierSansMacros } from './office.ts'
import { refuser } from './refus.ts'
import { passages } from './texte.ts'
import { textesDe, verifierSansDoctype } from './xml.ts'
import { lireArchive } from './zip.ts'

const UTILE = /^(\[Content_Types\]\.xml|word\/document\.xml)$/
const TITRE = /<w:pStyle\s+w:val="(?:heading|titre)\s*\d*"/i

/** Paragraphes et tableaux regroupés sous le dernier titre (style `Heading`/`Titre`) ; repère `§ <titre>`, `début` avant le premier. */
export const lireDocx = (octets: Uint8Array): PassageDocument[] => {
  const { noms, parties } = lireArchive(octets, UTILE)
  verifierSansMacros(noms, parties.get('[Content_Types].xml'))
  const xml = parties.get('word/document.xml')
  if (xml === undefined) return refuser('format')
  verifierSansDoctype(xml)
  const sortie: PassageDocument[] = []
  let repere = 'début'
  let lignes: string[] = []
  const clore = (): void => {
    sortie.push(...passages(repere, lignes.join('\n')))
    lignes = []
  }
  for (const p of xml.split('</w:p>')) {
    const texte = textesDe(p, 'w:t').join('').trim()
    if (texte === '') continue
    if (TITRE.test(p)) {
      clore()
      repere = `§ ${texte}`
    }
    lignes.push(texte)
  }
  clore()
  return sortie
}

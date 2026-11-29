import type { PassageDocument } from '@cadre/application'
import { verifierSansMacros } from './office.ts'
import { refuser } from './refus.ts'
import { passages } from './texte.ts'
import { textesDe, verifierSansDoctype } from './xml.ts'
import { lireArchive } from './zip.ts'

/** Parties utiles seulement : diapositives et types de contenu. Notes, commentaires, objets OLE et médias ne sont pas lus. */
const UTILE = /^(\[Content_Types\]\.xml|ppt\/presentation\.xml|ppt\/slides\/slide\d+\.xml)$/
const DIAPO = /^ppt\/slides\/slide(\d+)\.xml$/

/** Texte des formes et des tableaux, une diapositive par passage (repère `diapositive N`, N = numéro du fichier de la diapositive). */
export const lirePptx = (octets: Uint8Array): PassageDocument[] => {
  const { noms, parties } = lireArchive(octets, UTILE)
  verifierSansMacros(noms, parties.get('[Content_Types].xml'))
  if (!parties.has('ppt/presentation.xml')) return refuser('format')
  const diapos = [...parties.keys()]
    .flatMap((n) => {
      const numero = DIAPO.exec(n)?.[1]
      return numero === undefined ? [] : [{ nom: n, numero: Number(numero) }]
    })
    .sort((a, b) => a.numero - b.numero)
  const sortie: PassageDocument[] = []
  for (const { nom, numero } of diapos) {
    const xml = parties.get(nom) ?? ''
    verifierSansDoctype(xml)
    const lignes = xml.split('</a:p>').map((p) => textesDe(p, 'a:t').join('').trim()).filter((l) => l !== '')
    sortie.push(...passages(`diapositive ${String(numero)}`, lignes.join('\n')))
  }
  return sortie
}

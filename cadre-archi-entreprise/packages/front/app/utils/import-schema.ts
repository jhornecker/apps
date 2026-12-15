import type { EtatSchema, ElementEdite } from '~/utils/editeur-schema'
import type { PropositionImportApi } from '~/utils/schemas'

/** Import d'une image ou d'une diapositive dans l'éditeur (UX-E22 § 2.9) : formats, plafonds (ceux du serveur), lecture locale du fichier, boîtes libres. */
export const IMAGE_MAX_MO = 5
export const PPTX_MAX_MO = 20
export const CONSIGNE_MAX = 500
export type GenreFichier = 'png' | 'jpeg' | 'pptx'
const MO = 1024 * 1024

/** Genre d'un fichier d'après son nom (le serveur, lui, ne regarde que la signature des octets). */
export const genreDe = (nom: string): GenreFichier | null => {
  const fin = nom.toLowerCase().split('.').pop() ?? ''
  if (fin === 'png') return 'png'
  if (fin === 'jpg' || fin === 'jpeg') return 'jpeg'
  return fin === 'pptx' ? 'pptx' : null
}
export const plafondMo = (genre: GenreFichier): number => (genre === 'pptx' ? PPTX_MAX_MO : IMAGE_MAX_MO)
export const depasse = (genre: GenreFichier, octets: number): boolean => octets > plafondMo(genre) * MO

/** Taille lisible, en Mo avec une décimale (virgule française), en Ko sous 100 Ko. */
export const tailleLisible = (octets: number): { valeur: string; unite: 'ko' | 'mo' } =>
  octets < MO / 10 ? { valeur: String(Math.max(1, Math.round(octets / 1024))), unite: 'ko' } : { valeur: (octets / MO).toFixed(1).replace('.', ','), unite: 'mo' }

/** Octets → base64, par paquets (un fichier de 20 Mo ne passe pas en un seul `apply`). */
export const versBase64 = (octets: Uint8Array): string => {
  let texte = ''
  for (let i = 0; i < octets.length; i += 0x8000) texte += String.fromCharCode(...octets.subarray(i, i + 0x8000))
  return btoa(texte)
}

/**
 * Nombre de diapositives d'un pptx, lu dans le répertoire central de l'archive (entrées `ppt/slides/slideN.xml`), sans rien décompresser.
 * `null` si l'archive ne se laisse pas lire : le serveur dira s'il peut la lire, le sélecteur retombe sur une saisie libre.
 */
export const compterDiapositives = (octets: Uint8Array): number | null => {
  const v = new DataView(octets.buffer, octets.byteOffset, octets.byteLength)
  let fin = -1
  for (let i = octets.length - 22; i >= Math.max(0, octets.length - 22 - 65_535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { fin = i; break }
  }
  if (fin < 0) return null
  const nombre = v.getUint16(fin + 10, true)
  let p = v.getUint32(fin + 16, true)
  let n = 0
  const noms = new TextDecoder()
  for (let i = 0; i < nombre; i++) {
    if (p + 46 > octets.length || v.getUint32(p, true) !== 0x02014b50) return null
    const l = v.getUint16(p + 28, true)
    if (/^ppt\/slides\/slide\d+\.xml$/.test(noms.decode(octets.subarray(p + 46, p + 46 + l)))) n++
    p += 46 + l + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)
  }
  return n > 0 ? n : null
}

/** Boîtes proposées sans fiche du référentiel qui pourraient en avoir une (application, système externe) : à relier ou à laisser libres. */
export const boitesLibres = (p: PropositionImportApi): ElementEdite[] =>
  etatDe(p).elements.filter((e) => e.application === null && (e.type === 'application' || e.type === 'externe'))

/** Boîtes rapprochées du référentiel, avec leur identifiant d'application. */
export const boitesRapprochees = (p: PropositionImportApi): { cle: string; nom: string; application: string }[] =>
  p.contenu.elements.flatMap((e) => (p.rapprochees.includes(e.cle) && e.application !== null ? [{ cle: e.cle, nom: e.nom, application: e.application }] : []))

/** Contenu proposé → état de l'éditeur : toute boîte a une position (le serveur en pose une à chacune). */
export const etatDe = (p: PropositionImportApi): EtatSchema => ({
  elements: p.contenu.elements.map((e, i) => ({ ...e, x: e.x ?? 40 + (i % 4) * 240, y: e.y ?? 40 + Math.floor(i / 4) * 140 })),
  relations: p.contenu.relations.map((r) => ({ ...r })),
})

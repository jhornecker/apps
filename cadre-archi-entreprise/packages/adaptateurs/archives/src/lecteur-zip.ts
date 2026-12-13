import { Inflate } from 'fflate'
import { err, nomEntreeSur, ok, type LIMITES_CHARGEMENT, type Result } from '@cadre/domaine'
import type { ArchiveLue, FichierArchive, LecteurArchive, RefusArchive } from '@cadre/application'

/**
 * Lecteur de zip en mémoire (LLD `chargement-jeu-donnees.md`, § 7.1). TypeScript et `fflate` seulement : aucun module `node:`,
 * donc utilisable aussi par la maquette dans le navigateur. Aucun accès disque ; les refus se posent par valeur, jamais par exception.
 */

const SIG_FIN = 0x06054b50
const SIG_CENTRAL = 0x02014b50
const SIG_LOCAL = 0x04034b50
const TAILLE_FIN = 22
const TAILLE_CENTRAL = 46
const TAILLE_LOCAL = 30
const COMMENTAIRE_MAX = 0xffff
const TRANCHE = 4096 // un flux deflate gonfle au plus ~1000 fois : une tranche borne le dépassement avant l'arrêt
const MARQUE_ZIP64 = 0xffffffff

type Limites = typeof LIMITES_CHARGEMENT
type Refus = { readonly refus: RefusArchive['code'] }

type EntreeCentrale = {
  readonly nom: string
  readonly methode: number
  readonly drapeaux: number
  readonly crc: number
  readonly tailleCompressee: number
  readonly tailleReelle: number
  readonly decalageLocal: number
}

const refus = (code: RefusArchive['code']): Refus => ({ refus: code })
const estRefus = (v: unknown): v is Refus => typeof v === 'object' && v !== null && 'refus' in v

// CRC-32 (IEEE) -------------------------------------------------------------------------------------------------------------------------

const TABLE_CRC: Uint32Array = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

const crc32 = (octets: Uint8Array): number => {
  let c = 0xffffffff
  for (const o of octets) c = (TABLE_CRC[(c ^ o) & 0xff] ?? 0) ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const sha256Hex = async (octets: Uint8Array): Promise<string> => {
  const copie = new Uint8Array(octets.length) // tampon dédié : `digest` n'accepte pas un SharedArrayBuffer
  copie.set(octets)
  const empreinte = new Uint8Array(await crypto.subtle.digest('SHA-256', copie))
  return Array.from(empreinte, (o) => o.toString(16).padStart(2, '0')).join('')
}

// Annuaire central -----------------------------------------------------------------------------------------------------------------------

const decoderNom = (octets: Uint8Array): string | null => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(octets)
  } catch {
    return null
  }
}

/** Lit l'annuaire central : fin d'archive, puis chaque entrée. Pas de ZIP64, pas d'archive sur plusieurs disques. */
const lireAnnuaire = (octets: Uint8Array, limites: Limites): readonly EntreeCentrale[] | Refus => {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength)
  let fin = -1
  const plancher = Math.max(0, octets.length - TAILLE_FIN - COMMENTAIRE_MAX)
  for (let p = octets.length - TAILLE_FIN; p >= plancher; p--) {
    if (vue.getUint32(p, true) !== SIG_FIN) continue
    if (p + TAILLE_FIN + vue.getUint16(p + 20, true) === octets.length) {
      fin = p
      break
    }
  }
  if (fin < 0) return refus('archive_invalide')
  const disque = vue.getUint16(fin + 4, true)
  const disqueCentral = vue.getUint16(fin + 6, true)
  const nbDisque = vue.getUint16(fin + 8, true)
  const nombre = vue.getUint16(fin + 10, true)
  const tailleCentral = vue.getUint32(fin + 12, true)
  const decalageCentral = vue.getUint32(fin + 16, true)
  if (disque !== 0 || disqueCentral !== 0 || nbDisque !== nombre) return refus('archive_invalide')
  if (nombre === 0xffff || tailleCentral === MARQUE_ZIP64 || decalageCentral === MARQUE_ZIP64) return refus('archive_invalide') // ZIP64
  if (nombre > limites.entrees) return refus('trop_gros')
  if (decalageCentral + tailleCentral > fin) return refus('archive_invalide')

  const entrees: EntreeCentrale[] = []
  let p = decalageCentral
  for (let i = 0; i < nombre; i++) {
    if (p + TAILLE_CENTRAL > fin || vue.getUint32(p, true) !== SIG_CENTRAL) return refus('archive_invalide')
    const hote = vue.getUint8(p + 5)
    const drapeaux = vue.getUint16(p + 8, true)
    const longueurNom = vue.getUint16(p + 28, true)
    const longueurSupp = vue.getUint16(p + 30, true)
    const longueurCommentaire = vue.getUint16(p + 32, true)
    const attributs = vue.getUint32(p + 38, true)
    const suivante = p + TAILLE_CENTRAL + longueurNom + longueurSupp + longueurCommentaire
    if (suivante > fin) return refus('archive_invalide')
    const nom = decoderNom(octets.subarray(p + TAILLE_CENTRAL, p + TAILLE_CENTRAL + longueurNom))
    if (nom === null) return refus('archive_invalide')
    if (!nomEntreeSur(nom)) return refus('archive_dangereuse')
    // Chiffrement (bit 0) ou chiffrement renforcé (bit 6) : refusé.
    if ((drapeaux & 0x41) !== 0) return refus('archive_dangereuse')
    // Type Unix (attributs externes, poids fort) : seuls fichier et dossier passent ; lien, périphérique, tube… refusés.
    if (hote === 3) {
      const type = (attributs >>> 16) & 0xf000
      if (type !== 0 && type !== 0x8000 && type !== 0x4000) return refus('archive_dangereuse')
    }
    const methode = vue.getUint16(p + 10, true)
    if (methode !== 0 && methode !== 8) return refus('archive_dangereuse')
    const tailleCompressee = vue.getUint32(p + 20, true)
    const tailleReelle = vue.getUint32(p + 24, true)
    const decalageLocal = vue.getUint32(p + 42, true)
    if (tailleCompressee === MARQUE_ZIP64 || tailleReelle === MARQUE_ZIP64 || decalageLocal === MARQUE_ZIP64) return refus('archive_invalide')
    entrees.push({ nom, methode, drapeaux, crc: vue.getUint32(p + 16, true), tailleCompressee, tailleReelle, decalageLocal })
    p = suivante
  }
  if (p !== decalageCentral + tailleCentral) return refus('archive_invalide')
  return entrees
}

/** Plafonds sur les tailles DÉCLARÉES, vérifiés avant toute décompression. Rend le refus ou `null`. */
const verifierDeclare = (entrees: readonly EntreeCentrale[], limites: Limites): Refus | null => {
  const vus = new Set<string>()
  let total = 0
  for (const e of entrees) {
    if (vus.has(e.nom)) return refus('archive_dangereuse') // doublon exact : archive ambiguë
    vus.add(e.nom)
    if (e.nom.endsWith('/')) continue
    if (e.methode === 0 && e.tailleCompressee !== e.tailleReelle) return refus('archive_invalide')
    if (e.tailleReelle > limites.octetsParFichier) return refus('trop_gros')
    if (e.tailleReelle > e.tailleCompressee * limites.ratioCompression) return refus('trop_gros') // ratio (une taille nulle compressée ne gonfle rien)
    total += e.tailleReelle
    if (total > limites.octetsDecompresses) return refus('trop_gros')
  }
  return null
}

// Lecture d'une entrée -------------------------------------------------------------------------------------------------------------------

/** Compare l'en-tête local à l'annuaire et rend les octets compressés. */
const donneesCompressees = (octets: Uint8Array, vue: DataView, e: EntreeCentrale, limiteCentral: number): Uint8Array | Refus => {
  const p = e.decalageLocal
  if (p + TAILLE_LOCAL > limiteCentral || vue.getUint32(p, true) !== SIG_LOCAL) return refus('archive_invalide')
  const drapeaux = vue.getUint16(p + 6, true)
  const longueurNom = vue.getUint16(p + 26, true)
  const longueurSupp = vue.getUint16(p + 28, true)
  if ((drapeaux & 0x41) !== 0) return refus('archive_dangereuse')
  if (vue.getUint16(p + 8, true) !== e.methode) return refus('archive_invalide')
  const debutNom = p + TAILLE_LOCAL
  const nomLocal = decoderNom(octets.subarray(debutNom, debutNom + longueurNom))
  if (nomLocal !== e.nom) return refus('archive_invalide')
  // Bit 3 : tailles et CRC repoussés après les données, l'en-tête local les laisse à zéro.
  if ((e.drapeaux & 0x8) === 0 || (drapeaux & 0x8) === 0) {
    if (vue.getUint32(p + 14, true) !== e.crc || vue.getUint32(p + 18, true) !== e.tailleCompressee || vue.getUint32(p + 22, true) !== e.tailleReelle) {
      return refus('archive_invalide')
    }
  }
  const debut = debutNom + longueurNom + longueurSupp
  const finDonnees = debut + e.tailleCompressee
  if (finDonnees > limiteCentral) return refus('archive_invalide')
  return octets.subarray(debut, finDonnees)
}

/**
 * Décompresse en flux : dès que la sortie dépasse la taille déclarée ou le plafond restant, on cesse de produire.
 * Une taille déclarée menteuse est donc arrêtée au plafond, pas après coup.
 */
const decompresser = (compresse: Uint8Array, e: EntreeCentrale, restant: number): Uint8Array | Refus => {
  if (e.methode === 0) return compresse.slice()
  const sortie = new Uint8Array(e.tailleReelle)
  let ecrit = 0
  let depasse = false
  let termine = false
  let panne = false
  try {
    const flux = new Inflate((morceau, fin) => {
      if (fin) termine = true
      if (depasse) return
      if (ecrit + morceau.length > e.tailleReelle || ecrit + morceau.length > restant) {
        depasse = true
        return
      }
      sortie.set(morceau, ecrit)
      ecrit += morceau.length
    })
    for (let o = 0; o < compresse.length && !depasse; o += TRANCHE) {
      flux.push(compresse.subarray(o, o + TRANCHE), o + TRANCHE >= compresse.length)
    }
  } catch {
    panne = true // fflate lève sur un flux corrompu ou tronqué
  }
  if (depasse) return refus('trop_gros')
  if (panne || !termine || ecrit !== e.tailleReelle) return refus('archive_invalide')
  return sortie
}

export class LecteurArchiveZip implements LecteurArchive {
  async lire(octets: Uint8Array, limites: Limites): Promise<Result<ArchiveLue, RefusArchive>> {
    if (octets.length > limites.octetsArchive) return err({ code: 'trop_gros' })
    const entrees = lireAnnuaire(octets, limites)
    if (estRefus(entrees)) return err({ code: entrees.refus })
    const declare = verifierDeclare(entrees, limites)
    if (declare !== null) return err({ code: declare.refus })

    const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength)
    const limiteCentral = octets.length
    const fichiers: FichierArchive[] = []
    let total = 0
    for (const e of entrees) {
      if (e.nom.endsWith('/')) continue // les dossiers n'ont pas de contenu
      const compresse = donneesCompressees(octets, vue, e, limiteCentral)
      if (estRefus(compresse)) return err({ code: compresse.refus })
      const contenu = decompresser(compresse, e, limites.octetsDecompresses - total)
      if (estRefus(contenu)) return err({ code: contenu.refus })
      if (crc32(contenu) !== e.crc) return err({ code: 'archive_invalide' })
      total += contenu.length
      fichiers.push({ chemin: e.nom, contenu, sha256: await sha256Hex(contenu) })
    }
    return ok({ fichiers, octetsDecompresses: total })
  }
}

import { Unzip, UnzipInflate, strFromU8 } from 'fflate'
import type { RaisonImportRefuse } from '@cadre/domaine'
import { refuser } from './refus.ts'

/** Limites : l'archive est lue en flux, jamais décompressée au-delà. */
export const LIMITES_ZIP = { octetsDecompresses: 50 * 1024 * 1024, octetsParPartie: 40 * 1024 * 1024, entrees: 2000 } as const
const TRANCHE = 4096
const SIGNATURE_ZIP = [0x50, 0x4b, 0x03, 0x04]

export const estZip = (octets: Uint8Array): boolean => SIGNATURE_ZIP.every((o, i) => octets[i] === o)

/**
 * Noms de toutes les entrées et contenu des seules parties utiles (`utile`). Une bombe de décompression ou une archive
 * démesurée est refusée au plafond, pas après coup ; rien n'est exécuté ni écrit sur disque.
 */
export const lireArchive = (octets: Uint8Array, utile: RegExp): { noms: string[]; parties: Map<string, string> } => {
  const noms: string[] = []
  const parties = new Map<string, string>()
  const flux = new Unzip()
  flux.register(UnzipInflate)
  let total = 0
  // Les refus se posent par drapeau : lever dans un rappel de fflate corrompt son état interne.
  let refus: RaisonImportRefuse | undefined
  flux.onfile = (f) => {
    noms.push(f.name)
    if (noms.length > LIMITES_ZIP.entrees) refus ??= 'structure'
    if (refus !== undefined || !utile.test(f.name)) return
    const morceaux: Uint8Array[] = []
    let taille = 0
    f.ondata = (e, morceau, fin) => {
      if (refus !== undefined) return
      if (e !== null) {
        refus = 'format'
        return
      }
      taille += morceau.length
      total += morceau.length
      if (taille > LIMITES_ZIP.octetsParPartie || total > LIMITES_ZIP.octetsDecompresses) {
        refus = 'taille'
        f.terminate()
        return
      }
      morceaux.push(morceau)
      if (fin) {
        const tout = new Uint8Array(taille)
        let p = 0
        for (const m of morceaux) {
          tout.set(m, p)
          p += m.length
        }
        parties.set(f.name, strFromU8(tout))
      }
    }
    f.start()
  }
  try {
    for (let o = 0; o < octets.length && refus === undefined; o += TRANCHE) flux.push(octets.subarray(o, o + TRANCHE), o + TRANCHE >= octets.length)
  } catch {
    // fflate lève sur une archive tronquée ou invalide : fichier illisible, rien d'autre ne sort.
    return refuser('format')
  }
  if (refus !== undefined) return refuser(refus)
  return { noms, parties }
}

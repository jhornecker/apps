import { deflateSync, zipSync } from 'fflate'
import { LIMITES_CHARGEMENT } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { LecteurArchiveZip } from '../src/index.ts'

// Zips fabriqués par le test, à la main (en-têtes écrits octet par octet) : aucune donnée réelle.

const texte = (s: string): Uint8Array => new TextEncoder().encode(s)

const TABLE = (() => {
  const t: number[] = []
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t.push(c >>> 0)
  }
  return t
})()
const crc = (o: Uint8Array): number => {
  let c = 0xffffffff
  for (const b of o) c = (TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

type Entree = {
  nom: string
  contenu?: Uint8Array
  methode?: 0 | 8 | 99
  drapeaux?: number // central
  drapeauxLocal?: number
  hote?: number
  attributs?: number // 16 bits de poids fort = mode Unix
  nomLocal?: string
  crc?: number
  tailleReelle?: number // taille déclarée (centrale)
  tailleReelleLocale?: number
  tailleCompressee?: number
  compresse?: Uint8Array // octets compressés forcés
}

const u16 = (n: number): number[] => [n & 0xff, (n >>> 8) & 0xff]
const u32 = (n: number): number[] => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff]

const fabriquer = (entrees: readonly Entree[], options: { nombreDeclare?: number; commentaire?: number } = {}): Uint8Array => {
  const morceaux: number[] = []
  const centrales: number[] = []
  for (const e of entrees) {
    const contenu = e.contenu ?? new Uint8Array(0)
    const methode = e.methode ?? 8
    const compresse = e.compresse ?? (methode === 8 ? deflateSync(contenu) : contenu)
    const nom = Array.from(texte(e.nom))
    const nomLocal = Array.from(texte(e.nomLocal ?? e.nom))
    const c = e.crc ?? crc(contenu)
    const tailleReelle = e.tailleReelle ?? contenu.length
    const tailleCompressee = e.tailleCompressee ?? compresse.length
    const decalage = morceaux.length
    morceaux.push(...u32(0x04034b50), ...u16(20), ...u16(e.drapeauxLocal ?? e.drapeaux ?? 0), ...u16(methode), ...u16(0), ...u16(0x21),
      ...u32(c), ...u32(tailleCompressee), ...u32(e.tailleReelleLocale ?? tailleReelle), ...u16(nomLocal.length), ...u16(0), ...nomLocal, ...compresse)
    centrales.push(...u32(0x02014b50), ...u16(((e.hote ?? 3) << 8) | 20), ...u16(20), ...u16(e.drapeaux ?? 0), ...u16(methode), ...u16(0), ...u16(0x21),
      ...u32(c), ...u32(tailleCompressee), ...u32(tailleReelle), ...u16(nom.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
      ...u32(((e.attributs ?? 0o100644 << 16) >>> 0)), ...u32(decalage), ...nom)
  }
  const debutCentral = morceaux.length
  const n = options.nombreDeclare ?? entrees.length
  const commentaire = options.commentaire ?? 0
  morceaux.push(...centrales, ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(n), ...u16(n), ...u32(centrales.length), ...u32(debutCentral), ...u16(commentaire),
    ...new Array<number>(commentaire).fill(0x41))
  return Uint8Array.from(morceaux)
}

const lecteur = new LecteurArchiveZip()
type Limites = typeof LIMITES_CHARGEMENT
/** Limites de test : le port les type en littéraux, on les resserre par cast. */
const avec = (surcharge: { -readonly [K in keyof Limites]?: number }): Limites => ({ ...LIMITES_CHARGEMENT, ...surcharge }) as Limites
const lire = (octets: Uint8Array, limites: Limites = LIMITES_CHARGEMENT) => lecteur.lire(octets, limites)
const code = async (octets: Uint8Array, limites?: Limites): Promise<string> => {
  const r = await lire(octets, limites)
  return r.ok ? 'ok' : r.erreur.code
}

describe('LecteurArchiveZip : lecture', () => {
  it('lit un zip de fflate (déflaté et stocké), rend chemins, contenus et SHA-256, ignore les dossiers', async () => {
    const zip = zipSync({ 'racine/a.md': texte('bonjour'), 'racine/b/c.md': [texte('stocké'), { level: 0 }] })
    const r = await lire(zip)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.fichiers.map((f) => f.chemin).sort()).toEqual(['racine/a.md', 'racine/b/c.md'])
    const a = r.valeur.fichiers.find((f) => f.chemin === 'racine/a.md')
    expect(new TextDecoder().decode(a?.contenu)).toBe('bonjour')
    // SHA-256 de « bonjour » calculé indépendamment
    const attendu = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from(texte('bonjour')))), (o) => o.toString(16).padStart(2, '0')).join('')
    expect(a?.sha256).toBe(attendu)
    expect(r.valeur.octetsDecompresses).toBe(7 + 'stocké'.length + 1)
  })

  it('accepte une entrée de dossier et un zip vide d’entrées', async () => {
    const r = await lire(fabriquer([{ nom: 'd/', methode: 0, attributs: 0o040755 << 16 }, { nom: 'd/x.md', contenu: texte('x') }]))
    expect(r.ok && r.valeur.fichiers.map((f) => f.chemin)).toEqual(['d/x.md'])
    expect(await code(fabriquer([]))).toBe('ok')
  })

  it('accepte un commentaire de fin d’archive', async () => {
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('a') }], { commentaire: 12 }))).toBe('ok')
  })

  it('accepte un en-tête avec descripteur de données (bit 3, tailles locales à zéro)', async () => {
    const contenu = texte('contenu')
    const e: Entree = { nom: 'a.md', contenu, drapeaux: 8, drapeauxLocal: 8, tailleReelleLocale: 0 }
    // CRC et taille compressée locaux à zéro également : seule la concordance du nom et de la méthode est exigée.
    const zip = fabriquer([e])
    const vue = new DataView(zip.buffer)
    vue.setUint32(14, 0, true)
    vue.setUint32(18, 0, true)
    expect(await code(zip)).toBe('ok')
  })
})

describe('LecteurArchiveZip : archive dangereuse', () => {
  it.each([
    ['zip-slip (..)', '../evil.md'],
    ['zip-slip au milieu', 'a/../../evil.md'],
    ['chemin absolu', '/etc/passwd'],
    ['lettre de lecteur', 'C:/evil.md'],
    ['antislash', 'a\\b.md'],
    ['segment point', './a.md'],
  ])('%s', async (_n, nom) => {
    expect(await code(fabriquer([{ nom, contenu: texte('x') }]))).toBe('archive_dangereuse')
  })

  it('lien symbolique', async () => {
    expect(await code(fabriquer([{ nom: 'lien', contenu: texte('/etc/passwd'), attributs: 0o120777 << 16 }]))).toBe('archive_dangereuse')
  })

  it('périphérique ou tube', async () => {
    expect(await code(fabriquer([{ nom: 'p', attributs: 0o010644 << 16 }]))).toBe('archive_dangereuse')
  })

  it('entrée chiffrée (bit 0) et chiffrement renforcé (bit 6)', async () => {
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('x'), drapeaux: 1 }]))).toBe('archive_dangereuse')
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('x'), drapeaux: 0x40 }]))).toBe('archive_dangereuse')
  })

  it('chiffrement annoncé dans l’en-tête local seulement', async () => {
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('x'), drapeauxLocal: 1 }]))).toBe('archive_dangereuse')
  })

  it('méthode autre que stockée ou déflatée', async () => {
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('x'), methode: 99 }]))).toBe('archive_dangereuse')
  })

  it('doublon exact de nom', async () => {
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('1') }, { nom: 'a.md', contenu: texte('2') }]))).toBe('archive_dangereuse')
  })

  it('zip piégé : un seul nom sûr parmi des entrées légitimes refuse toute l’archive', async () => {
    const piege = fabriquer([{ nom: 'ok/a.md', contenu: texte('a') }, { nom: 'ok/b.md', contenu: texte('b') }, { nom: 'ok/../../../hors.md', contenu: texte('c') }])
    expect(await code(piege)).toBe('archive_dangereuse')
  })
})

describe('LecteurArchiveZip : archive invalide', () => {
  it('en-têtes local et central discordants : nom, méthode, taille, CRC', async () => {
    const base = { nom: 'a.md', contenu: texte('contenu') }
    expect(await code(fabriquer([{ ...base, nomLocal: 'b.md' }]))).toBe('archive_invalide')
    expect(await code(fabriquer([{ ...base, tailleReelleLocale: 3 }]))).toBe('archive_invalide')
    const zip = fabriquer([base])
    new DataView(zip.buffer).setUint16(8, 0, true) // méthode locale = stockée, centrale = déflatée
    expect(await code(zip)).toBe('archive_invalide')
    const crcLocal = fabriquer([base])
    new DataView(crcLocal.buffer).setUint32(14, 1, true)
    expect(await code(crcLocal)).toBe('archive_invalide')
  })

  it('CRC-32 faux', async () => {
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('contenu'), crc: 1 }]))).toBe('archive_invalide')
  })

  it('zip tronqué, pas un zip, vide', async () => {
    const zip = zipSync({ 'a.md': texte('x'.repeat(500)) })
    expect(await code(zip.subarray(0, zip.length - 10))).toBe('archive_invalide')
    expect(await code(zip.subarray(0, 20))).toBe('archive_invalide')
    expect(await code(texte('ceci n’est pas un zip du tout, pas de signature'))).toBe('archive_invalide')
    expect(await code(new Uint8Array(0))).toBe('archive_invalide')
  })

  it('flux déflaté corrompu ou tronqué', async () => {
    const contenu = texte('abcdefgh'.repeat(100))
    const compresse = deflateSync(contenu)
    expect(await code(fabriquer([{ nom: 'a.md', contenu, compresse: compresse.subarray(0, compresse.length - 4) }]))).toBe('archive_invalide')
    expect(await code(fabriquer([{ nom: 'a.md', contenu, compresse: new Uint8Array(compresse.length).fill(0xff) }]))).toBe('archive_invalide')
  })

  it('taille réelle déclarée supérieure à la taille produite', async () => {
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('abc'), tailleReelle: 50, tailleReelleLocale: 50 }]))).toBe('archive_invalide')
  })

  it('nombre d’entrées de l’annuaire incohérent', async () => {
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('a') }], { nombreDeclare: 2 }))).toBe('archive_invalide')
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('a') }, { nom: 'b.md', contenu: texte('b') }], { nombreDeclare: 1 }))).toBe('archive_invalide')
  })

  it('ZIP64 refusé', async () => {
    const zip = fabriquer([{ nom: 'a.md', contenu: texte('a') }])
    new DataView(zip.buffer).setUint32(zip.length - 22 + 16, 0xffffffff, true)
    expect(await code(zip)).toBe('archive_invalide')
  })

  it('stocké dont les tailles diffèrent', async () => {
    expect(await code(fabriquer([{ nom: 'a.md', contenu: texte('abc'), methode: 0, tailleReelle: 5, tailleReelleLocale: 5 }]))).toBe('archive_invalide')
  })
})

describe('LecteurArchiveZip : plafonds', () => {
  const limites = avec({ octetsArchive: 10_000, octetsDecompresses: 5_000, octetsParFichier: 3_000, entrees: 5 })

  it('archive reçue trop grosse', async () => {
    expect(await code(new Uint8Array(10_001), limites)).toBe('trop_gros')
  })

  it('trop d’entrées (refus avant lecture de l’annuaire)', async () => {
    const entrees = Array.from({ length: 6 }, (_, i) => ({ nom: `f${i}.md`, contenu: texte('x') }))
    expect(await code(fabriquer(entrees), limites)).toBe('trop_gros')
    expect(await code(fabriquer(entrees.slice(0, 5)), limites)).toBe('ok')
  })

  it('un fichier au-delà du plafond par fichier, sur la taille déclarée', async () => {
    const zip = fabriquer([{ nom: 'a.md', contenu: new Uint8Array(3_001).fill(0x61).map((_, i) => i % 251) }])
    expect(await code(zip, avec({ octetsArchive: 10_000, octetsDecompresses: 5_000, octetsParFichier: 3_000, entrees: 5, ratioCompression: 100_000 }))).toBe('trop_gros')
  })

  it('somme des tailles déclarées au-delà du plafond total, avant toute décompression', async () => {
    // Deux entrées déclarées 3 000 octets chacune, dont les flux sont volontairement invalides : seul le contrôle de déclaré peut répondre « trop_gros ».
    const faux: Omit<Entree, 'nom'> = { contenu: new Uint8Array(0), compresse: new Uint8Array(40).fill(0xff), tailleReelle: 3_000, tailleReelleLocale: 3_000 }
    const zip = fabriquer([{ ...faux, nom: 'a.md' }, { ...faux, nom: 'b.md' }])
    expect(await code(zip, avec({ octetsArchive: 10_000, octetsDecompresses: 5_000, octetsParFichier: 3_000, entrees: 5, ratioCompression: 100_000 }))).toBe('trop_gros')
  })

  it('bombe : ratio de compression déclaré trop élevé', async () => {
    const zip = fabriquer([{ nom: 'zeros.md', contenu: new Uint8Array(3_000) }])
    expect(await code(zip, avec({ octetsArchive: 10_000, octetsDecompresses: 5_000, octetsParFichier: 3_000, entrees: 5, ratioCompression: 20 }))).toBe('trop_gros')
  })

  it('bombe réelle sous les plafonds par défaut : 40 Mio de zéros dépassent le plafond par fichier', async () => {
    const zip = fabriquer([{ nom: 'zeros.md', contenu: new Uint8Array(40 * 1024 * 1024) }])
    expect(await code(zip)).toBe('trop_gros')
  })

  it('taille déclarée mentie : le flux produit plus que déclaré, arrêt en flux', async () => {
    const contenu = new Uint8Array(100_000) // se déflate en ~100 octets
    const zip = fabriquer([{ nom: 'a.md', contenu, tailleReelle: 200, tailleReelleLocale: 200 }])
    expect(await code(zip, avec({ octetsArchive: 10_000, octetsDecompresses: 5_000, octetsParFichier: 3_000, entrees: 5, ratioCompression: 100_000 }))).toBe('trop_gros')
  })

  it('plafond total en flux : déclaré sous le plafond mais flux au-delà', async () => {
    const zip = fabriquer([{ nom: 'a.md', contenu: new Uint8Array(2_500) }, { nom: 'b.md', contenu: new Uint8Array(2_500) }])
    // 5 000 déclarés = plafond : accepté ; un plafond à 4 999 refuse sur le déclaré.
    expect(await code(zip, avec({ octetsArchive: 10_000, octetsDecompresses: 5_000, octetsParFichier: 3_000, entrees: 5, ratioCompression: 100_000 }))).toBe('ok')
    expect(await code(zip, avec({ octetsArchive: 10_000, octetsParFichier: 3_000, entrees: 5, ratioCompression: 100_000, octetsDecompresses: 4_999 }))).toBe('trop_gros')
  })
})

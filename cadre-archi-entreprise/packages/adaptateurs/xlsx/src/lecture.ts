import { Unzip, UnzipInflate, strFromU8 } from 'fflate'
import { err, ok, type ErreurMetier, type RaisonImportRefuse, type Result } from '@cadre/domaine'
import type { Cellule, Classeur, LecteurClasseur, OptionsLecture } from '@cadre/application'
import { analyserXml, enfants, ErreurXml, lettres, premier, type Element } from './xml.ts'

/** Limites : le fichier est lu en flux, jamais décompressé au-delà. */
export const LIMITES = { octetsDecompresses: 50 * 1024 * 1024, octetsParPartie: 40 * 1024 * 1024, feuilles: 50, lignes: 5002, colonnes: 150 } as const

class Refus extends Error {
  constructor(readonly erreur: ErreurMetier) {
    super('refus')
  }
}
const refuser = (raison: RaisonImportRefuse, extra: { feuille?: string; ligne?: number; colonne?: string } = {}): never => {
  // Un nom venu du fichier ne ressort jamais en entier dans une erreur.
  const borne = extra.feuille === undefined ? extra : { ...extra, feuille: extra.feuille.slice(0, 64) }
  throw new Refus({ code: 'import_refuse', raison, ...borne })
}

const TRANCHE = 4096
const SIGNATURE_ZIP = [0x50, 0x4b, 0x03, 0x04]

/** Parties utiles : on ne décompresse que celles-ci. */
const UTILE = /^(\[Content_Types\]\.xml|xl\/workbook\.xml|xl\/_rels\/workbook\.xml\.rels|xl\/sharedStrings\.xml|xl\/styles\.xml|xl\/worksheets\/[^/]+\.xml)$/

const extraire = (octets: Uint8Array): { noms: string[]; parties: Map<string, string> } => {
  const noms: string[] = []
  const parties = new Map<string, string>()
  const flux = new Unzip()
  flux.register(UnzipInflate)
  let total = 0
  // Les refus se posent par drapeau : lever dans un rappel de fflate corrompt son état interne.
  let refus: RaisonImportRefuse | undefined
  flux.onfile = (f) => {
    noms.push(f.name)
    if (noms.length > 2000) refus ??= 'structure'
    if (refus !== undefined || !UTILE.test(f.name)) return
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
      if (taille > LIMITES.octetsParPartie || total > LIMITES.octetsDecompresses) {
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
  // Par tranches : fflate décompresse ce qu'on lui pousse, donc une bombe est arrêtée au plafond, pas après coup.
  for (let o = 0; o < octets.length && refus === undefined; o += TRANCHE) flux.push(octets.subarray(o, o + TRANCHE), o + TRANCHE >= octets.length)
  if (refus !== undefined) return refuser(refus)
  return { noms, parties }
}

const colonneDe = (ref: string): number => {
  let n = 0
  for (const c of /^[A-Z]+/.exec(ref)?.[0] ?? '') n = n * 26 + ((c.codePointAt(0) as number) - 64)
  return n - 1
}
/** Excel écrit les caractères de contrôle en `_xHHHH_` (retour chariot : `_x000D_`). */
const sansEchappement = (t: string): string => t.replaceAll(/_x([0-9A-Fa-f]{4})_/g, (_, h: string) => String.fromCodePoint(Number.parseInt(h, 16)))

const texteDe = (e: Element): string => {
  if (e.nom === 't') return sansEchappement(e.texte)
  if (e.nom === 'rPh' || e.nom === 'phoneticPr') return ''
  return e.enfants.map(texteDe).join('')
}

const FORMATS_DATE = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58])
/** Plafond du code de format examiné : les codes réels font quelques dizaines de caractères (S5852). */
const LONGUEUR_MAX_FORMAT = 256
const formatEstDate = (code: string): boolean => /[ymd]/i.test(code.slice(0, LONGUEUR_MAX_FORMAT).replaceAll(/"[^"]*"|\[[^\]]*\]|\\./g, ''))

const stylesDates = (xml: string | undefined): boolean[] => {
  if (xml === undefined) return []
  const styles = analyserXml(xml)
  const perso = new Map<number, boolean>()
  for (const f of enfants(premier(styles, 'numFmts') ?? styles, 'numFmt')) perso.set(Number(f.attrs['numFmtId']), formatEstDate(f.attrs['formatCode'] ?? ''))
  const xfs = premier(styles, 'cellXfs')
  return (xfs === undefined ? [] : enfants(xfs, 'xf')).map((xf) => {
    const id = Number(xf.attrs['numFmtId'] ?? 0)
    return perso.get(id) ?? FORMATS_DATE.has(id)
  })
}

const dateDepuisSerie = (serie: number, base1904: boolean): string | undefined => {
  if (!Number.isFinite(serie) || serie < 1 || serie > 2958465) return undefined
  const jours = Math.floor(serie)
  const d = new Date(Date.UTC(base1904 ? 1904 : 1899, base1904 ? 0 : 11, base1904 ? 1 : 30) + jours * 86_400_000)
  return d.toISOString().slice(0, 10)
}

const cheminFeuille = (cible: string): string => (cible.startsWith('/') ? cible.slice(1) : `xl/${cible.replace(/^\.\//, '')}`)

type FeuilleLue = { lignes: Cellule[][]; colonnesMasquees: number[]; formulesSansValeur: number }

/** Colonnes masquées d'une feuille (rang à partir de 1), bornées aux 150 colonnes lues. */
const colonnesMasqueesDe = (racine: Element): number[] => {
  const rangs = new Set<number>()
  const cols = premier(racine, 'cols')
  if (cols === undefined) return []
  for (const c of enfants(cols, 'col')) {
    if (c.attrs['hidden'] !== '1' && c.attrs['hidden'] !== 'true') continue
    const min = Number(c.attrs['min'])
    const max = Math.min(Number(c.attrs['max']), LIMITES.colonnes)
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1) continue
    for (let r = min; r <= max; r++) rangs.add(r)
  }
  return [...rangs].sort((a, b) => a - b)
}

type LieuCellule = { feuille: string; ligne: number; colonne: string }
type ContexteFeuille = { readonly nom: string; readonly partages: readonly string[]; readonly dates: readonly boolean[]; readonly base1904: boolean; readonly enCache: boolean }

/** Valeur d'une cellule selon son type (`t`) ; un type qui ne porte pas de valeur (erreur) est traité par l'appelant. */
const valeurTypee = (c: Element, type: string, v: string | undefined, inline: Element | undefined, lieu: LieuCellule, ctx: ContexteFeuille): Cellule => {
  if (type === 's') return ctx.partages[Number(v)] ?? refuser('structure', lieu)
  if (type === 'inlineStr') return inline === undefined ? null : texteDe(inline)
  if (type === 'str') return v ?? null
  if (type === 'b') return v === '1'
  if (type === 'd') return v === undefined ? null : v.slice(0, 10)
  if (v === undefined || v.trim() === '') return null
  const n = Number(v)
  if (!Number.isFinite(n)) return refuser('structure', lieu)
  return ctx.dates[Number(c.attrs['s'] ?? 0)] === true ? (dateDepuisSerie(n, ctx.base1904) ?? n) : n
}

/** Valeur d'une cellule et nombre (0 ou 1) de formules sans valeur qu'elle porte. */
const lireCellule = (c: Element, lieu: LieuCellule, ctx: ContexteFeuille): { valeur: Cellule; sansValeur: number } => {
  const formule = premier(c, 'f') !== undefined
  if (formule && !ctx.enCache) return refuser('formule', lieu)
  const v = premier(c, 'v')?.texte
  const inline = premier(c, 'is')
  const type = c.attrs['t'] ?? 'n'
  if (type === 'e') {
    // Erreur d'une cellule (`#N/A`, `#REF!`) : refusée en mode strict ; en valeur en cache, `null` et comptée.
    if (!ctx.enCache) return refuser('formule', lieu)
    return { valeur: null, sansValeur: 1 }
  }
  const valeur = valeurTypee(c, type, v, inline, lieu, ctx)
  // Une formule dont Excel n'a laissé aucune valeur en cache : jamais évaluée, lue `null` et comptée.
  return { valeur, sansValeur: formule && (v === undefined || v.trim() === '') && inline === undefined ? 1 : 0 }
}

/** Lit les cellules d'une rangée dans `lignes` ; retourne le nombre de formules sans valeur. */
const lireRangee = (r: Element, numero: number, lignes: Cellule[][], ctx: ContexteFeuille): number => {
  let sansValeur = 0
  let suiviCol = 0
  for (const c of enfants(r, 'c')) {
    const col = c.attrs['r'] === undefined ? suiviCol : colonneDe(c.attrs['r'])
    suiviCol = col + 1
    const lue = lireCellule(c, { feuille: ctx.nom, ligne: numero, colonne: lettres(col) }, ctx)
    sansValeur += lue.sansValeur
    if (lue.valeur === null || lue.valeur === '') continue
    if (numero > LIMITES.lignes || col >= LIMITES.colonnes) return refuser('taille', { feuille: ctx.nom })
    const ligne = (lignes[numero - 1] ??= [])
    ligne[col] = lue.valeur
  }
  return sansValeur
}

const lireFeuille = (xml: string, nom: string, partages: readonly string[], dates: readonly boolean[], base1904: boolean, enCache: boolean): FeuilleLue => {
  const lignes: Cellule[][] = []
  const racine = analyserXml(xml)
  const donnees = premier(racine, 'sheetData')
  const colonnesMasquees = colonnesMasqueesDe(racine)
  let formulesSansValeur = 0
  if (donnees === undefined) return { lignes, colonnesMasquees, formulesSansValeur }
  const ctx: ContexteFeuille = { nom, partages, dates, base1904, enCache }
  let suivante = 0
  for (const r of enfants(donnees, 'row')) {
    const numero = r.attrs['r'] === undefined ? suivante + 1 : Number(r.attrs['r'])
    suivante = numero
    formulesSansValeur += lireRangee(r, numero, lignes, ctx)
  }
  // Les trous (cellules vides) deviennent `null` : jamais de tableau creux dans le classeur rendu.
  return { lignes: Array.from({ length: lignes.length }, (_, i) => Array.from(lignes[i] ?? [], (v) => v ?? null)), colonnesMasquees, formulesSansValeur }
}

/** Relations du classeur : identifiant → cible. */
const ciblesDesRelations = (rels: string): Map<string, string> => {
  const cibles = new Map<string, string>()
  for (const r of enfants(analyserXml(rels), 'Relationship')) if (r.attrs['Id'] !== undefined && r.attrs['Target'] !== undefined) cibles.set(r.attrs['Id'], r.attrs['Target'])
  return cibles
}

type ContexteClasseur = { readonly cibles: ReadonlyMap<string, string>; readonly parties: ReadonlyMap<string, string>; readonly partages: readonly string[]; readonly dates: readonly boolean[]; readonly base1904: boolean; readonly enCache: boolean }

/** Une feuille du classeur (`s` : son déclaratif dans `workbook.xml`). */
const lireOnglet = (s: Element, c: ContexteClasseur): { nom: string; lignes: Cellule[][]; masquee?: boolean; colonnesMasquees?: number[]; formulesSansValeur?: number } => {
  const nom = s.attrs['name'] ?? ''
  const cible = c.cibles.get(s.attrs['id'] ?? '')
  const xml = cible === undefined ? undefined : c.parties.get(cheminFeuille(cible))
  if (xml === undefined) return refuser('structure', { feuille: nom })
  const lue = lireFeuille(xml, nom, c.partages, c.dates, c.base1904, c.enCache)
  const etat = s.attrs['state']
  const masquee = etat === 'hidden' || etat === 'veryHidden'
  return {
    nom,
    lignes: lue.lignes,
    ...(c.enCache ? { masquee, colonnesMasquees: lue.colonnesMasquees, formulesSansValeur: lue.formulesSansValeur } : {}),
  }
}

/** Lecteur xlsx « données seules » : formules, macros, liens externes, DOCTYPE et archives démesurées sont refusés. */
export class LecteurXlsx implements LecteurClasseur {
  /**
   * `options.formules: 'valeur_en_cache'` (UX-E13-L5, D-L5-3) : seule la valeur calculée par Excel est lue, la formule n'est jamais évaluée ; une formule sans
   * valeur ou en erreur donne `null` et est comptée (`formulesSansValeur`). Feuilles et colonnes masquées sont signalées (`masquee`, `colonnesMasquees`).
   * Par défaut (`refuser`) : toute formule est refusée, comme pour la collecte.
   */
  lire(octets: Uint8Array, options?: OptionsLecture): Result<Classeur, ErreurMetier> {
    const enCache = options?.formules === 'valeur_en_cache'
    try {
      if (!SIGNATURE_ZIP.every((o, i) => octets[i] === o)) return err({ code: 'import_refuse', raison: 'format' })
      const { noms, parties } = extraire(octets)
      if (noms.some((n) => /vbaProject/i.test(n) || /^xl\/macrosheets\//i.test(n))) return refuser('macros')
      if (noms.some((n) => /^xl\/externalLinks\//i.test(n))) return refuser('liens_externes')
      const types = parties.get('[Content_Types].xml')
      const classeur = parties.get('xl/workbook.xml')
      const rels = parties.get('xl/_rels/workbook.xml.rels')
      if (types === undefined || classeur === undefined || rels === undefined) return refuser('format')
      if (/macroEnabled|vbaProject/i.test(types)) return refuser('macros')
      const cibles = ciblesDesRelations(rels)
      const racine = analyserXml(classeur)
      const base1904 = premier(racine, 'workbookPr')?.attrs['date1904'] === '1'
      const partages: string[] = []
      const sst = parties.get('xl/sharedStrings.xml')
      if (sst !== undefined) for (const si of enfants(analyserXml(sst), 'si')) partages.push(texteDe(si))
      const dates = stylesDates(parties.get('xl/styles.xml'))
      const feuilles = enfants(premier(racine, 'sheets') ?? racine, 'sheet')
      if (feuilles.length > LIMITES.feuilles) return refuser('structure')
      const lues = feuilles.map((s) => lireOnglet(s, { cibles, parties, partages, dates, base1904, enCache }))
      return ok({ feuilles: lues })
    } catch (e) {
      if (e instanceof Refus) return err(e.erreur)
      // fflate lève des erreurs de format (zip tronqué, flux invalide) et ErreurXml : fichier illisible, rien d'autre ne sort.
      if (e instanceof ErreurXml || e instanceof Error) return err({ code: 'import_refuse', raison: 'format' })
      throw e
    }
  }
}

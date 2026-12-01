import { err, MAX_INTERVENANTS, MAX_SEGMENTS, MAX_TEXTE_SEGMENT, MAX_CARACTERES_TRANSCRIPTION, ok, type ErreurMetier, type Result, type SegmentTranscription } from '@cadre/domaine'

export type TexteLu = { readonly intervenants: readonly string[]; readonly segments: readonly SegmentTranscription[] }

const refus = (raison: 'illisible' | 'trop_long'): Result<never, ErreurMetier> => err({ code: 'import_refuse', raison })

/** Caractères de contrôle et séparateurs de ligne remplacés, espaces normalisés : un segment tient sur une ligne. */
export const nettoyer = (s: string): string => s.replaceAll(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').replaceAll(/\s+/g, ' ').trim()

const ENTITES: Readonly<Record<string, string>> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ' }
const decoder = (s: string): string => s.replaceAll(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g, (e) => ENTITES[e] ?? e)

/** Accumule les segments en respectant les plafonds ; `fusionner` regroupe les prises de parole consécutives d'un même locuteur. */
class Collecte {
  readonly segments: SegmentTranscription[] = []
  caracteres = 0
  depasse = false
  constructor(private readonly fusionner: boolean) {}

  ajouter(locuteur: string, debut: string | null, texteBrut: string, prolonge = false): void {
    const texte = nettoyer(texteBrut)
    if (texte === '' || this.depasse) return
    const loc = nettoyer(locuteur).slice(0, 200)
    const dernier = this.segments.at(-1)
    if (dernier !== undefined && (prolonge || (this.fusionner && dernier.locuteur === loc)) && dernier.texte.length + 1 + texte.length <= MAX_TEXTE_SEGMENT) {
      this.segments[this.segments.length - 1] = { ...dernier, texte: `${dernier.texte} ${texte}` }
      this.caracteres += texte.length + 1
    } else {
      for (let i = 0; i < texte.length; i += MAX_TEXTE_SEGMENT) {
        const morceau = texte.slice(i, i + MAX_TEXTE_SEGMENT)
        this.segments.push({ locuteur: loc, debut: i === 0 ? debut : null, texte: morceau })
        this.caracteres += morceau.length
      }
    }
    if (this.segments.length > MAX_SEGMENTS || this.caracteres > MAX_CARACTERES_TRANSCRIPTION) this.depasse = true
  }

  resultat(): Result<TexteLu, ErreurMetier> {
    if (this.depasse) return refus('trop_long')
    if (this.segments.length === 0) return refus('illisible')
    const intervenants = [...new Set(this.segments.map((s) => s.locuteur).filter((l) => l !== ''))].slice(0, MAX_INTERVENANTS)
    return ok({ intervenants, segments: this.segments })
  }
}

const horaire = (h: string | undefined, m: string, s: string): string => `${(h ?? '0').padStart(2, '0')}:${m}:${s}`
/** La balise de voix ouvre le texte du cue : on ne la cherche que dans ses premiers caractères (temps borné sur un cue forgé). */
const FENETRE_VOIX = 400

/** Remplace chaque balise `<…>` par une espace (de `<` au premier `>` suivant), en un seul passage. */
const retirerBalises = (texte: string): string => {
  let sortie = ''
  let depuis = 0
  for (let ouvrante = texte.indexOf('<'); ouvrante !== -1; ouvrante = texte.indexOf('<', depuis)) {
    const fermante = texte.indexOf('>', ouvrante + 1)
    if (fermante === -1) break
    sortie += `${texte.slice(depuis, ouvrante)} `
    depuis = fermante + 1
  }
  return sortie + texte.slice(depuis)
}

const CUE = /^(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,]\d{1,3}\s+-->\s+/

/** WebVTT (export Teams) : `<v Nom>texte</v>` ; blocs d'en-tête, notes et identifiants de cue ignorés. */
export const lireVtt = (texte: string): Result<TexteLu, ErreurMetier> => {
  const collecte = new Collecte(true)
  const lignes = texte.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/)
  let i = 0
  while (i < lignes.length) {
    const cue = CUE.exec(lignes[i] ?? '')
    if (cue === null) {
      i += 1
      continue
    }
    const debut = horaire(cue[1], cue[2] as string, cue[3] as string)
    const corps: string[] = []
    let j = i + 1
    while (j < lignes.length && (lignes[j] ?? '').trim() !== '') {
      corps.push(lignes[j] as string)
      j += 1
    }
    i = j + 1
    const brut = corps.join(' ')
    const locuteur = /<v(?:\.[^\s>]*)?\s+([^>]*)>/.exec(brut.slice(0, FENETRE_VOIX))?.[1] ?? ''
    collecte.ajouter(decoder(locuteur), debut, decoder(retirerBalises(brut)))
    if (collecte.depasse) break
  }
  return collecte.resultat()
}

const LIGNE_HORAIRE = /^\[?(\d{1,2}):(\d{2}):(\d{2})\]?\s*/
const LIGNE_LOCUTEUR = /^([^:：\d][^:：]{0,59}?)\s*[:：]\s+(\S.*)$/

/** Texte brut ou markdown : « Nom : texte », éventuellement précédé de `[hh:mm:ss]` ; une ligne sans locuteur prolonge la précédente. */
export const lireTexte = (texte: string): Result<TexteLu, ErreurMetier> => {
  const collecte = new Collecte(false)
  for (const brute of texte.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/)) {
    const ligne = brute.trim().replaceAll(/\*\*|__/g, '')
    if (ligne === '' || /^#{1,6}\s/.test(ligne)) continue
    const h = LIGNE_HORAIRE.exec(ligne)
    const debut = h === null ? null : horaire(h[1], h[2] as string, h[3] as string)
    const reste = h === null ? ligne : ligne.slice(h[0].length)
    const l = LIGNE_LOCUTEUR.exec(reste)
    if (l === null) collecte.ajouter('', debut, reste, h === null)
    else collecte.ajouter(l[1] as string, debut, l[2] as string)
    if (collecte.depasse) break
  }
  return collecte.resultat()
}

/** Détecte WebVTT à son en-tête ou à ses lignes de cue, sinon lit du texte. */
export const lireTranscriptionTexte = (texte: string): Result<TexteLu, ErreurMetier> =>
  /^\uFEFF?WEBVTT/.test(texte) || /^[ \t]*(?:\d{1,2}:)?\d{2}:\d{2}[.,]\d{1,3}\s+-->/m.test(texte) ? lireVtt(texte) : lireTexte(texte)

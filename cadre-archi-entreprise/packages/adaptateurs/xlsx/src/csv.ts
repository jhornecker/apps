import { err, ok, type ErreurMetier, type Result } from '@cadre/domaine'
import type { Cellule, Classeur, LecteurClasseur, OptionsLecture } from '@cadre/application'
import { LIMITES } from './lecture.ts'

/**
 * Lecteur csv (UX-E13-L5, F09) : un tableau lu **comme du texte**, jamais interprété (aucune cellule n'est évaluée, aucune formule : `=1+1` reste le texte `=1+1`).
 * Une seule feuille, rendue en `Classeur`. UTF-8 strict d'abord, Windows-1252 sinon (A8) ; séparateur `;`, `,`, tabulation ou `|` choisi par le code ; 5 002 lignes
 * et 150 colonnes au plus (les limites du lecteur xlsx) ; 10 Mo au plus. Une cellule vide est `null`.
 */
const TAILLE_MAX = 10 * 1024 * 1024
const SEPARATEURS = [';', '\t', '|', ','] as const
const ECHANTILLON = 30_000

const decoder = (octets: Uint8Array): string => {
  let texte: string
  try {
    texte = new TextDecoder('utf-8', { fatal: true }).decode(octets)
  } catch {
    texte = new TextDecoder('windows-1252').decode(octets)
  }
  return texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte
}

/** Découpe en champs avec guillemets (RFC 4180) ; `max` borne le nombre de lignes lues. `depasse` : plus de lignes ou de colonnes que permis. */
const decouper = (texte: string, sep: string, maxLignes: number): { lignes: string[][]; depasse: boolean } => {
  const lignes: string[][] = []
  let ligne: string[] = []
  let champ = ''
  let entre = false
  let depasse = false
  const finLigne = (): void => {
    ligne.push(champ)
    champ = ''
    if (ligne.length > LIMITES.colonnes && ligne.slice(LIMITES.colonnes).some((c) => c !== '')) depasse = true
    lignes.push(ligne.slice(0, LIMITES.colonnes))
    ligne = []
  }
  for (let i = 0; i < texte.length && !depasse; i++) {
    const c = texte[i] as string
    if (entre) {
      if (c === '"') {
        if (texte[i + 1] === '"') {
          champ += '"'
          i++
        } else entre = false
      } else champ += c
    } else if (c === '"' && champ === '') entre = true
    else if (c === sep) {
      ligne.push(champ)
      champ = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texte[i + 1] === '\n') i++
      finLigne()
      if (lignes.length >= maxLignes) {
        depasse = i < texte.length - 1 && texte.slice(i + 1).trim() !== ''
        return { lignes, depasse }
      }
    } else champ += c
  }
  if (!depasse && (champ !== '' || ligne.length > 0)) finLigne()
  return { lignes, depasse }
}

/** Le séparateur qui donne le plus de lignes de même largeur (plus d'une colonne) dans l'échantillon. */
const choisirSeparateur = (texte: string): string => {
  const extrait = texte.slice(0, ECHANTILLON)
  let meilleur: string = ';'
  let score = -1
  for (const sep of SEPARATEURS) {
    const { lignes } = decouper(extrait, sep, 40)
    const largeurs = lignes.filter((l) => l.some((c) => c.trim() !== '')).map((l) => l.length).filter((n) => n > 1)
    const frequences = new Map<number, number>()
    for (const n of largeurs) frequences.set(n, (frequences.get(n) ?? 0) + 1)
    const modal = Math.max(0, ...frequences.values())
    if (modal > score) {
      score = modal
      meilleur = sep
    }
  }
  return meilleur
}

export class LecteurCsv implements LecteurClasseur {
  lire(octets: Uint8Array, options?: OptionsLecture): Result<Classeur, ErreurMetier> {
    void options
    if (octets.length > TAILLE_MAX) return err({ code: 'import_refuse', raison: 'taille' })
    if (octets.includes(0)) return err({ code: 'import_refuse', raison: 'format' })
    const texte = decoder(octets)
    if (texte.trim() === '') return err({ code: 'import_refuse', raison: 'illisible' })
    const { lignes, depasse } = decouper(texte, choisirSeparateur(texte), LIMITES.lignes)
    if (depasse) return err({ code: 'import_refuse', raison: 'taille' })
    const rendues: Cellule[][] = lignes.map((l) => l.map((c) => (c === '' ? null : c)))
    // Les lignes entièrement vides gardent leur rang (le rang d'une ligne sert à la retrouver dans le fichier d'origine) ; les vides de fin sont retirées.
    while (rendues.length > 0 && (rendues.at(-1) ?? []).every((c) => c === null)) rendues.pop()
    return ok({ feuilles: [{ nom: 'csv', lignes: rendues }] })
  }
}

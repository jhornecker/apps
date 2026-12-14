/**
 * Pictogrammes du menu latéral (UX-E27) : un tracé par rubrique (24 × 24, trait seul), utilisé comme masque CSS pour prendre la couleur du thème.
 * Deux rubriques ne partagent jamais le même tracé ; une rubrique inconnue reçoit un rond.
 */
const TRACES: Readonly<Record<string, string>> = {
  flash: 'M13 2 4 14h7l-1 8 9-12h-7z',
  initiatives: 'M4 4h16v6H4zM4 14h10v6H4z',
  roadmap: 'M3 6h10M7 12h12M5 18h8',
  budget: 'M12 3v18M16 7H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H8',
  arbitrage: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z',
  applications: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  decisions: 'M5 12l5 5L20 6',
  instances: 'M3 11h18v9H3zM7 11V6h10v5',
  enjeux: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  matrice_gaps: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  adherences: 'M9 15l6-6M8 10l-2 2a4 4 0 0 0 6 6l2-2M16 14l2-2a4 4 0 0 0-6-6l-2 2',
  idees: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c1 1 1 3 1 3h6s0-2 1-3a6 6 0 0 0-4-10z',
  capacites: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  donnees_maitres: 'M4 6c0-2 16-2 16 0s-16 2-16 0zM4 6v12c0 2 16 2 16 0V6M4 12c0 2 16 2 16 0',
  nc: 'M12 3l10 18H2zM12 10v5M12 18v.5',
  regles: 'M4 5h16M4 10h16M4 15h10M4 20h6',
  technologies: 'M8 6l-6 6 6 6M16 6l6 6-6 6',
  portefeuilles: 'M3 8h18v12H3zM9 8V4h6v4',
  import: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  parametrage: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6',
  sante: 'M3 12h4l2-6 4 12 2-6h6',
  lots_ecriture: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
}
const REPLI = 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z'

/** Masque CSS (`url(...)`) du pictogramme d'une rubrique. */
export const masqueIconeMenu = (cle: string): string => {
  const d = TRACES[cle] ?? REPLI
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='${d}'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
export const CLES_ICONES_MENU: readonly string[] = Object.keys(TRACES)

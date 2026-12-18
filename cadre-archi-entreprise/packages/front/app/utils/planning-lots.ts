// Affichage des onglets Planning et Budget par lot (UX-E40) : aucun calcul métier, seulement la mise en forme de ce que sert le serveur.

/** « 2027-T3 » → « T3 2027 » (graphie de la maquette `planning-budget.html`). */
export const trimestreAffiche = (t: string): string => `T${t.slice(6)} ${t.slice(0, 4)}`

/** Colonnes du Gantt : du premier au dernier trimestre de la période, au moins un. */
export const colonnesGantt = (debut: string, duree: number): string[] => {
  const base = Number(debut.slice(0, 4)) * 4 + Number(debut.slice(6)) - 1
  return Array.from({ length: Math.max(1, duree) }, (_, k) => {
    const i = base + k
    return `${String(Math.floor(i / 4))}-T${String((i % 4) + 1)}`
  })
}

/** Colonne de départ (0-based) et largeur d'une barre dans les colonnes du Gantt. */
export const positionBarre = (periodeDebut: string, debut: string, duree: number): { colonne: number; largeur: number } => {
  const idx = (t: string): number => Number(t.slice(0, 4)) * 4 + Number(t.slice(6)) - 1
  return { colonne: idx(debut) - idx(periodeDebut), largeur: Math.max(1, duree) }
}

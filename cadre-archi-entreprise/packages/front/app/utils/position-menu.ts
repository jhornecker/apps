const MARGE = 6

/**
 * Position fixe d'un menu déroulant, en coordonnées de la fenêtre : sous son déclencheur, ou au-dessus quand il n'y a pas la place dessous
 * (et qu'il y en a dessus) ; toujours dans la fenêtre.
 */
export const positionMenu = (
  d: { top: number; bottom: number; left: number }, m: { width: number; height: number }, fenetre: { width: number; height: number },
): { top: number; left: number; dessus: boolean } => {
  const placeDessous = fenetre.height - d.bottom - MARGE
  const dessus = m.height + MARGE > placeDessous && d.top - MARGE >= m.height + MARGE
  const top = dessus ? d.top - MARGE - m.height : d.bottom + MARGE
  const left = Math.max(MARGE, Math.min(d.left, fenetre.width - m.width - MARGE))
  return { top: Math.max(MARGE, top), left, dessus }
}

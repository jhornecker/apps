/**
 * Mode plein écran de l'application : la coquille masque le menu et la barre haute, la page occupe toute la largeur.
 * Un état de session de navigation (jamais mémorisé) : on ne rouvre pas l'application dans ce mode. Échap en sort (layout).
 */
export const usePleinEcran = () => {
  const actif = useState<boolean>('plein-ecran', () => false)
  const basculer = (): void => {
    actif.value = !actif.value
  }
  const quitter = (): void => {
    actif.value = false
  }
  return { actif, basculer, quitter }
}

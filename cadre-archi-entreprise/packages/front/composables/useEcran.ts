import type { ElementFil } from '~/utils/menu'

/** `sousTitre` : une ligne discrète à côté du titre (compteurs de la carte TIME, maquette 02). */
type Ecran = { titre?: string; fil?: readonly ElementFil[]; sousTitre?: string }

/** Titre, sous-titre et fil d'Ariane de l'écran courant : la page les pose, la barre haute les affiche. Remis à zéro à chaque navigation. */
export const useEcran = () => {
  const ecran = useState<Ecran>('ecran', () => ({}))
  return ecran
}

export const definirEcran = (ecran: Ecran): void => {
  useEcran().value = ecran
}

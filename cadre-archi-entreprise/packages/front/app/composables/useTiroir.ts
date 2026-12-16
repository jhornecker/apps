/**
 * Tiroir du menu en largeur étroite (moins de 901 px) : le menu y est un panneau qui glisse depuis la gauche, ouvert par le bouton « burger »
 * de la barre haute. Au-delà, le menu reste une colonne et cet état n'a aucun effet.
 */
export const useTiroir = () => {
  const ouvert = useState<boolean>('tiroir-menu', () => false)
  const ouvrir = (): void => {
    ouvert.value = true
  }
  const fermer = (): void => {
    ouvert.value = false
  }
  const basculer = (): void => {
    ouvert.value = !ouvert.value
  }
  return { ouvert, ouvrir, fermer, basculer }
}

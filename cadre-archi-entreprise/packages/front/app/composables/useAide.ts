/** Panneau d'aide « ? » : ouvert ou fermé, propre à l'onglet (jamais mémorisé), fermé à chaque changement de page. */
export const useAide = () => {
  const ouvert = useState<boolean>('aide-ouverte', () => false)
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

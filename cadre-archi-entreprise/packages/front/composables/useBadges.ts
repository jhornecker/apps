import { calculerBadges, type SourceFlash, type SourceListe, type SourceMatrice } from '~/utils/badges'
import type { Badges } from '~/utils/menu'

/** Badges du menu : agrège des requêtes existantes. Une source en erreur masque son badge, jamais la page. */
export const useBadges = () => {
  const badges = useState<Badges>('badges', () => ({}))
  const api = useApi()
  const recharger = async (): Promise<void> => {
    const [flash, matrice, regles, technologies] = await Promise.all([
      api.lire<SourceFlash>('flash').catch(() => undefined),
      api.lire<SourceMatrice>('matrice-gaps').catch(() => undefined),
      api.lire<SourceListe>('objets?type=regle&statut=active').catch(() => undefined),
      api.lire<SourceListe>('objets?type=technologie&statut=active').catch(() => undefined),
    ])
    badges.value = calculerBadges({ flash, matrice, reglesActives: regles, technologiesActives: technologies })
  }
  return { badges, recharger }
}

import { useApiFlash } from '~/api/flash'
import { useApiObjets } from '~/api/objets'
import { calculerBadges } from '~/utils/badges'
import type { Badges } from '~/utils/menu'
import { useApiEnjeux } from '~/api/enjeux'

/**
 * Badges du menu : agrège des requêtes existantes. Une source en erreur masque son badge, jamais la page.
 * Une personne sans rôle (idéation seule) ne lit aucune de ces sources : elles lui répondraient 403 (TECH-E02-F08).
 */
export const useBadges = () => {
  const badges = useState<Badges>('badges', () => ({}))
  const apiObjets = useApiObjets()
  const apiFlash = useApiFlash()
  const apiEnjeux = useApiEnjeux()
  const { etat } = useSession()
  const recharger = async (): Promise<void> => {
    if (etat.value.sansRole === true) {
      badges.value = {}
      return
    }
    const [flash, matrice, regles, technologies] = await Promise.all([
      apiFlash.lireFlash().catch(() => undefined),
      apiEnjeux.lireMatriceGaps({ requete: '' }).catch(() => undefined),
      apiObjets.listerObjets({ type: 'regle', statut: 'active' }).catch(() => undefined),
      apiObjets.listerObjets({ type: 'technologie', statut: 'active' }).catch(() => undefined),
    ])
    badges.value = calculerBadges({ flash, matrice, reglesActives: regles, technologiesActives: technologies })
  }
  return { badges, recharger }
}

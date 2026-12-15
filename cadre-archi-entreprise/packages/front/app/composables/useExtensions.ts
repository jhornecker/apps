import { useApiParametrage } from '~/api/parametrage'

/**
 * Extensions actives (`GET /extensions`), lues une fois par session de navigation. Tant que la lecture n'a pas abouti (ou si elle
 * échoue), aucune extension n'est tenue pour active : une extension inactive ne laisse aucune trace à l'écran.
 * Une personne sans rôle ne la lit pas (la route lui répondrait 403) : aucune extension active (TECH-E02-F08).
 */
export const useExtensions = () => {
  const etat = useState<readonly string[] | null>('extensions-actives', () => null)
  const api = useApiParametrage()
  const { etat: session } = useSession()
  const charger = async (): Promise<void> => {
    if (etat.value !== null) return
    if (session.value.sansRole === true) {
      etat.value = []
      return
    }
    try {
      etat.value = (await api.lireExtensions()).actives
    } catch {
      etat.value = []
    }
  }
  const actives = computed<readonly string[]>(() => etat.value ?? [])
  /** Vrai une fois la lecture faite (réussie ou non) : le menu attend ce moment pour ne pas s'afficher d'abord réduit, puis complet. */
  const chargees = computed(() => etat.value !== null)
  return { actives, chargees, charger, active: (extension: string): boolean => actives.value.includes(extension) }
}

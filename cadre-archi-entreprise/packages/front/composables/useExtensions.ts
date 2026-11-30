/**
 * Extensions actives (`GET /extensions`), lues une fois par session de navigation. Tant que la lecture n'a pas abouti (ou si elle
 * échoue), aucune extension n'est tenue pour active : une extension inactive ne laisse aucune trace à l'écran.
 */
export const useExtensions = () => {
  const etat = useState<readonly string[] | null>('extensions-actives', () => null)
  const api = useApi()
  const charger = async (): Promise<void> => {
    if (etat.value !== null) return
    try {
      etat.value = (await api.lire<{ actives: readonly string[] }>('extensions')).actives
    } catch {
      etat.value = []
    }
  }
  const actives = computed<readonly string[]>(() => etat.value ?? [])
  return { actives, charger, active: (extension: string): boolean => actives.value.includes(extension) }
}

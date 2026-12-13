import { PARAMETRAGE_VIDE, libellePortefeuille, type ParametrageApi } from '~/utils/parametrage'
import { useApiParametrage } from '~/api/parametrage'

/**
 * Portefeuilles et origines paramétrés, lus une fois par session de navigation (`GET /portefeuilles`). Une lecture qui échoue
 * rend un paramétrage vide : l'écran reste utilisable, les codes s'affichent tels quels.
 */
export const useParametrage = () => {
  const etat = useState<ParametrageApi | null>('parametrage-portefeuilles', () => null)
  const api = useApiParametrage()
  const charger = async (): Promise<void> => {
    if (etat.value !== null) return
    try {
      etat.value = await api.lirePortefeuilles()
    } catch {
      etat.value = PARAMETRAGE_VIDE
    }
  }
  const parametrage = computed<ParametrageApi>(() => etat.value ?? PARAMETRAGE_VIDE)
  return { parametrage, charger, libelle: (code: string): string => libellePortefeuille(parametrage.value, code) }
}

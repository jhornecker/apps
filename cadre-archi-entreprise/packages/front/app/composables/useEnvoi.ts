import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { messageErreur } from '~/utils/erreurs'

/**
 * État d'un envoi à l'API : `envoi` (un seul appel à la fois), `erreur` (le message à afficher, traduit) et `executer`, qui lance
 * l'appel et traduit son échec (détail connu, code, message générique). `executer` rend `false` quand l'appel échoue ou quand un
 * autre est en cours ; `dire` traduit une erreur obtenue ailleurs ; `traduire` rend le texte sans le ranger dans `erreur`.
 * Options : `generique` (clé du message de repli) et `champ` (valeur transmise aux messages qui citent le champ fautif) ; `dire` et `traduire`
 * acceptent les mêmes options pour un appel particulier. `chemin` : le champ que le serveur désigne (`horizon`, `resultat.cible`), pour afficher
 * le message sous ce champ ; indéfini si le refus ne vise pas un champ.
 */
export const useEnvoi = (options: { champ?: string; generique?: string } = {}) => {
  const { t, te } = useI18n()
  const envoi = ref(false)
  const erreur = ref('')
  const chemin = ref<string | undefined>(undefined)
  const traduire = (e: unknown, surcharge: { champ?: string; generique?: string } = {}): string => messageErreur(e, t, te, { ...options, ...surcharge })
  const dire = (e: unknown, surcharge: { champ?: string; generique?: string } = {}): void => {
    erreur.value = traduire(e, surcharge)
    chemin.value = lireErreurApi(e).chemin
  }
  const executer = async (appel: () => Promise<unknown>): Promise<boolean> => {
    if (envoi.value) return false
    envoi.value = true
    erreur.value = ''
    chemin.value = undefined
    try {
      await appel()
      return true
    } catch (e) {
      dire(e)
      return false
    } finally {
      envoi.value = false
    }
  }
  return { envoi, erreur, chemin, traduire, dire, executer }
}

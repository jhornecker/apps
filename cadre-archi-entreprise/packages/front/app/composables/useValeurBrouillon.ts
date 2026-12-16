import { computed, onBeforeUnmount, reactive, ref, watch, type Ref } from 'vue'
import { useApiObjets } from '~/api/objets'
import { useEnvoi } from '~/composables/useEnvoi'
import { brouillonValeurDe, corpsNoterValeur, parametresApercuValeur, type ApercuValeurApi, type BrouillonValeur, type InitiativeValeur } from '~/utils/valeur'

/**
 * Brouillon de l'onglet Valeur (UX-E08-F03, RG-OVA-04, 05), même schéma que l'onglet Notation (`useNotationBrouillon`) : la saisie reste locale ; à l'ouverture
 * puis à chaque changement, l'aperçu serveur (`GET objets/:id/valeur/apercu`, sans écriture) rend la valeur, le WSJF et le droit d'écrire ; le dernier appel
 * gagne. « Enregistrer » est désactivé tant que rien n'a changé ou que l'aperçu court ; il attend l'aperçu en cours, puis envoie la seule commande `noterValeur`.
 */
const DELAI_APERCU = 250

export const useValeurBrouillon = (id: Ref<string>, initiative: Ref<InitiativeValeur>) => {
  const api = useApiObjets()
  const brouillon = reactive<BrouillonValeur>({ notes: { valeurMetier: null, urgence: null, reductionRisque: null, effetLevier: null }, taille: null, nature: [], valeurAttendue: '' })
  const initial = ref('')
  const apercu = ref<ApercuValeurApi | null>(null)
  /** Aperçu de l'état enregistré (avant toute saisie) : sert au « était … » du calcul en direct. */
  const apercuLu = ref<ApercuValeurApi | null>(null)
  const { erreur: erreurApercu, dire: direApercu } = useEnvoi()
  const enregistrement = useEnvoi()
  let numero = 0
  /** Notes du dernier aperçu demandé, et s'il est encore en vol. */
  let demandees = ''
  let enVol = false
  let enregistrementRefuse = false
  let minuteur: ReturnType<typeof setTimeout> | undefined
  /** Un aperçu est programmé ou en cours : l'affiché ne suit pas encore la saisie. */
  const attendu = ref(false)
  const apercuAJour = computed(() => !attendu.value && erreurApercu.value === '' && apercu.value !== null)
  const modifie = computed(() => initial.value !== '' && JSON.stringify(brouillon) !== initial.value)

  const relancer = async (): Promise<void> => {
    numero += 1
    const moi = numero
    demandees = parametresApercuValeur(brouillon)
    attendu.value = true
    enVol = true
    try {
      const r = await api.lireApercuValeur({ id: id.value, requete: demandees })
      if (moi !== numero) return
      apercu.value = r
      if (demandees === parametresApercuValeur(brouillonValeurDe(initiative.value))) apercuLu.value = r
      erreurApercu.value = ''
    } catch (e) {
      if (moi === numero) direApercu(e)
    } finally {
      if (moi === numero) {
        attendu.value = false
        enVol = false
      }
    }
  }
  /** Revient à l'état lu (Annuler, nouvelle lecture de la fiche) et relit l'aperçu de cet état. */
  const reinitialiser = (): void => {
    const lu = brouillonValeurDe(initiative.value)
    Object.assign(brouillon, lu)
    initial.value = JSON.stringify(lu)
    clearTimeout(minuteur)
    erreurApercu.value = ''
    void relancer()
  }
  watch(id, reinitialiser, { immediate: true })
  // Nouvelle lecture de la même fiche (par exemple « Valider la complexité ») : une saisie non enregistrée n'est jamais effacée ; seule la référence de comparaison suit la lecture.
  watch(initiative, () => {
    // Après un refus du serveur, la relecture fait foi (audit m8) ; sinon une saisie non enregistrée est gardée.
    if (!modifie.value || enregistrementRefuse) { enregistrementRefuse = false; reinitialiser(); return }
    initial.value = JSON.stringify(brouillonValeurDe(initiative.value))
  })
  // Seules les notes et la taille changent l'aperçu ; revenir à la saisie du dernier aperçu demandé n'en relance pas un.
  watch(() => parametresApercuValeur(brouillon), () => {
    clearTimeout(minuteur)
    if (parametresApercuValeur(brouillon) === demandees) {
      attendu.value = enVol
      return
    }
    attendu.value = true
    minuteur = setTimeout(() => void relancer(), DELAI_APERCU)
  })
  onBeforeUnmount(() => clearTimeout(minuteur))

  /** Attend l'aperçu de la saisie en cours, puis envoie une seule commande ; rend `true` si elle est écrite. */
  const enregistrer = async (): Promise<boolean> => {
    if (attendu.value) {
      clearTimeout(minuteur)
      await relancer()
    }
    if (!apercuAJour.value) return false
    const ecrit = await enregistrement.executer(() => api.noterValeur(corpsNoterValeur(id.value, brouillon)))
    enregistrementRefuse = !ecrit
    return ecrit
  }

  /** Nombre de champs de valeur changés depuis l'état lu (une note, la taille, la nature, la valeur attendue : un chacun). */
  const nbChangements = computed(() => {
    if (initial.value === '') return 0
    const lu = JSON.parse(initial.value) as BrouillonValeur
    const notes = (Object.keys(brouillon.notes) as (keyof BrouillonValeur['notes'])[]).filter((k) => brouillon.notes[k] !== lu.notes[k]).length
    return notes + (brouillon.taille !== lu.taille ? 1 : 0) + (JSON.stringify(brouillon.nature) !== JSON.stringify(lu.nature) ? 1 : 0) + (brouillon.valeurAttendue !== lu.valeurAttendue ? 1 : 0)
  })

  return { brouillon, apercu, apercuLu, nbChangements, apercuAJour, modifie, erreurApercu, enregistrer, annuler: reinitialiser, envoi: enregistrement.envoi, erreur: enregistrement.erreur }
}

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { pastilleModifiable } from '~/utils/edition'
import type { ChampVue, FicheVue } from '~/utils/fiches/types'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'

/**
 * Pastille d'un champ à choix du bandeau (catégorie, classement, niveau…) : modifiable d'un clic quand le serveur annonce le champ
 * modifiable, sinon simple pastille. Même geste que le statut ; l'écriture passe par la commande de modification du type.
 */
const props = defineProps<{ fiche: FicheVue; champ: ChampVue; libelle: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { aRole } = useSession()
const api = useApi()
const envoi = ref(false)
const erreur = ref('')
const pastille = ref<InstanceType<typeof PastilleEditable> | null>(null)

const modifiable = computed(() => pastilleModifiable(props.fiche.type, props.champ.cle, props.fiche.modifiable, aRole('architecte')))
const libelleDe = (valeur: string): string => {
  const cle = `code.${props.champ.code ?? props.champ.cle}.${valeur}`
  return te(cle) ? t(cle) : valeur
}
const options = computed(() => (modifiable.value?.options ?? []).map((o) => ({ valeur: o, libelle: libelleDe(o), couleur: 'brouillon' as const })))

const choisir = async (valeur: string): Promise<void> => {
  const m = modifiable.value
  if (m === undefined || envoi.value) return
  envoi.value = true
  erreur.value = ''
  try {
    const { commande, corps } = m.ecrire(props.fiche.brut, valeur, props.fiche.empreinte)
    await api.ecrire(`commandes/${commande}`, 'POST', corps)
    pastille.value?.fermer()
    emit('change')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
    pastille.value?.fermer()
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <PastilleEditable
    ref="pastille"
    :libelle="libelle"
    couleur="brouillon"
    :options="options"
    :etiquette="`${t('socle.pastille.changer')} : ${libelle}`"
    :menu="t('socle.pastille.menu')"
    :occupe="envoi"
    :erreur="erreur"
    @choisi="choisir"
  />
</template>

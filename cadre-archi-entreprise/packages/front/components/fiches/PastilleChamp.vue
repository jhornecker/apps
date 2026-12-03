<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { pastilleModifiable } from '~/utils/edition'
import type { TypeObjet } from '~/composables/useI18nStatut'
import type { ObjetApi } from '~/utils/fiches/types'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'

/**
 * Pastille d'un champ à choix du bandeau (catégorie, classement, niveau…) : modifiable d'un clic quand le serveur annonce le champ
 * modifiable, sinon simple pastille. Même geste que le statut ; l'écriture passe par la commande de modification du type.
 */
const props = defineProps<{ type: TypeObjet; objet: ObjetApi; modifiable: readonly string[]; empreinte?: string | null; cle: string; code?: string | undefined; libelle: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { aRole } = useSession()
const api = useApi()
const envoi = ref(false)
const erreur = ref('')
const pastille = ref<InstanceType<typeof PastilleEditable> | null>(null)

const modifiable = computed(() => pastilleModifiable(props.type, props.cle, props.modifiable, aRole('architecte')))
const libelleDe = (valeur: string): string => {
  const cle = `code.${props.code ?? props.cle}.${valeur}`
  return te(cle) ? t(cle) : valeur
}
const options = computed(() => (modifiable.value?.options ?? []).map((o) => ({ valeur: o, libelle: libelleDe(o), couleur: 'brouillon' as const })))

const choisir = async (valeur: string): Promise<void> => {
  const m = modifiable.value
  if (m === undefined || envoi.value) return
  envoi.value = true
  erreur.value = ''
  try {
    const { commande, corps } = m.ecrire(props.objet, valeur, props.empreinte ?? null)
    const reponse = await api.ecrire<{ resultats?: { issue: string; code: string | null }[] } | null>(`commandes/${commande}`, 'POST', corps)
    // Le démarrage rend l'issue de chaque initiative : un refus (en cours, livrée…) est dit, jamais muet.
    const refus = reponse?.resultats?.find((r) => r.issue === 'refusee')
    pastille.value?.fermer()
    if (refus !== undefined) {
      const cle = `erreur.detail.${refus.code ?? ''}`
      erreur.value = te(cle) ? t(cle) : t('erreur.generique')
      return
    }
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

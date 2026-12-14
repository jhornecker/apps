<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EtatMaitre } from '~/utils/donnees-maitres-simule'

/** État du système maître d'une donnée (UX-E23, D5) : vert pour un seul maître, orange pour plusieurs. Le texte dit l'état, la couleur le double. */
const props = defineProps<{ etat: EtatMaitre; nombre: number }>()
const { t } = useI18n()
const couleur = computed(() => (props.etat === 'unique' ? 'conforme' : props.etat === 'plusieurs' ? 'attente' : 'brouillon'))
const libelle = computed(() => (props.etat === 'plusieurs' ? t('donnees_maitres.maitre.plusieurs', { n: props.nombre }) : t(`donnees_maitres.maitre.${props.etat}`)))
</script>

<template>
  <Pill
    :couleur="couleur"
    :libelle="libelle"
  />
</template>

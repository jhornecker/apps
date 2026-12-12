<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { decomposerDuree } from '~/utils/sante'

/** Durée lisible (ms ou s), formatée par Intl selon la langue. */
const props = defineProps<{ ms: number }>()
const { t, n } = useI18n()
const d = computed(() => decomposerDuree(props.ms))
</script>

<template>
  <span>{{ t(`sante.duree.${d.cle}`, { n: n(d.valeur, 'decimal') }) }}</span>
</template>

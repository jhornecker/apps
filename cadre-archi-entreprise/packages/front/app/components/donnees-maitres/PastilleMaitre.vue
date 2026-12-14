<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EtatMaitre } from '~/utils/donnees-maitres-simule'

/**
 * État du système maître d'une donnée (UX-E23, D5) : vert pour un seul maître, orange pour plusieurs, avec son point de couleur (PNG 01).
 * Le texte dit l'état, la couleur le double.
 */
const props = defineProps<{ etat: EtatMaitre; nombre: number }>()
const { t } = useI18n()
const libelle = computed(() => (props.etat === 'plusieurs' ? t('donnees_maitres.maitre.plusieurs', { n: props.nombre }) : t(`donnees_maitres.maitre.${props.etat}`)))
</script>

<template>
  <span :class="['pastille', etat]"><i aria-hidden="true" />{{ libelle }}</span>
</template>

<style scoped>
.pastille { --teinte: var(--statut-brouillon); display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.1rem 0.55rem; border-radius: 999px; font-size: 0.8125rem; font-weight: 600; color: var(--texte); background: color-mix(in srgb, var(--teinte) 16%, var(--surface)); }
.pastille i { width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--teinte); }
.unique { --teinte: var(--statut-conforme); }
.plusieurs { --teinte: var(--statut-attente); }
</style>

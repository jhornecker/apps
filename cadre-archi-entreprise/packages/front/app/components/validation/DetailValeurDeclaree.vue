<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ValeurDeclareeApi } from '~/utils/valeur'

/**
 * Détail de l'attendu « Valeur déclarée » de la porte B (UX-E08-F02, RG-VPB-05, maquette écran 2) : « 3,0 / 5 · 4 notes sur 4 · valeur attendue décrite », ou
 * « Aucune note », puis « Requise pour franchir la porte B » (RG-VPB-06). La description est conseillée, sans effet sur le statut. Composé depuis
 * `valeurDeclaree` rendu par le serveur ; le front ne calcule rien.
 */
const props = defineProps<{ detail: ValeurDeclareeApi }>()
const { t, n } = useI18n()
const texte = computed(() => {
  const d = props.detail
  if (d.valeur === null) return t('validation.valeur.aucune_note')
  return t('validation.valeur.detail', {
    valeur: n(d.valeur, 'dixieme'),
    notes: t('valeur.notes_sur', { n: d.comptees, total: d.total }, d.comptees),
    decrite: t(d.decrite ? 'validation.valeur.decrite' : 'validation.valeur.a_decrire'),
  })
})
</script>

<template>
  <span class="detail">{{ texte }}</span>
  <span class="detail requise">{{ t('validation.valeur.requise') }}</span>
</template>

<style scoped>
.detail { color: var(--texte-secondaire); font-size: 0.8125rem; }
.requise { font-style: italic; }
</style>

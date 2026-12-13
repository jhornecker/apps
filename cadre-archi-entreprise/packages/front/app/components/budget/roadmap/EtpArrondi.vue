<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'

/**
 * ETP d'une case (UX-E04-F13 RG-PER-12, F18) : l'arrondi au demi-ETP supérieur en gras (rouge quand le serveur dit qu'il dépasse), la valeur calculée en petit
 * quand elle diffère. Les deux valeurs viennent du serveur. Le libellé accessible dit les deux.
 */
defineProps<{ arrondi: number; besoin: number; depasse: boolean }>()
const { t } = useI18n()
const f = useFormatBudget()
</script>

<template>
  <span class="etp-arrondi"><span class="masque">{{ t('budget.roadmap.etp_arrondi', { arrondi: f.formaterNombre(arrondi, 1), besoin: f.formaterNombre(besoin, 2) }) }}</span><b
    :class="{ depasse }"
    aria-hidden="true"
  >{{ f.formaterNombre(arrondi, 1) }}</b><small
    v-if="f.formaterNombre(besoin, 2) !== f.formaterNombre(arrondi, 2)"
    aria-hidden="true"
  >{{ f.formaterNombre(besoin, 2) }}</small></span>
</template>

<style scoped>
.etp-arrondi { position: relative; white-space: nowrap; font-variant-numeric: tabular-nums; }
.depasse { color: var(--texte-ecart); }
.masque { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
small { margin-left: 0.3em; color: var(--texte-secondaire); font-weight: 400; }
</style>

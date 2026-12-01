<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PrioriteApi } from '~/utils/priorisation'

/**
 * Pastille de priorité (P1, P2, P3) : couleurs par variables de thème (`--priorite-N`), libellé de vue-i18n. Le rang, s'il existe, est
 * dans l'infobulle et le libellé d'accessibilité, jamais dans la pastille (la maquette n'affiche que P1, P2, P3).
 */
const props = defineProps<{ priorite: PrioriteApi; rang?: number | null }>()
const { t } = useI18n()
const titre = (): string => (props.priorite === 'p1' && props.rang != null ? t('priorisation.pastille_rang', { priorite: t(`priorisation.court.${props.priorite}`), rang: props.rang }) : t(`priorisation.priorite.${props.priorite}`))
</script>

<template>
  <span
    class="priorite"
    :class="`priorite--${priorite}`"
    :title="titre()"
    :aria-label="titre()"
    role="img"
  >{{ t(`priorisation.court.${priorite}`) }}</span>
</template>

<style scoped>
.priorite {
  display: inline-block; flex: none; padding: 0 0.4rem; border-radius: var(--rayon-petit); font-size: 0.6875rem; font-weight: 700; line-height: 1.5; white-space: nowrap;
  color: var(--surface); background: var(--priorite-couleur, var(--statut-brouillon));
}
.priorite--p1 { --priorite-couleur: var(--priorite-1); }
.priorite--p2 { --priorite-couleur: var(--priorite-2); }
.priorite--p3 { --priorite-couleur: var(--priorite-3); }
</style>

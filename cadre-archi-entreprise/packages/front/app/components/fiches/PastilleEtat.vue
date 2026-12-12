<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { NiveauEtat } from '~/utils/environnement'

/** Pastille ronde d'état : ✓ conforme, ⚠ à surveiller, triangle risque, tiret sans objet. Le sens est aussi porté par le libellé accessible. */
defineProps<{ niveau: NiveauEtat; petite?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <span
    class="pastille"
    :class="[`pastille--${niveau}`, { 'pastille--petite': petite }]"
    role="img"
    :aria-label="t(`environnement.niveau.${niveau}`)"
  >
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        v-if="niveau === 'ok'"
        d="M5 12.5l4.5 4.5L19 7.5"
      />
      <path
        v-else-if="niveau === 'warn'"
        d="M12 8v5M12 17h.01"
      />
      <template v-else-if="niveau === 'risk'">
        <path d="M12 4l9 16H3z" />
        <path d="M12 10v4M12 17h.01" />
      </template>
      <path
        v-else
        d="M7 12h10"
      />
    </svg>
  </span>
</template>

<style scoped>
.pastille { display: inline-grid; place-items: center; width: 2.4rem; height: 2.4rem; border-radius: 50%; flex: none; color: var(--couleur-sur-accent); background: var(--statut-brouillon); }
.pastille--petite { width: 1.9rem; height: 1.9rem; }
.pastille--ok { background: var(--statut-conforme); }
.pastille--warn { background: var(--statut-attente); }
.pastille--risk { background: var(--statut-ecart); }
svg { width: 55%; height: 55%; stroke: currentColor; fill: none; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
</style>

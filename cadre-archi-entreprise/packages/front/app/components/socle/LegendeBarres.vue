<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Légende d'une ligne sous un calendrier de barres (UX-E27) : les trois états de la barre unique. */
const { t } = useI18n()
const etats = ['planifiee', 'retenue', 'non_retenue'] as const
</script>

<template>
  <ul class="legende-barres">
    <li
      v-for="e in etats"
      :key="e"
    >
      <i
        class="echantillon"
        :class="e"
        aria-hidden="true"
      />{{ t(`barre_temps.etat.${e}`) }}
    </li>
  </ul>
</template>

<style scoped>
.legende-barres { display: flex; flex-wrap: wrap; gap: 1rem; list-style: none; margin: 0.5rem 0 0; padding: 0; font-size: 0.78rem; color: var(--texte-secondaire); }
.legende-barres li { display: inline-flex; align-items: center; gap: 0.35rem; }
.echantillon { display: inline-block; width: 1.6rem; height: 0.7rem; border-radius: var(--rayon-petit); --c: var(--portefeuille-1); box-sizing: border-box; }
.planifiee { background: linear-gradient(var(--bloc-retenu-voile), var(--bloc-retenu-voile)), var(--c); }
.retenue { border: 2px solid var(--c); }
.non_retenue { border: 2px dashed var(--c); }
</style>

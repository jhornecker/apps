<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { THEMES } from '~/utils/themes'

/** Choix du thème (par utilisateur, mémorisé) et bascule rapide clair ⇄ sombre. */
const { t } = useI18n()
const { theme, basculer } = useTheme()
</script>

<template>
  <div class="theme">
    <button
      type="button"
      class="bascule"
      :aria-label="theme === 'sombre' ? t('theme.bascule_clair') : t('theme.bascule_sombre')"
      @click="basculer"
    >
      <span aria-hidden="true">{{ theme === 'sombre' ? '☀' : '☾' }}</span>
    </button>
    <label class="choix">
      <span class="visuel-cache">{{ t('theme.choix') }}</span>
      <select v-model="theme">
        <option
          v-for="th in THEMES"
          :key="th"
          :value="th"
        >{{ t(`theme.${th}`) }}</option>
      </select>
    </label>
  </div>
</template>

<style scoped>
.theme { display: flex; align-items: center; gap: 0.4rem; }
.bascule, select {
  font: inherit;
  color: var(--texte);
  background: var(--surface);
  border: 1px solid var(--bordure);
  border-radius: var(--rayon-petit);
  padding: 0.3rem 0.55rem;
  cursor: pointer;
}
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>

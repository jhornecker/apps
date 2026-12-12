<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Domaines de messagerie autorisés, en lecture seule : l'opérateur les règle dans le hub, aucune route de Cadre ne les écrit. */
defineProps<{ domaines: readonly string[] }>()
const { t } = useI18n()
</script>

<template>
  <div class="domaines">
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    ><rect
      x="4"
      y="11"
      width="16"
      height="10"
      rx="2"
    /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
    <span>
      <b>{{ t('utilisateurs.domaines.titre') }}</b>
      <template v-if="domaines.length > 0">
        <span
          v-for="d in domaines"
          :key="d"
          class="tag"
        >{{ d }}</span>
      </template>
      <template v-else>
        {{ t('utilisateurs.domaines.aucun') }}
      </template>
      · {{ t('utilisateurs.domaines.aide') }}
    </span>
  </div>
</template>

<style scoped>
.domaines { display: flex; align-items: center; gap: 0.6rem; padding: 0.55rem 0.9rem; background: var(--bandeau-fond); border: 1px solid var(--bordure); border-radius: var(--rayon); font-size: 0.875rem; color: var(--texte-secondaire); }
.domaines b { color: var(--texte); font-weight: 600; }
.domaines svg { flex: none; }
.tag { display: inline-block; margin: 0 0.15rem; padding: 0 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); font-family: var(--police-mono); font-size: 0.8125rem; }
</style>

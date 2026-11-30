<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { BlocQuestion } from '~/utils/chat'

/**
 * Question de clarification de l'assistant : les choix sont des boutons (un clic envoie le choix comme message). Le texte vient
 * du modèle : il est interpolé (échappé), jamais interprété.
 */
defineProps<{ bloc: BlocQuestion; repondue: boolean; desactive: boolean }>()
const emit = defineEmits<{ choisir: [choix: string] }>()
const { t } = useI18n()
</script>

<template>
  <section
    class="question"
    :class="{ repondue }"
    :aria-label="t('chat.question.titre')"
  >
    <p class="enonce">
      {{ bloc.question }}
    </p>
    <ul
      v-if="bloc.choix.length > 0"
      class="choix"
    >
      <li
        v-for="c in bloc.choix"
        :key="c"
      >
        <button
          type="button"
          :disabled="repondue || desactive"
          @click="emit('choisir', c)"
        >
          {{ c }}
        </button>
      </li>
    </ul>
    <p
      v-if="!repondue && bloc.choix.length > 0"
      class="autre"
    >
      {{ t('chat.question.autre') }}
    </p>
    <p
      v-if="repondue"
      class="autre"
    >
      {{ t('chat.question.repondue') }}
    </p>
  </section>
</template>

<style scoped>
.question { margin-top: 0.6rem; padding: 0.6rem 0.75rem; border-radius: var(--rayon-petit); background: var(--surface-douce); border: 1px solid var(--bordure); }
.question.repondue { opacity: 0.75; }
.enonce { margin: 0 0 0.5rem; font-weight: 600; }
.choix { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.choix button { font: inherit; font-size: 0.875rem; padding: 0.4rem 0.9rem; border-radius: 999px; border: 1px solid var(--couleur-accent); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.choix button:hover:not(:disabled) { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.choix button:disabled { cursor: default; border-color: var(--bordure); color: var(--texte-secondaire); }
.autre { margin: 0.5rem 0 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>

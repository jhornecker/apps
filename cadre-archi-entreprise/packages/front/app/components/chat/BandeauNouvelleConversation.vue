<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Dit que la conversation précédente (commencée sur une autre page ou un autre objet) n'est pas reprise d'office, et laisse la reprendre.
 * Annoncé poliment ; disparaît dès qu'on envoie un message ou qu'on reprend (la session vide `precedente`).
 */
const { t } = useI18n()
const chat = useChat()
</script>

<template>
  <div
    v-if="chat.precedente.value !== null"
    class="nouvelle"
    role="status"
    data-testid="bandeau-nouvelle-conversation"
  >
    <p>{{ t('chat.contexte.nouvelle_conversation') }}</p>
    <button
      type="button"
      @click="chat.reprendrePrecedente()"
    >
      {{ t('chat.contexte.reprendre_precedente') }}
    </button>
  </div>
</template>

<style scoped>
.nouvelle { display: grid; gap: 0.5rem; justify-items: start; padding: 0.6rem 0.75rem; border: 1px solid var(--bordure); border-radius: 0.5rem; background: var(--surface); color: var(--texte); font-size: 0.875rem; }
.nouvelle p { margin: 0; }
.nouvelle button { font: inherit; font-size: 0.875rem; padding: 0.35rem 0.8rem; border-radius: 999px; border: 1px solid var(--couleur-accent); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.nouvelle button:hover { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.nouvelle button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** En-tête du panneau : titre de la conversation, « Conversations » (bascule vers la liste), « Nouvelle », « Réduire ». */
defineProps<{ titre: string; historique: boolean; desactiveNouvelle: boolean }>()
const emit = defineEmits<{ basculer: []; nouvelle: []; reduire: [] }>()
const { t } = useI18n()
</script>

<template>
  <header class="entete">
    <h2 class="titre-panneau">
      <svg
        class="icone"
        viewBox="0 0 24 24"
        width="18"
        height="18"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linejoin="round"
        />
      </svg>
      <span class="intitule">{{ titre }}</span>
    </h2>
    <div class="actions">
      <button
        type="button"
        class="action"
        @click="emit('basculer')"
      >
        {{ historique ? t('chat.retour') : t('chat.historique') }}
      </button>
      <button
        type="button"
        class="action"
        :disabled="desactiveNouvelle"
        @click="emit('nouvelle')"
      >
        {{ t('chat.nouvelle') }}
      </button>
      <button
        type="button"
        class="action reduire"
        :aria-label="t('chat.reduire')"
        :title="`${t('chat.reduire')} (${t('chat.raccourci')})`"
        @click="emit('reduire')"
      >
        <span aria-hidden="true">–</span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.entete { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.6rem 0.9rem; background: var(--surface); border-bottom: 1px solid var(--bordure); }
.titre-panneau { margin: 0; font-size: 1rem; display: flex; align-items: center; gap: 0.45rem; min-width: 0; }
.icone { flex: none; color: var(--couleur-accent); }
.intitule { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.actions { display: flex; gap: 0.35rem; flex: none; }
.action { font: inherit; font-size: 0.8125rem; padding: 0.3rem 0.7rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.action:hover:not(:disabled) { border-color: var(--couleur-accent); color: var(--couleur-accent); }
.action:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.action:disabled { opacity: 0.5; cursor: not-allowed; }
@media (max-width: 900px) {
  .entete { flex-wrap: wrap; }
  .titre-panneau { flex: 1 1 100%; }
  .actions { flex: 1 1 100%; }
  .actions .reduire { margin-left: auto; }
}
</style>

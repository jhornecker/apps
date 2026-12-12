<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** État de chargement annoncé aux lecteurs d'écran ; le mouvement s'arrête si l'utilisateur le demande. */
const { t } = useI18n()
</script>

<template>
  <div
    class="chargement"
    role="status"
    aria-live="polite"
  >
    <span
      class="rond"
      aria-hidden="true"
    />
    <span>{{ t('socle.chargement') }}</span>
  </div>
</template>

<style scoped>
.chargement {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 2rem 1rem;
  color: var(--texte-secondaire);
}
.rond {
  width: 1.1rem;
  height: 1.1rem;
  border-radius: 50%;
  border: 2px solid var(--bordure);
  border-top-color: var(--couleur-accent);
  animation: tour 0.9s linear infinite;
}
@keyframes tour {
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .rond { animation: none; }
}
</style>

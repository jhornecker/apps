<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { classeTon } from '~/utils/planification'

/**
 * Lecture calculée d'une vue capacitaire (« Lecture du scénario », « Lecture du capacitaire ») : une carte de phrases. Les phrases sont composées
 * par l'écran à partir des codes et paramètres rendus par le serveur (jamais par un LLM) ; ce composant ne fait que les présenter.
 */
const { t } = useI18n()
defineProps<{ titre?: string; bandeau?: boolean; phrases: readonly { code: string; ton: 'ok' | 'neutre' | 'info' | 'alerte'; texte: string }[] }>()
</script>

<template>
  <section
    v-if="phrases.length > 0"
    class="lecture"
    :class="{ bandeau }"
    :aria-label="titre ?? t('capacite.squads.verdict')"
  >
    <h2 v-if="titre">
      {{ titre }}
    </h2>
    <ul>
      <li
        v-for="(p, n) in phrases"
        :key="`${p.code}-${String(n)}`"
        :class="classeTon(p.ton)"
        :data-insight="p.code"
      >
        {{ p.texte }}
      </li>
    </ul>
  </section>
</template>

<style scoped>
.lecture { padding: 1rem 1.1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); box-shadow: var(--ombre); }
.lecture.bandeau { padding: 0; border: 0; background: transparent; box-shadow: none; }
.lecture.bandeau li { border: 1px solid var(--bordure); background: var(--surface); }
.lecture.bandeau li.ton-info { background: color-mix(in srgb, var(--statut-attente) 8%, var(--surface)); border-color: color-mix(in srgb, var(--statut-attente) 30%, var(--surface)); }
.lecture.bandeau li.ton-alerte { background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); border-color: color-mix(in srgb, var(--statut-ecart) 30%, var(--surface)); }
.lecture.bandeau li.ton-ok { background: color-mix(in srgb, var(--statut-conforme) 8%, var(--surface)); border-color: color-mix(in srgb, var(--statut-conforme) 30%, var(--surface)); }
.lecture h2 { margin: 0 0 0.7rem; font-size: 1rem; }
.lecture ul { list-style: none; display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 0; padding: 0; }
.lecture li { padding: 0.55rem 0.9rem; font-size: 0.9375rem; line-height: 1.35; border-radius: var(--rayon); background: var(--surface-douce); }
.lecture li.ton-info { background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
.lecture li.ton-alerte { background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); }
.lecture li.ton-ok { background: color-mix(in srgb, var(--statut-conforme) 10%, var(--surface)); }
</style>

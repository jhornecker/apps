<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { classeTon, texteInsight, type InsightApi } from '~/utils/planification'

/**
 * Insights de la planification : bandeau (puces seules) ou « Lecture du scénario » (carte titrée). Les chiffres et les trimestres
 * sont calculés par le serveur (jamais par un LLM) ; ce composant ne fait que composer les phrases avec vue-i18n.
 */
const props = defineProps<{ insights: readonly InsightApi[]; titre?: string; libelleTrimestre: (t: string) => string; libellePortefeuille?: (code: string) => string }>()
const { t } = useI18n()
const phrase = (i: InsightApi): string => texteInsight(i, { t: (cle, params, plural) => (plural === undefined ? t(cle, params ?? {}) : t(cle, params ?? {}, plural)), trimestre: props.libelleTrimestre, ...(props.libellePortefeuille === undefined ? {} : { portefeuille: props.libellePortefeuille }) })
</script>

<template>
  <section
    v-if="insights.length > 0"
    class="insights"
    :class="{ 'avec-titre': titre }"
    :aria-label="titre ?? t('planification.lecture.titre')"
  >
    <h2 v-if="titre">
      {{ titre }}
    </h2>
    <ul>
      <li
        v-for="(i, n) in insights"
        :key="`${i.code}-${String(n)}`"
        :class="classeTon(i.ton)"
        :data-insight="i.code"
      >
        {{ phrase(i) }}
      </li>
    </ul>
  </section>
</template>

<style scoped>
.insights ul { list-style: none; display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 0; padding: 0; }
.insights li {
  --c: var(--texte-secondaire);
  padding: 0.55rem 0.9rem; font-size: 0.9375rem; line-height: 1.35;
  border: 1px solid color-mix(in srgb, var(--c) 30%, var(--surface)); border-radius: var(--rayon);
  background: color-mix(in srgb, var(--c) 8%, var(--surface));
}
.insights li.ton-ok { --c: var(--statut-conforme); }
.insights li.ton-info { --c: var(--statut-attente); }
.insights li.ton-alerte { --c: var(--statut-ecart); }
.insights li.ton-neutre { border-color: var(--bordure); background: var(--surface); }
.insights.avec-titre { padding: 1rem 1.1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); box-shadow: var(--ombre); }
.insights.avec-titre h2 { margin: 0 0 0.7rem; font-size: 1rem; }
.insights.avec-titre li { border-color: transparent; background: var(--surface-douce); }
.insights.avec-titre li.ton-info { background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
.insights.avec-titre li.ton-alerte { background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); }
.insights.avec-titre li.ton-ok { background: color-mix(in srgb, var(--statut-conforme) 10%, var(--surface)); }
</style>

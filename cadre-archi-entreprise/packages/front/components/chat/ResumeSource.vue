<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SourceMasseApi } from '~/utils/chat'

/**
 * Résumé court d'une masse venue d'un tableau (UX-E13-L5, D-L5-9) : une phrase de comptes, rien d'autre à lire. Tous les nombres sont servis
 * (`SourceMasseApi.comptes`) : le front ne somme ni ne compare. Un fichier arbitré redéposé est dit reconnu, avec les lignes laissées de côté.
 */
const props = defineProps<{ source: SourceMasseApi }>()
const { t, n } = useI18n()
const c = computed(() => props.source.comptes)
const phrase = computed(() => t(props.source.arbitrage === 'fichier' ? 'chat.masse.source.resume_fichier' : 'chat.masse.source.resume', {
  lues: n(c.value.lues, 'entier'), sures: n(c.value.sures, 'entier'), arbitrer: n(c.value.problemes, 'entier'), nonModifiables: n(c.value.nonModifiables, 'entier'), sansCorrespondance: n(c.value.sansCorrespondance, 'entier'),
}))
</script>

<template>
  <div class="resume">
    <p
      v-if="source.depuisArbitrage"
      class="reconnu"
    >
      {{ t('chat.masse.source.depuis_arbitrage') }}
    </p>
    <p class="comptes">
      {{ phrase }}
      <span v-if="c.inchangees > 0">{{ t('chat.masse.source.inchangees', { n: n(c.inchangees, 'entier') }, c.inchangees) }}</span>
    </p>
    <p
      v-if="source.depuisArbitrage && c.problemes > 0"
      class="non-arbitrees"
    >
      {{ t('chat.masse.source.non_arbitrees', { n: n(c.problemes, 'entier') }, c.problemes) }}
    </p>
  </div>
</template>

<style scoped>
.resume { display: grid; gap: 0.4rem; }
p { margin: 0; }
.comptes { font-size: 0.9rem; font-weight: 600; }
.reconnu, .non-arbitrees { font-size: 0.85rem; color: var(--texte-secondaire); }
</style>

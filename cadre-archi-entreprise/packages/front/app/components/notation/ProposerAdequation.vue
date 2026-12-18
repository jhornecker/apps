<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Premier geste d'un onglet d'adéquation (UX-E32-F03) : « Proposer avec l'assistant » remplit les critères et l'avis en une fois, avec le passage cité.
 * Bouton plein tant que l'onglet est vide ; discret ensuite. Pas d'appel à l'ouverture : rien ne part sans ce geste.
 */
defineProps<{ premier: boolean; propose: boolean; modifiable: boolean; enCours?: boolean }>()
const emit = defineEmits<{ proposer: []; ecarter: [] }>()
const { t } = useI18n()
</script>

<template>
  <section
    v-if="modifiable"
    class="proposer"
    :class="{ premier, propose }"
    data-testid="proposer-adequation"
  >
    <div class="texte">
      <strong>{{ propose ? t('assistant_d_abord.adequation.titre_propose') : premier ? t('assistant_d_abord.adequation.titre_premier') : '' }}</strong>
      <small v-if="propose || premier">{{ propose ? t('assistant_d_abord.adequation.aide_propose') : t('assistant_d_abord.adequation.aide_premier') }}</small>
    </div>
    <button
      v-if="propose"
      type="button"
      class="bouton"
      @click="emit('ecarter')"
    >
      {{ t('assistant_d_abord.adequation.ecarter') }}
    </button>
    <button
      v-else
      type="button"
      class="bouton"
      :class="{ principal: premier }"
      :disabled="enCours === true"
      :aria-busy="enCours === true"
      @click="emit('proposer')"
    >
      {{ t('assistant.bandeau.demander') }}
    </button>
  </section>
</template>

<style scoped>
.proposer { display: flex; flex-wrap: wrap; align-items: center; gap: 0.7rem; justify-content: flex-end; }
.proposer.premier, .proposer.propose { justify-content: space-between; padding: 0.8rem 1.1rem; background: var(--provenance-assistant-fond); border: 1px solid color-mix(in srgb, var(--provenance-assistant-texte) 25%, var(--surface)); border-radius: var(--rayon); }
.texte { display: grid; gap: 0.15rem; flex: 1; min-width: 14rem; }
@media (max-width: 56.25rem) { .texte { grid-template-columns: minmax(0, 1fr); } }
.texte small { color: var(--texte-secondaire); font-size: 0.85rem; }
</style>

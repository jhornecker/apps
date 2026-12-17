<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FichePassage from '~/components/mep/FichePassage.vue'
import type { ReleaseApi } from '~/utils/mep'

/**
 * Préparation du comité (UX-E37, Q4) : sous le tableau des versions, la fiche de passage de chaque version inscrite et pas encore jugée. Le porteur y marque ses points,
 * avec une note courte ; tout reste modifiable en séance. Les fiches et les gestes sont ceux que le serveur sert pour cette personne.
 */
const props = defineProps<{ releases: ReleaseApi[] }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const aPreparer = computed(() => props.releases.filter((r) => r.fiche !== null && r.seance !== null))
</script>

<template>
  <section
    v-if="aPreparer.length > 0"
    class="preparation"
    data-testid="preparation-passages"
  >
    <article
      v-for="r in aPreparer"
      :key="r.id"
    >
      <h3>{{ t('mep.fiche.titre_prepa', { version: r.version }) }}</h3>
      <p class="aide">
        {{ t('mep.fiche.mode_prepa') }}
      </p>
      <FichePassage
        v-if="r.fiche"
        :fiche="r.fiche"
        :release="r.id"
        :seance="r.seance ?? ''"
        @change="emit('change')"
      />
    </article>
  </section>
</template>

<style scoped>
.preparation { display: grid; gap: 1rem; }
article { display: grid; gap: 0.5rem; padding: 0.75rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
h3 { margin: 0; font-size: 1rem; }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>

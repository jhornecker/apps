<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiEnjeux } from '~/api/enjeux'
import type { ArbreEnjeuxApi } from '~/api/enjeux.types'
import { grouperParStrategique } from '~/utils/enjeux-groupes'

/** Enjeux visés, regroupés par enjeu stratégique (lus dans l'arbre des enjeux). Un enjeu sans stratégique est listé à part. */
const props = defineProps<{ ids: readonly string[] }>()
const { t } = useI18n()
const api = useApiEnjeux()
const arbre = ref<ArbreEnjeuxApi | null>(null)
onMounted(async () => {
  try {
    arbre.value = await api.lireArbreEnjeux()
  } catch {
    arbre.value = null
  }
})
const groupes = computed(() => grouperParStrategique(arbre.value, props.ids))
</script>

<template>
  <div
    v-if="ids.length > 0"
    class="groupes"
  >
    <div
      v-for="g in groupes"
      :key="g.strategique ?? 'aucun'"
      class="groupe"
    >
      <p class="strategique">
        {{ g.strategique ?? t('rapprochement.sans_strategique') }}
      </p>
      <p class="enjeux">
        <span
          v-for="e in g.enjeux"
          :key="e.id"
          class="etiquette"
        >{{ e.titre }}</span>
      </p>
    </div>
  </div>
</template>

<style scoped>
.groupes { display: grid; gap: 0.4rem; margin-bottom: 0.4rem; }
@media (max-width: 56.25rem) { .groupes { grid-template-columns: minmax(0, 1fr); } }
.strategique { margin: 0; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--texte-secondaire); }
.enjeux { margin: 0.15rem 0 0; display: flex; flex-wrap: wrap; gap: 0.3rem; }
.etiquette { font-size: 0.75rem; padding: 0.05rem 0.55rem; border-radius: 999px; background: var(--surface-douce); border: 1px solid var(--bordure); }
</style>

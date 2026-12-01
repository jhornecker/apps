<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ListeScenarios from '~/components/scenarios/ListeScenarios.vue'
import PanneauScenario from '~/components/scenarios/PanneauScenario.vue'

/** Scénarios : la liste par portefeuille et, sous la liste, les placements du scénario ouvert. */
const { t } = useI18n()
const ouvert = ref<string | undefined>(undefined)
const liste = ref<InstanceType<typeof ListeScenarios> | null>(null)
</script>

<template>
  <div class="scenarios">
    <p class="intro">
      {{ t('scenarios.intro') }}
    </p>
    <ListeScenarios
      ref="liste"
      @ouvrir="ouvert = $event"
    />
    <PanneauScenario
      v-if="ouvert"
      :id="ouvert"
      @change="liste?.charger()"
    />
  </div>
</template>

<style scoped>
.scenarios { display: grid; gap: 1.25rem; }
.intro { margin: 0; color: var(--texte-secondaire); }
</style>

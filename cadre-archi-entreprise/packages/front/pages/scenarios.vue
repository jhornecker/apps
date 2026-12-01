<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CompositionRoadmap from '~/components/scenarios/CompositionRoadmap.vue'
import ListeScenarios from '~/components/scenarios/ListeScenarios.vue'
import PanneauScenario from '~/components/scenarios/PanneauScenario.vue'

/** Scénarios : la liste par portefeuille avec les placements du scénario ouvert, et la composition de la roadmap avec son état. */
const { t } = useI18n()
const route = useRoute()
// `?onglet=composition` : l'écran de planification (L4-E04) y envoie pour comparer à un cliché.
const onglet = ref(route.query['onglet'] === 'composition' ? 'composition' : 'scenarios')
const ouvert = ref<string | undefined>(undefined)
const liste = ref<InstanceType<typeof ListeScenarios> | null>(null)
const onglets = [
  { cle: 'scenarios', libelle: t('scenarios.onglet.scenarios') },
  { cle: 'composition', libelle: t('scenarios.onglet.composition') },
]
</script>

<template>
  <div class="scenarios">
    <p class="intro">
      {{ t('scenarios.intro') }}
    </p>
    <Onglets
      v-model="onglet"
      :onglets="onglets"
      :etiquette="t('scenarios.titre')"
    >
      <div
        v-if="onglet === 'scenarios'"
        class="contenu"
      >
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
      <CompositionRoadmap v-else-if="onglet === 'composition'" />
    </Onglets>
  </div>
</template>

<style scoped>
.scenarios, .contenu { display: grid; gap: 1.25rem; }
.intro { margin: 0; color: var(--texte-secondaire); }
</style>

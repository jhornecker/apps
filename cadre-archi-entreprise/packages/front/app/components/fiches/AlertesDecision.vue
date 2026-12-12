<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useApiInstances } from '~/api/instances'
import { useI18n } from 'vue-i18n'

/**
 * Alertes d'une décision : aucune séance prévue pour son instance, portefeuille absent du paramétrage. Jamais bloquantes :
 * elles signalent, la fiche reste utilisable. Calculées par le serveur (domaine), relues quand la fiche change.
 */
const props = defineProps<{ id: string; /** Change à chaque modification de la fiche : relance la lecture. */ empreinte?: string | undefined }>()
const { t } = useI18n()
const api = useApiInstances()
const alertes = ref<readonly string[]>([])

const charger = async (): Promise<void> => {
  try {
    alertes.value = (await api.lireAlertesDecision({ id: props.id })).alertes
  } catch {
    // Une alerte illisible n'empêche pas de lire la fiche.
    alertes.value = []
  }
}
onMounted(charger)
watch(() => [props.id, props.empreinte], charger)
</script>

<template>
  <ul
    v-if="alertes.length > 0"
    class="alertes"
    :aria-label="t('instances.alertes_titre')"
  >
    <li
      v-for="a in alertes"
      :key="a"
      :data-alerte="a"
    >
      <Pill
        couleur="attente"
        :libelle="t(`instances.alerte.${a}`)"
      />
    </li>
  </ul>
</template>

<style scoped>
.alertes { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0; padding: 0; list-style: none; }
.alertes li { min-width: 0; }
.alertes :deep(.pill) { white-space: normal; }
</style>

<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AjusterCout from '~/components/budget/AjusterCout.vue'
import Carte from '~/components/socle/Carte.vue'
import { useModeEdition } from '~/composables/useModeEdition'
import type { FicheArbitrageApi } from '~/utils/fiche-arbitrage'

/**
 * Ajuster le coût total depuis l'onglet Budget de la fiche complète (UX-E04-F20 Q2 : l'ajustement L6 quitte la fiche latérale, dont l'onglet Ajuster devient la
 * revue du reste à faire). Lit la fiche d'arbitrage de l'exercice affiché et monte `AjusterCout` tel quel ; rien ne s'affiche si la lecture échoue (exercice sans
 * l'initiative, extension inactive) ni si l'utilisateur ne peut pas ajuster et qu'il n'y a pas d'écart à montrer.
 */
const props = defineProps<{ id: string; exercice: string; version: number }>()
const emit = defineEmits<{ modifie: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const { edition } = useModeEdition()
const fiche = ref<FicheArbitrageApi | undefined>(undefined)
const lire = async (): Promise<void> => {
  try {
    fiche.value = await api.lireFicheArbitrage({ id: props.id, exercice: props.exercice })
  } catch {
    fiche.value = undefined
  }
}
onMounted(lire)
watch(() => [props.id, props.exercice, props.version], () => { void lire() })
const modifie = async (): Promise<void> => {
  await lire()
  emit('modifie')
}
</script>

<template>
  <Carte
    v-if="fiche && (fiche.droits.ajustement || fiche.arbitrage.ajuste)"
    :titre="t('budget.ajuster.titre')"
    data-testid="ajustement-initiative"
  >
    <AjusterCout
      :fiche="fiche"
      :edition="edition"
      @modifie="modifie"
    />
  </Carte>
</template>

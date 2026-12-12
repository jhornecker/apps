<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import EcartsBudget from '~/components/budget/EcartsBudget.vue'
import Carte from '~/components/socle/Carte.vue'
import { useFormatSnapshot } from '~/composables/useFormatSnapshot'
import type { ComparaisonSnapshotApi } from '~/utils/budget'

/**
 * « Comparer « … » à la version courante » (maquette 32) : les écarts du snapshot à l'état d'aujourd'hui, en K€, avec la note sur la
 * planification qui n'y figure pas. Présentation seule : la comparaison est calculée par `GET /budget/snapshots/:id/comparaison`.
 */
defineProps<{ comparaison: ComparaisonSnapshotApi; annee: number; libelle: (code: string) => string }>()
const { t } = useI18n()
const { nom } = useFormatSnapshot()
</script>

<template>
  <Carte
    :titre="t('budget.compare.titre', { nom: nom(comparaison.snapshot) })"
    data-testid="comparaison-snapshot"
  >
    <template #action>
      <small class="aide">{{ t('budget.compare.en_k_euros') }}</small>
    </template>
    <EcartsBudget
      :comparaison="comparaison.comparaison"
      :annee="annee"
      :avant="t('budget.compare.snapshot')"
      :apres="t('budget.compare.courant')"
      :libelle="libelle"
    />
    <p class="note">
      {{ t('budget.compare.note') }}
    </p>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); }
.note { margin: 0.9rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
</style>

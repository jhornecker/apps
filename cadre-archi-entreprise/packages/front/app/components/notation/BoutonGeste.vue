<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import IconeExport from '~/components/socle/IconeExport.vue'
import type { Geste } from '~/utils/notation'

/** Bouton d'un geste annoncé par le serveur : actif s'il est permis ; sinon affiché désactivé, sa raison (rôle, lot à venir) dans une infobulle. */
withDefaults(defineProps<{ geste: Geste; libelle: string; principal?: boolean; petit?: boolean; occupe?: boolean; exportPptx?: boolean }>(), { principal: false, petit: false, occupe: false, exportPptx: false })
const emit = defineEmits<{ clic: [] }>()
const { t } = useI18n()
</script>

<template>
  <button
    v-if="geste.permis"
    type="button"
    :class="exportPptx ? 'bouton-export' : ['bouton', { principal, petit }]"
    :disabled="occupe"
    @click="emit('clic')"
  >
    <IconeExport v-if="exportPptx" />
    {{ libelle }}
  </button>
  <Infobulle
    v-else
    :titre="t(`notation.geste.raison.${geste.raison ?? 'role'}`)"
    :focalisable="false"
  >
    <button
      type="button"
      class="bouton"
      :class="{ petit }"
      aria-disabled="true"
      :data-raison="geste.raison ?? 'role'"
    >
      {{ libelle }}<span class="cache"> · {{ t(`notation.geste.raison.${geste.raison ?? 'role'}`) }}</span>
    </button>
  </Infobulle>
</template>

<style scoped>
button[aria-disabled='true'] { opacity: 0.55; cursor: not-allowed; }
.cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>

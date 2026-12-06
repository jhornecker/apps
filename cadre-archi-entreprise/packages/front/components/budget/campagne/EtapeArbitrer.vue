<script setup lang="ts">
import GrilleCampagne from '~/components/budget/campagne/GrilleCampagne.vue'
import SansBudgetCampagne from '~/components/budget/campagne/SansBudgetCampagne.vue'
import Chargement from '~/components/socle/Chargement.vue'
import type { CriteresCampagneApi, GrilleCampagneApi } from '~/utils/grille-campagne'

/**
 * Étape « 1 · Arbitrer » (UX-E04-F17), extraite de la page en L11 : les initiatives sans budget, puis la grille de la campagne. Les critères, l'ouverture de la
 * fiche et les écritures remontent à la page, qui tient l'URL et relit.
 */
defineProps<{ grille: GrilleCampagneApi | undefined; portee: string; libelle: (code: string) => string; edition: boolean }>()
const emit = defineEmits<{ criteres: [c: CriteresCampagneApi]; modifie: []; ouvrir: [id: string] }>()
</script>

<template>
  <SansBudgetCampagne
    v-if="grille"
    :initiatives="grille.sansBudget"
    :portee="portee"
  />
  <GrilleCampagne
    v-if="grille"
    :grille="grille"
    :portee="portee"
    :libelle="libelle"
    :edition="edition"
    @criteres="(c) => emit('criteres', c)"
    @modifie="emit('modifie')"
    @ouvrir="(id) => emit('ouvrir', id)"
  />
  <Chargement v-else />
</template>

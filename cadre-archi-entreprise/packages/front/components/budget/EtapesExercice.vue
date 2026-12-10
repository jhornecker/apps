<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Les quatre étapes de l'exercice budgétaire : Campagnes (choisir ou créer), Paramètres et enveloppes, Arbitrage, Suivi. Un simple fil de navigation : chaque étape est un
 * écran qui existe déjà ; rien n'est bloqué ni imposé dans l'ordre.
 */
export type EtapeExercice = 'campagnes' | 'parametres' | 'arbitrage' | 'suivi'
const ETAPES: readonly EtapeExercice[] = ['campagnes', 'parametres', 'arbitrage', 'suivi']
defineProps<{ etape: EtapeExercice }>()
const emit = defineEmits<{ choisir: [etape: EtapeExercice] }>()
const { t } = useI18n()
</script>

<template>
  <nav
    class="etapes"
    :aria-label="t('budget.exercice_budgetaire.etapes.libelle')"
  >
    <ol>
      <li
        v-for="(e, i) in ETAPES"
        :key="e"
      >
        <button
          type="button"
          :aria-current="e === etape ? 'step' : undefined"
          :data-testid="`etape-${e}`"
          @click="emit('choisir', e)"
        >
          <span
            class="numero"
            aria-hidden="true"
          >{{ i + 1 }}</span>{{ t(`budget.exercice_budgetaire.etapes.${e}`) }}
        </button>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
ol { list-style: none; display: flex; gap: 0.5rem; margin: 0; padding: 0; flex-wrap: wrap; }
button { font: inherit; display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.4rem 0.9rem; border: 1px solid var(--bordure); border-radius: 99px; background: var(--surface); color: var(--texte); cursor: pointer; }
button[aria-current='step'] { border-color: var(--couleur-accent); background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.numero { display: inline-grid; place-items: center; width: 1.3rem; height: 1.3rem; border-radius: 50%; border: 1px solid currentcolor; font-size: 0.8rem; }
</style>

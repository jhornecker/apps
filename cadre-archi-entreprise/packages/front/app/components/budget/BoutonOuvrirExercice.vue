<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import { actionOuvrirExercice, anneeSuivante, type ResumeExerciceApi } from '~/utils/budget'

/**
 * « Ouvrir un exercice » (état vide et en-tête des pages de la campagne) : le bouton n'existe que si le serveur annonce `peutCreer` (le front ne
 * connaît aucun rôle ; `creerExercice` revalide). Il ne dépend pas du mode Lecture / Édition. Au succès, `ouvert` porte l'exercice créé.
 */
const props = defineProps<{ peutCreer: boolean; exercices: readonly ResumeExerciceApi[]; discret?: boolean }>()
const emit = defineEmits<{ ouvert: [resultat: unknown] }>()
const { t } = useI18n()
const ouvre = ref(false)
const annee = computed(() => anneeSuivante(props.exercices, new Date()))
const fait = (resultat: unknown): void => {
  ouvre.value = false
  emit('ouvert', resultat)
}
</script>

<template>
  <span v-if="peutCreer">
    <button
      type="button"
      class="bouton-ouvrir"
      :class="{ secondaire: discret }"
      data-testid="ouvrir-exercice"
      @click="ouvre = true"
    >
      {{ t('budget.ouvrir_exercice.bouton') }}
    </button>
    <FormulaireCommande
      v-if="ouvre"
      :action="actionOuvrirExercice(annee)"
      @fait="fait"
      @ferme="ouvre = false"
    />
  </span>
</template>

<style scoped>
.bouton-ouvrir { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
.bouton-ouvrir.secondaire { background: var(--surface); color: var(--couleur-accent); }
</style>

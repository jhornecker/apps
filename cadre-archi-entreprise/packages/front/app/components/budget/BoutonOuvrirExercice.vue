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
/** Dans le menu « … » (`discret`), le geste est lourd et à portée d'un clic accidentel : il demande d'abord confirmation (C6). */
const confirmation = ref(false)
const cliquer = (): void => { if (props.discret === true) confirmation.value = true; else ouvre.value = true }
const continuer = (): void => { confirmation.value = false; ouvre.value = true }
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
      @click="cliquer"
    >
      {{ t('budget.ouvrir_exercice.bouton') }}
    </button>
    <span
      v-if="confirmation"
      class="confirmation"
      role="alertdialog"
      data-testid="confirmer-ouvrir-exercice"
    >
      <span>{{ t('budget.ouvrir_exercice.confirmer', { annee }) }}</span>
      <button
        type="button"
        class="bouton-ouvrir"
        data-testid="continuer-ouvrir-exercice"
        @click="continuer"
      >{{ t('budget.ouvrir_exercice.continuer') }}</button>
      <button
        type="button"
        class="bouton-ouvrir secondaire"
        @click="confirmation = false"
      >{{ t('action.annuler') }}</button>
    </span>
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
.confirmation { display: grid; gap: 0.4rem; margin-top: 0.4rem; font-size: 0.85rem; }
@media (max-width: 56.25rem) { .confirmation { grid-template-columns: minmax(0, 1fr); } }
.bouton-ouvrir.secondaire { background: var(--surface); color: var(--couleur-accent); }
</style>

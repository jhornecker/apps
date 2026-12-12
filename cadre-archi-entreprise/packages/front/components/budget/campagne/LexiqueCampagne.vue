<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'

/**
 * Lexique de l'étape Arbitrer : repli fermé par défaut qui définit les pastilles (retenue, planifiée, non retenue, reliquat) et les mots de la grille.
 * Texte seulement, aucun calcul. Annuelle : « retenue » = dans l'annuelle, « planifiée » = mise dans une campagne de période.
 */
const props = defineProps<{ annuelle: boolean }>()
const { t } = useI18n()
const ouvert = ref(false)
const id = useId()
const termes = computed(() => (props.annuelle
  ? [
      { cle: 'retenue', pastille: t('budget.arbitrer.lexique.pastille.retenue'), couleur: 'accent' as const },
      { cle: 'planifiee', pastille: t('budget.arbitrer.lexique.pastille.planifiee'), couleur: 'conforme' as const },
      { cle: 'non_retenue', pastille: t('budget.arbitrer.lexique.pastille.non_retenue'), couleur: 'brouillon' as const },
      { cle: 'reliquat', pastille: t('budget.arbitrer.lexique.pastille.reliquat'), couleur: 'attente' as const },
      { cle: 'cumul', pastille: null, couleur: null },
    ]
  : [
      { cle: 'planifiee_periode', pastille: t('budget.arbitrer.lexique.pastille.planifiee'), couleur: 'conforme' as const },
      { cle: 'non_retenue_periode', pastille: t('budget.arbitrer.lexique.pastille.non_retenue'), couleur: 'brouillon' as const },
      { cle: 'cumul', pastille: null, couleur: null },
    ]))
</script>

<template>
  <span
    class="lexique-i"
    data-testid="lexique-campagne"
    @mouseenter="ouvert = true"
    @mouseleave="ouvert = false"
    @keydown.esc="ouvert = false"
  >
    <button
      type="button"
      class="i"
      :aria-label="t('budget.arbitrer.lexique.titre')"
      :aria-expanded="ouvert"
      :aria-controls="id"
      @click="ouvert = !ouvert"
      @focus="ouvert = true"
      @blur="ouvert = false"
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      ><circle
        cx="12"
        cy="12"
        r="9"
      /><path d="M12 11v5" /><path d="M12 8h.01" /></svg>
    </button>
    <dl
      v-if="ouvert"
      :id="id"
      class="bulle"
      role="tooltip"
    >
      <template
        v-for="x in termes"
        :key="x.cle"
      >
        <dt>
          <Pill
            v-if="x.pastille !== null && x.couleur !== null"
            :libelle="x.pastille"
            :couleur="x.couleur"
          />
          <template v-else>
            {{ t(`budget.arbitrer.lexique.terme.${x.cle}`) }}
          </template>
        </dt>
        <dd>{{ t(`budget.arbitrer.lexique.definition.${x.cle}`) }}</dd>
      </template>
    </dl>
  </span>
</template>

<style scoped>
.lexique-i { position: relative; display: inline-flex; }
.i { display: inline-flex; padding: 0.15rem; background: none; border: 0; border-radius: 50%; color: var(--texte-secondaire); cursor: help; }
.i:hover, .i:focus-visible { color: var(--texte); }
.bulle {
  position: absolute; z-index: 20; top: calc(100% + 0.3rem); left: 0; width: 26rem; max-width: 80vw; margin: 0; padding: 0.7rem 0.9rem; display: grid; grid-template-columns: 6.5rem 1fr; gap: 0.4rem 0.8rem;
  font-size: 0.8125rem; background: var(--surface); border: 1px solid var(--bordure-forte); border-radius: var(--rayon-petit); box-shadow: var(--ombre-panneau);
}
dt { font-weight: 700; }
dd { margin: 0; color: var(--texte-secondaire); }
</style>

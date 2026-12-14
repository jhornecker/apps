<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Les quatre étapes de l'exercice budgétaire : Campagnes (choisir ou créer), Enveloppes, Arbitrage, Clôture et suivi. Un simple fil de navigation : chaque étape est un
 * écran qui existe déjà ; rien n'est bloqué ni imposé dans l'ordre. Chaque étape dit son état en sous-titre (composé par la page, qui lit le serveur).
 */
export type EtapeExercice = 'campagnes' | 'enveloppes' | 'arbitrage' | 'cloture'
const ETAPES_EXERCICE: readonly EtapeExercice[] = ['campagnes', 'enveloppes', 'arbitrage', 'cloture']
const props = defineProps<{ etape: EtapeExercice; sousTitres?: Partial<Record<EtapeExercice, string>> }>()
const indice = computed(() => ETAPES_EXERCICE.indexOf(props.etape))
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
        v-for="(e, i) in ETAPES_EXERCICE"
        :key="e"
        :class="{ fait: i < indice, courante: e === etape }"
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
          >{{ i < indice ? t('budget.exercice_budgetaire.etapes.fait') : i + 1 }}</span>
          <span class="libelle">{{ t(`budget.exercice_budgetaire.etapes.${e}`) }}</span>
          <span
            v-if="sousTitres?.[e]"
            class="sous-titre"
            :data-testid="`etape-${e}-etat`"
          >{{ sousTitres[e] }}</span>
        </button>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.etapes { width: 100%; padding: 0.9rem 1rem 0.7rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
ol { list-style: none; display: grid; grid-template-columns: repeat(4, 1fr); margin: 0; padding: 0; }
li { position: relative; display: flex; justify-content: center; }
li + li::before { content: ''; position: absolute; top: 1.35rem; right: 50%; width: 100%; height: 3px; background: var(--bordure); z-index: 0; }
li.fait::before, li.courante::before { background: var(--couleur-accent); }
button { position: relative; z-index: 1; display: grid; justify-items: center; gap: 0.4rem; font: inherit; border: 0; background: none; color: var(--texte-secondaire); cursor: pointer; padding: 0 0.5rem; }
.numero { display: grid; place-items: center; width: 2.7rem; height: 2.7rem; border-radius: 50%; border: 3px solid var(--bordure); background: var(--surface); font-size: 1.15rem; font-weight: 700; }
.libelle { font-weight: 600; text-align: center; }
.sous-titre { margin-top: -0.25rem; font-size: 0.8rem; font-weight: 400; color: var(--texte-secondaire); text-align: center; }
li.fait .numero { border-color: var(--couleur-accent); background: var(--couleur-accent); color: var(--couleur-sur-accent); }
li.fait button { color: var(--texte); }
li.courante .numero { border-color: var(--couleur-accent); background: var(--couleur-accent); color: var(--couleur-sur-accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--couleur-accent) 22%, transparent); }
li.courante button { color: var(--couleur-accent); }
li.courante .libelle { font-size: 1.05rem; font-weight: 700; }
button:hover .numero { border-color: var(--couleur-accent); }
</style>

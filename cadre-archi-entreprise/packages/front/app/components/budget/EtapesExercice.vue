<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FriseEtapes, { type EtapeFrise } from '~/components/socle/FriseEtapes.vue'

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
/** Le fil de l'exercice passe par la frise commune (UX-E28) : même rendu qu'avant, cliquable, sans date. */
const items = computed<EtapeFrise[]>(() => ETAPES_EXERCICE.map((e, i) => ({
  code: e, libelle: t(`budget.exercice_budgetaire.etapes.${e}`), marque: String(i + 1), testid: `etape-${e}`,
  etat: i < indice.value ? 'fait' : e === props.etape ? 'courant' : 'a_venir',
  ...(props.sousTitres?.[e] ? { precision: props.sousTitres[e] } : {}),
})))
</script>

<template>
  <div class="bloc-etapes">
    <FriseEtapes
      class="etapes frise"
      cliquable
      ligne
      :libelle="t('budget.exercice_budgetaire.etapes.libelle')"
      :etapes="items"
      @choisir="(c) => emit('choisir', c as EtapeExercice)"
    />
    <!-- Emplacement de la vue et de la campagne (étape Arbitrage) : elles s'y téléportent pour tenir sur la même ligne. -->
    <div
      id="etapes-droite"
      class="droite"
    />
  </div>
</template>

<style scoped>
.bloc-etapes { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1.5rem; padding: 0.5rem 1rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-sizing: border-box; }
/* Base assez large pour les 4 étapes avec leurs libellés : la zone de droite (vue, campagne) passe alors à la ligne au lieu d'écraser la frise. */
.frise { flex: 1 1 38rem; min-width: 0; }
.droite { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1rem; margin-left: auto; }
.droite:empty { display: none; }
@media (max-width: 40rem) { .droite { width: 100%; margin-left: 0; } }
</style>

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
  <FriseEtapes
    class="etapes"
    cliquable
    :libelle="t('budget.exercice_budgetaire.etapes.libelle')"
    :etapes="items"
    @choisir="(c) => emit('choisir', c as EtapeExercice)"
  />
</template>

<style scoped>
.etapes { padding: 0.9rem 1rem 0.7rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-sizing: border-box; }
</style>

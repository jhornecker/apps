<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Nature, TjmResolu } from '~/composables/useTjmSimule'

/**
 * Deux champs de TJM moyen (interne, externe), en euros par jour. Avec `herite`, un champ vide hérite du niveau au-dessus : la valeur héritée est affichée en
 * gris (placeholder) avec son origine. Sans `herite`, ce sont les valeurs globales, obligatoires. SIMULÉ (UX-E34) : la valeur est gardée par l'appelant.
 */
const props = defineProps<{
  interne: string
  externe: string
  herite?: Readonly<Record<Nature, TjmResolu>> | undefined
  idPrefixe: string
}>()
const emit = defineEmits<{ 'update:interne': [v: string]; 'update:externe': [v: string] }>()
const { t } = useI18n()
const NATURES: readonly Nature[] = ['interne', 'externe']
const modele = (n: Nature): string => (n === 'interne' ? props.interne : props.externe)
const saisir = (n: Nature, v: string): void => (n === 'interne' ? emit('update:interne', v) : emit('update:externe', v))
const repli = computed(() => (n: Nature): string => props.herite?.[n].valeur === undefined ? '' : String(props.herite[n].valeur))
const origine = (n: Nature): string => (props.herite === undefined || modele(n).trim() !== '' ? t('tjm.origine.propre') : t(`tjm.origine.${props.herite[n].origine}`))
</script>

<template>
  <div class="tjm">
    <div
      v-for="n in NATURES"
      :key="n"
      class="champ"
    >
      <label :for="`${idPrefixe}-${n}`">{{ t(`tjm.${n}`) }}</label>
      <div class="saisie">
        <input
          :id="`${idPrefixe}-${n}`"
          :value="modele(n)"
          type="text"
          inputmode="numeric"
          :placeholder="repli(n)"
          :data-testid="`tjm-${n}`"
          @input="saisir(n, ($event.target as HTMLInputElement).value)"
        >
        <span class="unite">{{ t('tjm.unite') }}</span>
      </div>
      <span
        v-if="herite !== undefined"
        class="origine"
        :class="{ herite: modele(n).trim() === '' }"
      >{{ origine(n) }}</span>
    </div>
  </div>
</template>

<style scoped>
.tjm { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem; }
.champ { display: grid; gap: 0.3rem; align-content: start; }
label { font-weight: 600; font-size: 0.9rem; }
.saisie { display: flex; align-items: center; gap: 0.4rem; }
input { font: inherit; min-width: 0; width: 100%; padding: 0.45rem 0.65rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
input::placeholder { color: var(--texte-secondaire); font-style: italic; }
.unite, .origine { color: var(--texte-secondaire); font-size: 0.8rem; white-space: nowrap; }
.origine.herite { font-style: italic; }
</style>

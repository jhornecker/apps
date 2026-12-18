<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { NATURES_TJM, type NatureTjm, type TjmHerite } from '~/utils/tjm'

/**
 * Deux champs de TJM moyen (interne, externe), en euros par jour. Avec `herite`, un champ vide hérite du niveau au-dessus : la valeur héritée est affichée en
 * gris (placeholder) avec son origine, telle que le serveur l'a résolue. Sans `herite`, ce sont les valeurs globales. La valeur saisie est gardée par l'appelant.
 */
const props = defineProps<{
  interne: string
  externe: string
  herite?: TjmHerite | undefined
  /** Valeurs affichées sans pouvoir être modifiées (rôle sans droit de saisie). */
  lectureSeule?: boolean
  idPrefixe: string
}>()
const emit = defineEmits<{ 'update:interne': [v: string]; 'update:externe': [v: string] }>()
const { t } = useI18n()
const NATURES = NATURES_TJM
const modele = (n: NatureTjm): string => (n === 'interne' ? props.interne : props.externe)
const saisir = (n: NatureTjm, v: string): void => (n === 'interne' ? emit('update:interne', v) : emit('update:externe', v))
const repli = computed(() => (n: NatureTjm): string => String(props.herite?.[n]?.valeur ?? ''))
/** Chaque champ est décrit par son unité et, quand l'héritage est affiché, par son origine (la valeur grise n'est pas lue comme une saisie). */
const decrit = (n: NatureTjm): string => (props.herite === undefined ? `${props.idPrefixe}-${n}-unite` : `${props.idPrefixe}-${n}-unite ${props.idPrefixe}-${n}-origine`)
const origine = (n: NatureTjm): string => {
  if (props.herite === undefined || modele(n).trim() !== '') return t('tjm.origine.propre')
  const h = props.herite[n]
  return h === null ? t('tjm.origine.aucune') : t(`tjm.origine.${h.origine}`)
}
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
          :readonly="lectureSeule"
          :aria-describedby="decrit(n)"
          :data-testid="`tjm-${n}`"
          @input="saisir(n, ($event.target as HTMLInputElement).value)"
        >
        <span
          :id="`${idPrefixe}-${n}-unite`"
          class="unite"
        >{{ t('tjm.unite') }}</span>
      </div>
      <span
        v-if="herite !== undefined"
        :id="`${idPrefixe}-${n}-origine`"
        class="origine"
        :class="{ herite: modele(n).trim() === '' }"
      >{{ origine(n) }}</span>
    </div>
  </div>
</template>

<style scoped>
.tjm { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem; }
.champ { display: grid; gap: 0.3rem; align-content: start; }
@media (max-width: 56.25rem) { .champ { grid-template-columns: minmax(0, 1fr); } }
label { font-weight: 600; font-size: 0.9rem; }
.saisie { display: flex; align-items: center; gap: 0.4rem; }
input { font: inherit; min-width: 0; width: 100%; padding: 0.45rem 0.65rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
input::placeholder { color: var(--texte-secondaire); font-style: italic; }
.unite, .origine { color: var(--texte-secondaire); font-size: 0.8rem; white-space: nowrap; }
.origine.herite { font-style: italic; }
</style>

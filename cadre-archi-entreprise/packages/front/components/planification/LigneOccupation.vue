<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { intensite, type TrimestreApi } from '~/utils/planification'

/** Une ligne de comptes par trimestre (en parallèle, mises en production) ; l'intensité de la teinte suit la valeur, toujours rendue en chiffres. */
const props = defineProps<{ etiquette: string; valeurs: readonly number[]; trimestres: readonly TrimestreApi[]; ton: 'parallele' | 'livraison'; libelleTrimestre: (t: TrimestreApi) => string }>()
const { t } = useI18n()
const titre = (i: number): string => t('planification.timeline.valeur_occupation', { n: props.valeurs[i] ?? 0, trimestre: props.libelleTrimestre(props.trimestres[i] ?? '') })
</script>

<template>
  <div class="ligne-occupation">
    <p class="etiquette">
      {{ etiquette }}
    </p>
    <ul
      class="cellules"
      :class="`ton-${ton}`"
    >
      <li
        v-for="(v, i) in valeurs"
        :key="i"
        class="cellule"
        :style="{ '--intensite': String(intensite(v, valeurs)) }"
        :title="titre(i)"
      >
        {{ v }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.ligne-occupation { display: contents; }
.etiquette { margin: 0; align-self: center; font-size: 0.875rem; color: var(--texte-secondaire); padding-top: 0.5rem; }
.cellules { list-style: none; margin: 0.5rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); }
.cellule {
  --teinte: var(--couleur-accent);
  text-align: center;
  padding: 0.5rem 0;
  font-weight: 700;
  background: color-mix(in srgb, var(--teinte) calc(var(--intensite) * 28% + 6%), var(--surface));
  border-left: 1px solid var(--surface);
}
.ton-livraison .cellule { --teinte: var(--statut-conforme); }
</style>

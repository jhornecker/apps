<script setup lang="ts">
import type { ColonneBarres } from '~/utils/barres-empilees'

/** Séparateurs verticaux de `BarresEmpilees` (après une colonne marquée `separateurApres`) ; le premier porte le libellé (« exercice suivant »). Dessin SVG décoratif. */
defineProps<{ colonnes: readonly ColonneBarres[]; gauche: number; pas: number; largeur: number; haut: number; bas: number; libelle?: string }>()
</script>

<template>
  <g
    v-for="(c, i) in colonnes.filter((k) => k.separateurApres)"
    :key="`sep-${c.cle}`"
    aria-hidden="true"
  >
    <line
      class="separateur"
      :x1="gauche + (colonnes.indexOf(c) + 1) * pas"
      :x2="gauche + (colonnes.indexOf(c) + 1) * pas"
      :y1="haut"
      :y2="bas"
    />
    <text
      v-if="i === 0 && libelle"
      class="axe"
      :x="gauche + (colonnes.indexOf(c) + 1) * pas + 4"
      :y="haut + 10"
    >
      {{ libelle }}
    </text>
  </g>
</template>

<style scoped>
.separateur { stroke: var(--bordure-forte); stroke-width: 1.5; stroke-dasharray: 4 3; }
.axe { fill: var(--texte-secondaire); font-size: 11px; }
</style>

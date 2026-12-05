<script setup lang="ts">
/** Motif hachuré (UX-E04-F09) des segments « reliquat » d'un graphique SVG : à placer dans le `<svg>`, référencé par `fill="url(#id)"`. */
defineProps<{ id: string }>()
</script>

<template>
  <defs>
    <pattern
      :id="id"
      width="6"
      height="6"
      patternUnits="userSpaceOnUse"
      patternTransform="rotate(45)"
    >
      <rect
        width="6"
        height="6"
        class="fond-motif"
      />
      <line
        x1="0"
        y1="0"
        x2="0"
        y2="6"
        class="trait-motif"
      />
    </pattern>
  </defs>
</template>

<style scoped>
.fond-motif { fill: var(--surface); }
.trait-motif { stroke: var(--graphe-reliquat); stroke-width: 3; }
</style>

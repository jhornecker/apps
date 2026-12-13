<script setup lang="ts">
/** Picto commun des exports et générations : une slide avec un petit diagramme pour le pptx, une page de document pour le docx ; flèche vers le bas dans les deux cas. */
withDefaults(defineProps<{ format?: 'pptx' | 'docx' }>(), { format: 'pptx' })
</script>

<template>
  <svg
    class="picto-export"
    viewBox="0 0 16 16"
    aria-hidden="true"
    focusable="false"
  >
    <template v-if="format === 'docx'">
      <path
        d="M3.5 1.5h6l3 3v6h-9z"
        fill="none"
        stroke="currentColor"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <path
        d="M9.5 1.5v3h3M5.5 6.5h4M5.5 8.5h5"
        fill="none"
        stroke="currentColor"
        stroke-width="1.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>
    <template v-else>
      <rect
        x="1.5"
        y="2"
        width="13"
        height="9"
        rx="1.5"
        fill="none"
        stroke="currentColor"
        stroke-width="1.3"
      />
      <path
        d="M4 8.5l2-2.2 1.6 1.4 2.4-3"
        fill="none"
        stroke="currentColor"
        stroke-width="1.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>
    <path
      d="M8 11.5v3M6.3 13l1.7 1.7L9.7 13"
      fill="none"
      stroke="currentColor"
      stroke-width="1.3"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>

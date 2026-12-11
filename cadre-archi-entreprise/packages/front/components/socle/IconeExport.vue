<script setup lang="ts">
/** Picto commun des exports et générations pptx : une slide et une flèche vers le bas ; avec une étincelle quand le document est rédigé et conservé. */
withDefaults(defineProps<{ generer?: boolean }>(), { generer: false })
</script>

<template>
  <svg
    class="picto-export"
    viewBox="0 0 16 16"
    aria-hidden="true"
    focusable="false"
  >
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
      v-if="generer"
      d="M8 4.2l.7 1.6 1.6.7-1.6.7L8 8.8l-.7-1.6-1.6-.7 1.6-.7z"
      fill="currentColor"
    />
    <path
      v-else
      d="M4 8.5l2-2.2 1.6 1.4 2.4-3"
      fill="none"
      stroke="currentColor"
      stroke-width="1.2"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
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

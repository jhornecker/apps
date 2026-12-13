<script setup lang="ts">
/* eslint-disable vue/no-v-html -- seul endroit autorisé : le HTML vient de `rendreMarkdown` (markdown-it html:false puis liste blanche). */
import { computed } from 'vue'
import { rendreMarkdown } from '~/utils/markdown'

/** Contenu markdown assaini. Aucun autre composant n'a le droit d'utiliser `v-html` (test). */
const props = defineProps<{ source: string }>()
const html = computed(() => rendreMarkdown(props.source))
</script>

<template>
  <div
    class="markdown"
    v-html="html"
  />
</template>

<style scoped>
.markdown :deep(h1),
.markdown :deep(h2),
.markdown :deep(h3) { margin: 1.2rem 0 0.5rem; font-size: 1.05rem; }
.markdown :deep(p) { margin: 0.5rem 0; }
.markdown :deep(a) { font-family: var(--police-mono); font-size: 0.9em; }
.markdown :deep(code) { font-family: var(--police-mono); background: var(--surface-douce); padding: 0.05rem 0.3rem; border-radius: var(--rayon-petit); }
.markdown :deep(pre) { overflow-x: auto; padding: 0.75rem; background: var(--surface-douce); border-radius: var(--rayon-petit); }
.markdown :deep(blockquote) { margin: 0.5rem 0; padding-left: 1rem; border-left: 3px solid var(--bordure); color: var(--texte-secondaire); }
.markdown :deep(table) { border-collapse: collapse; }
.markdown :deep(th),
.markdown :deep(td) { border: 1px solid var(--bordure); padding: 0.3rem 0.6rem; }
</style>

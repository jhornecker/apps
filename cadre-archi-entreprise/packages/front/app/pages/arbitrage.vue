<script setup lang="ts">
/**
 * Ancienne adresse de l'Arbitrage (UX-E25) : l'exercice budgétaire n'a plus qu'une adresse, `/budget`, l'étape en paramètre. Un ancien lien est repris :
 * `?vue=cloture` ouvre l'étape 4 « Clôture et suivi », tout autre lien l'étape 3 « Arbitrage » avec ses critères.
 */
const route = useRoute()
const { vue, ...reste } = (route.query ?? {}) as Record<string, unknown>
await navigateTo({ path: '/budget', query: { ...reste, ...(vue === 'cloture' ? { etape: 'cloture' } : { etape: 'arbitrage', ...(typeof vue === 'string' ? { vue } : {}) }) } }, { replace: true })
</script>

<template>
  <div />
</template>

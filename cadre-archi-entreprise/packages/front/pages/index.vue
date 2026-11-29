<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const { date } = useFormat()
const aujourdHui = new Date().toISOString().slice(0, 10)

useHead({ title: t('commun.application.nom') })
</script>

<template>
  <main class="accueil">
    <h1>{{ t('commun.accueil.titre') }}</h1>
    <p class="accroche">
      {{ t('commun.application.accroche') }}
    </p>
    <p>{{ t('commun.accueil.socle') }}</p>
    <p>{{ t('commun.accueil.date_du_jour', { date: date(aujourdHui, 'long') }) }}</p>
  </main>
</template>

<style scoped>
.accueil {
  max-width: 48rem;
  margin: 4rem auto;
  padding: 0 1rem;
  font-family: var(--police, system-ui, sans-serif);
  color: var(--texte);
}
.accroche {
  color: var(--texte-secondaire);
}
</style>

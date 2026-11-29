<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Capacités métier : lot 2 de la spec (aucun objet `capacite` au MVP). L'entrée de menu existe, l'écran explique pourquoi il est vide. */
const { t } = useI18n()
</script>

<template>
  <Carte>
    <EtatVide
      :titre="t('capacites.titre')"
      :texte="t('capacites.texte')"
    />
  </Carte>
</template>

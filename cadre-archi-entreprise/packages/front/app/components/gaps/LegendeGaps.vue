<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Légende des points : plein = réduit, demi-point = y contribue, rien = aucun lien. */
const { t } = useI18n()
</script>

<template>
  <ul
    class="legende"
    :aria-label="t('matrice.legende')"
  >
    <li><i class="plein" /> {{ t('matrice.legende_reduit') }}</li>
    <li><i class="demi" /> {{ t('matrice.legende_contribue') }}</li>
    <li><i class="rien" /> {{ t('matrice.legende_vide') }}</li>
  </ul>
</template>

<style scoped>
.legende { list-style: none; display: flex; flex-wrap: wrap; gap: 0.5rem 1.6rem; align-items: center; margin: 1rem 0 0; padding: 0; font-size: 0.86rem; color: var(--texte-secondaire); }
li { display: inline-flex; gap: 0.45rem; align-items: center; }
i { display: inline-block; flex: none; width: 0.8rem; height: 0.8rem; border-radius: 50%; box-sizing: border-box; }
.plein { background: var(--symbole); }
.demi { border: 2px solid var(--symbole); background: linear-gradient(90deg, var(--symbole) 50%, transparent 50%); }
.rien { border: 1px dashed var(--bordure-forte); }
</style>
